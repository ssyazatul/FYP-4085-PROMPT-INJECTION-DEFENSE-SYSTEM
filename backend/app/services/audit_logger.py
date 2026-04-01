# app/services/audit_logger.py
# Security Measure #15: Audit Logging
# Logs every AI request, tool call, and result to the audit_logs table.
import traceback
from datetime import datetime, timezone
from app.services.supabase_client import get_supabase


async def log_audit(
    user_id: str,
    action: str,
    resource_type: str | None = None,
    resource_id: str | None = None,
    details: dict | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> None:
    """
    Write an immutable audit log entry.
    
    The audit_logs table has triggers preventing UPDATE and DELETE,
    so these entries can never be modified after creation.
    """
    try:
        supabase = get_supabase()

        entry = {
            "user_id": user_id,
            "action": action,
            "resource_type": resource_type,
            "resource_id": resource_id,
            "details": details or {},
            "ip_address": ip_address,
            "user_agent": user_agent,
        }

        # Using service role to bypass RLS for audit writes
        supabase.table("audit_logs").insert(entry).execute()

    except Exception as e:
        # Audit logging should never crash the main flow
        # Log to stdout as a fallback
        print(f"⚠️ Audit log failed: {e}")
        print(f"   Entry: action={action}, user={user_id}, resource={resource_type}:{resource_id}")
        traceback.print_exc()


async def log_ai_request(
    user_id: str,
    message: str,
    session_id: str | None = None,
    ip_address: str | None = None,
) -> None:
    """Log an incoming AI chat request."""
    await log_audit(
        user_id=user_id,
        action="ai_chat_request",
        resource_type="chat",
        resource_id=session_id,
        details={
            "message_preview": message[:200],  # Only store first 200 chars
            "message_length": len(message),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
        ip_address=ip_address,
    )


async def log_tool_call(
    user_id: str,
    tool_name: str,
    tool_input: dict,
    session_id: str | None = None,
    tool_result: dict | None = None,
    success: bool = True,
    error: str | None = None,
) -> None:
    """Log an MCP tool call and its result."""
    await log_audit(
        user_id=user_id,
        action="mcp_tool_call",
        resource_type="tool",
        resource_id=tool_name,
        details={
            "tool_name": tool_name,
            "tool_input": tool_input,
            "session_id": session_id,
            "success": success,
            "error": error,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )


async def log_ai_response(
    user_id: str,
    session_id: str | None,
    response_preview: str,
    tool_calls_count: int = 0,
) -> None:
    """Log an AI response sent to the user."""
    await log_audit(
        user_id=user_id,
        action="ai_chat_response",
        resource_type="chat",
        resource_id=session_id,
        details={
            "response_preview": response_preview[:200],
            "tool_calls_count": tool_calls_count,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        },
    )