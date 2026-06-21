"""
Upload route — POST /api/upload
Accepts a file, runs OCR, polishes with LLM, generates summary.
"""
from fastapi import APIRouter, UploadFile, File, HTTPException
from app.utils.file_validator import validate_file
from app.services import ocr_service, llm_service

router = APIRouter()


@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    content = await file.read()

    # 1. Validate
    validate_file(file, content)

    # 2. OCR
    try:
        raw_text = ocr_service.extract_text(file.filename or "", content)
    except (RuntimeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=f"OCR error: {exc}") from exc

    if not raw_text.strip():
        raise HTTPException(status_code=422, detail="OCR produced no text. The document may be blank or unreadable.")

    # 3. LLM polish
    try:
        polished_text = llm_service.polish_text(raw_text)
    except Exception as exc:
        # Non-fatal — return raw text with a warning
        polished_text = raw_text
        summary = f"[LLM unavailable: {exc}]"
    else:
        # 4. Summarise
        try:
            summary = llm_service.summarise_text(polished_text)
        except Exception as exc:
            summary = f"[Summary unavailable: {exc}]"

    return {
        "filename": file.filename,
        "raw_text": raw_text,
        "polished_text": polished_text,
        "summary": summary,
    }
