import os
import uuid
from pathlib import Path
from fastapi import HTTPException, UploadFile, status
from pypdf import PdfReader

from app.config import settings

MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024  # 15 MB

ALLOWED_TYPES = {
    "image": {
        "extensions": {".png", ".jpg", ".jpeg", ".webp", ".gif"},
        "mimes": {"image/png", "image/jpeg", "image/webp", "image/gif"},
    },
    "pdf": {
        "extensions": {".pdf"},
        "mimes": {"application/pdf"},
    },
    "audio": {
        "extensions": {".wav", ".mp3", ".webm", ".ogg", ".m4a"},
        "mimes": {
            "audio/wav",
            "audio/x-wav",
            "audio/mpeg",
            "audio/mp3",
            "audio/webm",
            "video/webm",
            "audio/ogg",
            "audio/mp4",
            "audio/m4a",
            "audio/x-m4a",
        },
    },
    "code": {
        "extensions": {".py", ".js", ".ts", ".tsx", ".jsx", ".java", ".cpp", ".c", ".html", ".css", ".json", ".sql", ".md", ".txt"},
        "mimes": {"text/plain", "application/json", "text/html", "text/css", "application/javascript", "text/x-python"},
    },
}


def detect_file_category(filename: str, content_type: str | None) -> str:
    ext = Path(filename).suffix.lower()
    mime = (content_type or "").split(";")[0].strip().lower()

    for category, rules in ALLOWED_TYPES.items():
        if ext in rules["extensions"]:
            return category
        if mime in rules["mimes"]:
            return category

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"Unsupported file type '{ext or mime}'. Allowed: images, PDF, audio, or code/text files.",
    )


async def save_validated_upload(file: UploadFile) -> dict:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename")

    safe_original = os.path.basename(file.filename)
    category = detect_file_category(safe_original, file.content_type)
    ext = Path(safe_original).suffix.lower()
    if not ext:
        ext = ".bin"

    content = await file.read()
    size = len(content)
    if size == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    if size > MAX_FILE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="File exceeds 15 MB size limit")

    stored_filename = f"{uuid.uuid4().hex}{ext}"
    dest_path = settings.upload_path / stored_filename
    dest_path.write_bytes(content)

    extracted_text = ""
    if category == "pdf":
        try:
            reader = PdfReader(str(dest_path))
            pages = [page.extract_text() or "" for page in reader.pages[:20]]
            extracted_text = "\n\n".join(p.strip() for p in pages if p.strip())[:12000]
        except Exception:
            extracted_text = ""
    elif category == "code":
        try:
            extracted_text = content.decode("utf-8", errors="replace")[:12000]
        except Exception:
            extracted_text = ""

    return {
        "original_filename": safe_original,
        "stored_filename": stored_filename,
        "file_type": category,
        "mime_type": (file.content_type or "application/octet-stream").split(";")[0].strip(),
        "file_size": size,
        "storage_path": str(dest_path),
        "public_url": f"/uploads/{stored_filename}",
        "extracted_text": extracted_text,
    }
