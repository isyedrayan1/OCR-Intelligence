"""
Chat route — POST /api/chat
Allows user to ask questions about the previously extracted document text.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.services import llm_service

router = APIRouter()


class ChatRequest(BaseModel):
    document_text: str
    conversation_history: list[dict] = []
    message: str


class ChatResponse(BaseModel):
    reply: str
    conversation_history: list[dict]


@router.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    if not req.document_text.strip():
        raise HTTPException(status_code=400, detail="document_text is required.")
    if not req.message.strip():
        raise HTTPException(status_code=400, detail="message cannot be empty.")

    try:
        reply = llm_service.chat_with_document(
            document_text=req.document_text,
            conversation_history=req.conversation_history,
            user_message=req.message,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"LLM error: {exc}") from exc

    updated_history = req.conversation_history + [
        {"role": "user", "content": req.message},
        {"role": "assistant", "content": reply},
    ]

    return ChatResponse(reply=reply, conversation_history=updated_history)
