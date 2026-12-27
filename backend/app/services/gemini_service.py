import json
import re
import time
from pathlib import Path
from typing import Any
from google import genai
from google.genai import types

from app.config import settings


class GeminiServiceError(Exception):
    pass


def _get_client() -> genai.Client:
    api_key = (settings.GEMINI_API_KEY or "").strip()
    if not api_key or api_key == "YOUR_GEMINI_API_KEY":
        raise GeminiServiceError(
            "GEMINI_API_KEY is not configured in backend/.env. Set a valid Google Gemini API key to run AI features."
        )
    return genai.Client(api_key=api_key)


def _candidate_models() -> list[str]:
    primary = (settings.GEMINI_MODEL or "gemini-3.5-flash-lite").strip()
    fallbacks = [
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-3.6-flash",
        "gemini-3.1-flash-lite",
    ]
    ordered = [primary]
    for m in fallbacks:
        if m not in ordered:
            ordered.append(m)
    return ordered


def _is_transient_error(exc: Exception) -> bool:
    msg = str(exc).upper()
    return any(code in msg for code in ("503", "429", "UNAVAILABLE", "RESOURCE_EXHAUSTED", "DEADLINE_EXCEEDED"))


def _generate_content_resilient(client: genai.Client, contents: Any, config: types.GenerateContentConfig):
    last_exc: Exception | None = None
    for idx, model_name in enumerate(_candidate_models()):
        try:
            return client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
        except Exception as exc:
            last_exc = exc
            if _is_transient_error(exc) or "NOT_FOUND" in str(exc).upper():
                if idx < 2:
                    time.sleep(0.8)
                continue
            raise
    raise last_exc if last_exc else RuntimeError("Gemini request failed.")


def generate_text(
    system_prompt: str,
    user_prompt: str,
    history: list[dict[str, str]] | None = None,
    temperature: float = 0.4,
) -> str:
    client = _get_client()
    contents: list[Any] = []
    if history:
        for item in history[-10:]:
            role = "user" if item.get("sender_type") == "user" else "model"
            contents.append(
                types.Content(
                    role=role,
                    parts=[types.Part.from_text(text=item.get("content", ""))],
                )
            )
    contents.append(
        types.Content(role="user", parts=[types.Part.from_text(text=user_prompt)])
    )

    try:
        response = _generate_content_resilient(
            client,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                temperature=temperature,
            ),
        )
        return (response.text or "").strip()
    except Exception as exc:
        raise GeminiServiceError(f"Gemini API error: {exc}") from exc


def generate_json(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.2,
) -> dict[str, Any]:
    client = _get_client()
    try:
        response = _generate_content_resilient(
            client,
            contents=user_prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                temperature=temperature,
                response_mime_type="application/json",
            ),
        )
        raw = (response.text or "").strip()
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            match = re.search(r"\{.*\}", raw, flags=re.DOTALL)
            if match:
                return json.loads(match.group(0))
            raise GeminiServiceError(f"Gemini returned non-JSON response: {raw[:200]}")
    except GeminiServiceError:
        raise
    except Exception as exc:
        raise GeminiServiceError(f"Gemini JSON API error: {exc}") from exc


def analyze_multimodal_file(
    file_path: str,
    mime_type: str,
    file_type: str,
    prompt: str,
    extracted_text: str = "",
) -> str:
    client = _get_client()
    path = Path(file_path)
    if not path.exists():
        raise GeminiServiceError("Uploaded file not found on disk.")

    system_prompt = (
        "You are an expert AI technical analyst in SkillVerse AI, a virtual IT company. "
        "Analyze uploaded documents, UI mockups, architecture diagrams, PDFs, audio recordings, or code files thoroughly. "
        "Explain clearly what the file contains, highlight key requirements, technical details, and actionable next steps."
    )

    try:
        if file_type in {"image", "pdf", "audio"}:
            data = path.read_bytes()
            parts = [
                types.Part.from_bytes(data=data, mime_type=mime_type),
                types.Part.from_text(
                    text=(
                        f"{prompt}\n\n"
                        + (
                            f"Extracted text context (for reference):\n{extracted_text[:4000]}"
                            if extracted_text
                            else ""
                        )
                    )
                ),
            ]
            response = _generate_content_resilient(
                client,
                contents=parts,
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    temperature=0.3,
                ),
            )
            return (response.text or "").strip()
        else:
            code_preview = extracted_text or path.read_text(encoding="utf-8", errors="replace")[:12000]
            return generate_text(
                system_prompt=system_prompt,
                user_prompt=f"{prompt}\n\nFile Content:\n```\n{code_preview}\n```",
                temperature=0.3,
            )
    except GeminiServiceError:
        raise
    except Exception as exc:
        if file_type == "pdf" and extracted_text:
            return generate_text(
                system_prompt=system_prompt,
                user_prompt=f"{prompt}\n\nExtracted PDF Content:\n{extracted_text[:10000]}",
                temperature=0.3,
            )
        raise GeminiServiceError(f"Gemini multimodal analysis error: {exc}") from exc


def transcribe_audio_file(file_path: str, mime_type: str) -> str:
    client = _get_client()
    path = Path(file_path)
    if not path.exists():
        raise GeminiServiceError("Audio file not found.")
    data = path.read_bytes()
    try:
        response = _generate_content_resilient(
            client,
            contents=[
                types.Part.from_bytes(data=data, mime_type=mime_type),
                types.Part.from_text(
                    text="Transcribe the spoken audio accurately into plain text. Return only the transcription."
                ),
            ],
            config=types.GenerateContentConfig(temperature=0.1),
        )
        return (response.text or "").strip()
    except Exception as exc:
        raise GeminiServiceError(f"Audio transcription error: {exc}") from exc
