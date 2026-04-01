# app/services/ai_chat.py
# Core AI service — calls Claude API with MCP tools and processes responses
import json
import anthropic
from app.config import get_settings
from app.security.prompt_defense import get_system_prompt, check_prompt_injection, PromptInjectionError
from app.security.output_sanitizer import sanitize_ai_output
from app.mcp.tool_schemas import TOOL_DEFINITIONS
from app.mcp.tool_executor import execute_tool, ToolExecutionError
from app.services.audit_logger import log_ai_request, log_ai_response, log_tool_call
from app.services.supabase_client import get_supabase


MAX_TOOL_ROUNDS = 5  # Prevent infinite tool call loops


async def process_chat_message(
    message: str,
    user_id: str,
    session_id: str | None = None,
    ip_address: str | None = None,
) -> dict:
    """
    Process a chat message through the full security pipeline:

    1. Prompt injection check (Measure #11) — now checks DB rules + logs to security_events
    2. Audit log the request (Measure #15)
    3. Load/create chat session
    4. Call Claude API with tools
    5. Execute tool calls with validation (Measures #12, #13, #17, #18, #19, #20)
    6. Sanitize AI output (Measure #14)
    7. Save messages and audit log response
    """
    settings = get_settings()

    # --- 1. Prompt injection defense (now with DB rules + security event logging) ---
    try:
        clean_message = check_prompt_injection(
            user_input=message,
            user_id=user_id,
            ip_address=ip_address,
        )
    except PromptInjectionError as e:
        # The security event has already been logged inside check_prompt_injection()
        return {
            "response": str(e),
            "session_id": session_id,
            "tool_calls": [],
        }

    # --- 2. Audit log the incoming request ---
    await log_ai_request(user_id, clean_message, session_id, ip_address)

    # --- 3. Load or create chat session ---
    supabase = get_supabase()

    if not session_id:
        # Create a new session
        result = supabase.table("chat_sessions").insert({
            "user_id": user_id,
            "title": clean_message[:50] + ("..." if len(clean_message) > 50 else ""),
        }).execute()
        session_id = result.data[0]["id"]

    # Load conversation history (last 20 messages for context)
    history_result = (
        supabase.table("chat_messages")
        .select("role, content")
        .eq("session_id", session_id)
        .eq("user_id", user_id)  # Scope enforcement
        .order("created_at", desc=False)
        .limit(20)
        .execute()
    )

    # Build messages array for Claude
    messages = [
        {"role": msg["role"], "content": msg["content"]}
        for msg in history_result.data
    ]
    messages.append({"role": "user", "content": clean_message})

    # --- 4. Save user message ---
    supabase.table("chat_messages").insert({
        "session_id": session_id,
        "user_id": user_id,
        "role": "user",
        "content": clean_message,
    }).execute()

    # --- 5. Call Claude API with tool loop ---
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    system_prompt = get_system_prompt(user_id)

    all_tool_calls = []
    final_response = ""

    for round_num in range(MAX_TOOL_ROUNDS):
        response = client.messages.create(
            model="claude-sonnet-4-5-20250929",
            max_tokens=2048,
            system=system_prompt,
            tools=TOOL_DEFINITIONS,
            messages=messages,
        )

        # Process response content blocks
        assistant_text = ""
        tool_use_blocks = []

        for block in response.content:
            if block.type == "text":
                assistant_text += block.text
            elif block.type == "tool_use":
                tool_use_blocks.append(block)

        # If no tool calls, we're done
        if not tool_use_blocks:
            final_response = assistant_text
            break

        # Build the assistant message with all content blocks
        assistant_content = []
        for block in response.content:
            if block.type == "text":
                assistant_content.append({"type": "text", "text": block.text})
            elif block.type == "tool_use":
                assistant_content.append({
                    "type": "tool_use",
                    "id": block.id,
                    "name": block.name,
                    "input": block.input,
                })

        messages.append({"role": "assistant", "content": assistant_content})

        # Execute each tool call
        tool_results = []
        for tool_block in tool_use_blocks:
            tool_name = tool_block.name
            tool_input = tool_block.input

            # Log tool call
            await log_tool_call(
                user_id=user_id,
                session_id=session_id,
                tool_name=tool_name,
                tool_input=tool_input,
            )

            try:
                result = await execute_tool(
                    tool_name=tool_name,
                    tool_input=tool_input,
                    user_id=user_id,
                )
                all_tool_calls.append({
                    "name": tool_name,
                    "input": tool_input,
                    "result": result,
                    "status": "success",
                })
                tool_results.append({
                    "type": "tool_result",
                    "tool_use_id": tool_block.id,
                    "content": json.dumps(result),
                })
            except ToolExecutionError as e:
                all_tool_calls.append({
                    "name": tool_name,
                    "input": tool_input,
                    "error": str(e),
                    "status": "error",
                })
                tool_results.append({
                    "type": "tool_result",
                    "tool_use_id": tool_block.id,
                    "content": json.dumps({"error": str(e)}),
                    "is_error": True,
                })

        messages.append({"role": "user", "content": tool_results})

    # --- 6. Sanitize AI output ---
    sanitized_response = sanitize_ai_output(final_response)

    # --- 7. Save assistant message ---
    supabase.table("chat_messages").insert({
        "session_id": session_id,
        "user_id": user_id,
        "role": "assistant",
        "content": sanitized_response,
        "tool_calls": all_tool_calls if all_tool_calls else None,
    }).execute()

    # --- 8. Audit log the response ---
    await log_ai_response(
        user_id=user_id,
        session_id=session_id,
        response_preview=sanitized_response,
        tool_calls_count=len(all_tool_calls),
    )

    return {
        "response": sanitized_response,
        "session_id": session_id,
        "tool_calls": all_tool_calls,
    }