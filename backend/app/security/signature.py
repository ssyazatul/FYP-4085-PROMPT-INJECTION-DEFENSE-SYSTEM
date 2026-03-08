# app/security/signature.py
# Security Measure #9: HMAC Request Signature Verification
# Rejects any request not signed by the Next.js BFF layer.
import hmac
import hashlib
import time
from fastapi import Request, HTTPException

from app.config import get_settings

# Maximum age of a signed request (prevents replay attacks)
MAX_TIMESTAMP_AGE_SECONDS = 30


async def verify_request_signature(request: Request) -> dict:
    """
    Verify that the request was signed by the Next.js BFF.
    
    The signature is computed as:
        HMAC-SHA256(secret, timestamp + method + path + body)
    
    Rejects requests that:
    - Have no signature header
    - Have an invalid signature  
    - Have a timestamp older than 30 seconds (replay protection)
    
    Returns the parsed headers (user_id, user_email).
    """
    settings = get_settings()
    
    signature = request.headers.get("X-Internal-Signature")
    timestamp = request.headers.get("X-Internal-Timestamp")
    user_id = request.headers.get("X-User-Id")
    user_email = request.headers.get("X-User-Email", "")

    # --- Check required headers ---
    if not signature or not timestamp:
        raise HTTPException(
            status_code=403,
            detail="Missing request signature",
        )

    if not user_id:
        raise HTTPException(
            status_code=403,
            detail="Missing user identification",
        )

    # --- Replay protection: reject old timestamps ---
    try:
        request_time = int(timestamp)
        current_time = int(time.time())
        if abs(current_time - request_time) > MAX_TIMESTAMP_AGE_SECONDS:
            raise HTTPException(
                status_code=403,
                detail="Request signature expired",
            )
    except ValueError:
        raise HTTPException(
            status_code=403,
            detail="Invalid timestamp",
        )

    # --- Verify HMAC signature ---
    body = b""
    if request.method in ("POST", "PUT", "PATCH"):
        body = await request.body()

    path = request.url.path
    payload = f"{timestamp}.{request.method.upper()}.{path}.{body.decode('utf-8', errors='replace')}"

    expected_signature = hmac.new(
        settings.fastapi_internal_secret.encode(),
        payload.encode(),
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(signature, expected_signature):
        raise HTTPException(
            status_code=403,
            detail="Invalid request signature",
        )

    return {
        "user_id": user_id,
        "user_email": user_email,
    }