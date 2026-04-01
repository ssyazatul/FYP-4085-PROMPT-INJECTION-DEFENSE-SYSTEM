# app/api/chat.py
# POST /chat — AI chat endpoint with full security pipeline
import uuid
from fastapi import APIRouter, Request, HTTPException
from pydantic import BaseModel, Field
from typing import Optional

from app.security.signature import verify_request_signature
from app.services.ai_chat import process_chat_message

router = APIRouter()


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    session_id: Optional[str] = None
    user_id: str  # Injected by BFF — validated via signature


class ChatResponse(BaseModel):
    response: str
    session_id: str
    tool_calls: list = []
    message_id: Optional[str] = None


@router.post("/chat", response_model=ChatResponse)
async def chat(request: Request):
    """
    AI chat endpoint. Full security flow:
    
    1. Verify HMAC signature (only BFF can call this)
    2. Extract user_id from signed headers
    3. Validate request body
    4. Process through AI pipeline (prompt defense → Claude → tools → sanitize)
    5. Return sanitized response
    """
    # 1. Verify the request came from the BFF (Security Measure #9)
    auth = await verify_request_signature(request)
    user_id = auth["user_id"]

    # 2. Parse and validate request body
    try:
        body = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid request body")

    message = body.get("message", "").strip()
    session_id = body.get("session_id")

    if not message:
        raise HTTPException(status_code=400, detail="Message is required")

    if len(message) > 4000:
        raise HTTPException(status_code=400, detail="Message too long (max 4000 characters)")

    # 3. Get client IP for audit logging
    ip_address = request.client.host if request.client else None

    # 4. Process through the full AI pipeline
    result = await process_chat_message(
        message=message,
        user_id=user_id,
        session_id=session_id,
        ip_address=ip_address,
    )

    # 5. Ensure session_id is never None (fallback to new UUID)
    resolved_session_id = result.get("session_id") or str(uuid.uuid4())

    return ChatResponse(
        response=result["response"],
        session_id=resolved_session_id,
        tool_calls=result.get("tool_calls", []),
    )