from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AgentActivity, Project, UploadedFile, User
from app.schemas import UploadedFileResponse
from app.security import get_current_user
from app.services.gemini_service import (
    GeminiServiceError,
    analyze_multimodal_file,
    transcribe_audio_file,
)
from app.services.storage_service import save_validated_upload

router = APIRouter(prefix="/api/multimodal", tags=["Multimodal AI"])


class AnalyzeExistingRequest(BaseModel):
    prompt: str = "Explain the contents, architecture/requirements, and actionable engineering insights from this file."


@router.get("/files", response_model=list[UploadedFileResponse])
def list_uploaded_files(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(UploadedFile)
    if current_user.role != "admin":
        query = query.filter(UploadedFile.user_id == current_user.id)
    return query.order_by(UploadedFile.created_at.desc()).all()


@router.post("/upload", response_model=UploadedFileResponse)
async def upload_and_optionally_analyze(
    file: UploadFile = File(...),
    project_id: int | None = Form(default=None),
    prompt: str = Form(default="Explain what this file shows and extract any software requirements, technical details, or action items."),
    analyze: bool = Form(default=True),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if project_id is not None:
        proj = db.query(Project).filter(Project.id == project_id).first()
        if not proj or (current_user.role != "admin" and proj.owner_id != current_user.id):
            raise HTTPException(status_code=404, detail="Project not found.")

    saved = await save_validated_upload(file)
    explanation = ""

    if analyze:
        try:
            explanation = analyze_multimodal_file(
                file_path=saved["storage_path"],
                mime_type=saved["mime_type"],
                file_type=saved["file_type"],
                prompt=prompt,
                extracted_text=saved["extracted_text"],
            )
        except GeminiServiceError as exc:
            explanation = f"File saved, but AI analysis failed: {exc}"

    record = UploadedFile(
        user_id=current_user.id,
        project_id=project_id,
        original_filename=saved["original_filename"],
        stored_filename=saved["stored_filename"],
        file_type=saved["file_type"],
        mime_type=saved["mime_type"],
        file_size=saved["file_size"],
        storage_path=saved["storage_path"],
        public_url=saved["public_url"],
        ai_explanation=explanation,
        extracted_text=saved["extracted_text"],
    )
    db.add(record)
    db.add(
        AgentActivity(
            user_id=current_user.id,
            project_id=project_id,
            agent_role="client",
            action=f"Multimodal {saved['file_type'].upper()} Upload",
            stage="Client Requirement",
            summary=f"Uploaded and processed '{saved['original_filename']}' ({saved['file_type']}).",
        )
    )
    db.commit()
    db.refresh(record)
    return record


@router.post("/analyze/{file_id}", response_model=UploadedFileResponse)
def analyze_existing_file(
    file_id: int,
    payload: AnalyzeExistingRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    record = db.query(UploadedFile).filter(UploadedFile.id == file_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="File not found.")
    if current_user.role != "admin" and record.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")

    try:
        explanation = analyze_multimodal_file(
            file_path=record.storage_path,
            mime_type=record.mime_type,
            file_type=record.file_type,
            prompt=payload.prompt,
            extracted_text=record.extracted_text,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    record.ai_explanation = explanation
    db.commit()
    db.refresh(record)
    return record


@router.post("/transcribe")
async def transcribe_audio(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    saved = await save_validated_upload(file)
    if saved["file_type"] != "audio":
        raise HTTPException(status_code=400, detail="Please upload a valid audio file (.wav, .mp3, .webm, .ogg, .m4a).")

    try:
        transcript = transcribe_audio_file(saved["storage_path"], saved["mime_type"])
    except GeminiServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    record = UploadedFile(
        user_id=current_user.id,
        original_filename=saved["original_filename"],
        stored_filename=saved["stored_filename"],
        file_type="audio",
        mime_type=saved["mime_type"],
        file_size=saved["file_size"],
        storage_path=saved["storage_path"],
        public_url=saved["public_url"],
        ai_explanation=transcript,
        extracted_text=transcript,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "file": UploadedFileResponse.model_validate(record),
        "transcript": transcript,
    }
