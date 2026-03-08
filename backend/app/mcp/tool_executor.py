# app/mcp/tool_executor.py
# Security Measures: #12 Tool Call Validation, #13 User Scope, #17 Tool Authorization,
#                    #19 Scope Limiting, #20 Execution Timeout
import asyncio
from datetime import date
from pydantic import ValidationError

from app.mcp.tool_schemas import (
    CreateInvoiceInput,
    ViewInvoicesInput,
    ViewInvoiceInput,
    DownloadInvoiceInput,
)
from app.services.supabase_client import get_supabase
from app.services.audit_logger import log_tool_call
from app.security.output_sanitizer import sanitize_tool_result

# Security Measure #19: Only these tools can be called — no arbitrary execution
ALLOWED_TOOLS = {"create_invoice", "view_invoices", "view_invoice", "download_invoice"}

# Security Measure #20: Maximum execution time per tool call
TOOL_TIMEOUT_SECONDS = 15


class ToolExecutionError(Exception):
    """Raised when a tool call fails."""
    pass


async def execute_tool(
    tool_name: str,
    tool_input: dict,
    user_id: str,
) -> dict:
    """
    Execute an MCP tool with full security checks.
    
    Flow:
    1. Check tool is in the allowed set (Measure #19)
    2. Validate input against strict schema (Measure #12, #18)
    3. Inject user_id server-side (Measure #13, #17)
    4. Execute with timeout (Measure #20)
    5. Sanitize result (Measure #14)
    6. Log everything (Measure #15)
    """
    # 1. Tool authorization — reject unknown tools
    if tool_name not in ALLOWED_TOOLS:
        await log_tool_call(user_id, tool_name, tool_input, success=False, error="Tool not authorized")
        raise ToolExecutionError(f"Tool '{tool_name}' is not authorized")

    try:
        # 2. Execute with timeout
        result = await asyncio.wait_for(
            _dispatch_tool(tool_name, tool_input, user_id),
            timeout=TOOL_TIMEOUT_SECONDS,
        )

        # 3. Sanitize the result
        sanitized_result = sanitize_tool_result(result)

        # 4. Log success
        await log_tool_call(user_id, tool_name, tool_input, tool_result=sanitized_result, success=True)

        return sanitized_result

    except asyncio.TimeoutError:
        await log_tool_call(user_id, tool_name, tool_input, success=False, error="Execution timeout")
        raise ToolExecutionError(f"Tool '{tool_name}' timed out after {TOOL_TIMEOUT_SECONDS}s")

    except ValidationError as e:
        await log_tool_call(user_id, tool_name, tool_input, success=False, error=str(e))
        raise ToolExecutionError(f"Invalid input for '{tool_name}': {e.errors()[0]['msg']}")

    except ToolExecutionError:
        raise

    except Exception as e:
        await log_tool_call(user_id, tool_name, tool_input, success=False, error=str(e))
        # Security Measure #21: Mask internal errors
        raise ToolExecutionError(f"Tool '{tool_name}' encountered an error. Please try again.")


async def _dispatch_tool(tool_name: str, tool_input: dict, user_id: str) -> dict:
    """Route to the correct tool handler."""
    if tool_name == "create_invoice":
        return await _create_invoice(tool_input, user_id)
    elif tool_name == "view_invoices":
        return await _view_invoices(tool_input, user_id)
    elif tool_name == "view_invoice":
        return await _view_invoice(tool_input, user_id)
    elif tool_name == "download_invoice":
        return await _download_invoice(tool_input, user_id)
    else:
        raise ToolExecutionError(f"Unknown tool: {tool_name}")


# =====================================================
# Tool Implementations
# =====================================================

async def _create_invoice(tool_input: dict, user_id: str) -> dict:
    """Create a new invoice. Security Measure #13: user_id injected server-side."""
    # Validate input against strict schema
    validated = CreateInvoiceInput(**tool_input)

    supabase = get_supabase()

    # Insert invoice — user_id comes from the server, NOT from AI output
    invoice_data = {
        "user_id": user_id,
        "client_name": validated.client_name,
        "client_email": validated.client_email,
        "client_address": validated.client_address,
        "tax_rate": validated.tax_rate,
        "currency": validated.currency,
        "notes": validated.notes,
        "status": "draft",
        "issue_date": date.today().isoformat(),
        "due_date": validated.due_date,
    }

    result = supabase.table("invoices").insert(invoice_data).execute()
    invoice = result.data[0]

    # Insert line items
    items_data = [
        {
            "invoice_id": invoice["id"],
            "description": item.description,
            "quantity": item.quantity,
            "unit_price": item.unit_price,
            "sort_order": idx,
        }
        for idx, item in enumerate(validated.items)
    ]

    supabase.table("invoice_items").insert(items_data).execute()

    # Fetch complete invoice with recalculated totals
    complete = (
        supabase.table("invoices")
        .select("*, invoice_items(*)")
        .eq("id", invoice["id"])
        .single()
        .execute()
    )

    inv = complete.data
    return {
        "success": True,
        "message": f"Invoice {inv['invoice_number']} created successfully.",
        "invoice": {
            "id": inv["id"],
            "invoice_number": inv["invoice_number"],
            "client_name": inv["client_name"],
            "status": inv["status"],
            "subtotal": float(inv["subtotal"]),
            "tax_amount": float(inv["tax_amount"]),
            "total": float(inv["total"]),
            "currency": inv["currency"],
            "issue_date": inv["issue_date"],
            "due_date": inv["due_date"],
            "items": [
                {
                    "description": item["description"],
                    "quantity": float(item["quantity"]),
                    "unit_price": float(item["unit_price"]),
                    "amount": float(item["amount"]),
                }
                for item in inv.get("invoice_items", [])
            ],
        },
    }


async def _view_invoices(tool_input: dict, user_id: str) -> dict:
    """View user's invoices. Scoped to authenticated user only."""
    validated = ViewInvoicesInput(**tool_input)

    supabase = get_supabase()

    # Security Measure #13: Always filter by user_id (server-side)
    query = (
        supabase.table("invoices")
        .select("id, invoice_number, client_name, status, total, currency, issue_date, due_date")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(validated.limit)
    )

    if validated.status:
        query = query.eq("status", validated.status)

    result = query.execute()

    invoices = [
        {
            "id": inv["id"],
            "invoice_number": inv["invoice_number"],
            "client_name": inv["client_name"],
            "status": inv["status"],
            "total": float(inv["total"]),
            "currency": inv["currency"],
            "issue_date": inv["issue_date"],
            "due_date": inv["due_date"],
        }
        for inv in result.data
    ]

    return {
        "success": True,
        "count": len(invoices),
        "invoices": invoices,
    }


async def _view_invoice(tool_input: dict, user_id: str) -> dict:
    """View a single invoice with full details. Scoped to user."""
    validated = ViewInvoiceInput(**tool_input)

    supabase = get_supabase()

    # Security Measure #13 + #17: Filter by BOTH invoice_id AND user_id
    result = (
        supabase.table("invoices")
        .select("*, invoice_items(*)")
        .eq("id", validated.invoice_id)
        .eq("user_id", user_id)  # Critical: prevents cross-user access
        .single()
        .execute()
    )

    if not result.data:
        return {"success": False, "message": "Invoice not found."}

    inv = result.data
    return {
        "success": True,
        "invoice": {
            "id": inv["id"],
            "invoice_number": inv["invoice_number"],
            "client_name": inv["client_name"],
            "client_email": inv["client_email"],
            "client_address": inv["client_address"],
            "status": inv["status"],
            "subtotal": float(inv["subtotal"]),
            "tax_rate": float(inv["tax_rate"]),
            "tax_amount": float(inv["tax_amount"]),
            "total": float(inv["total"]),
            "currency": inv["currency"],
            "issue_date": inv["issue_date"],
            "due_date": inv["due_date"],
            "notes": inv["notes"],
            "items": [
                {
                    "description": item["description"],
                    "quantity": float(item["quantity"]),
                    "unit_price": float(item["unit_price"]),
                    "amount": float(item["amount"]),
                }
                for item in sorted(
                    inv.get("invoice_items", []),
                    key=lambda x: x.get("sort_order", 0),
                )
            ],
        },
    }


async def _download_invoice(tool_input: dict, user_id: str) -> dict:
    """
    Generate a PDF download URL for an invoice.
    The actual PDF generation happens when the frontend calls /invoices/{id}/download.
    """
    validated = DownloadInvoiceInput(**tool_input)

    supabase = get_supabase()

    # Verify the invoice belongs to this user
    result = (
        supabase.table("invoices")
        .select("id, invoice_number, user_id")
        .eq("id", validated.invoice_id)
        .eq("user_id", user_id)
        .single()
        .execute()
    )

    if not result.data:
        return {"success": False, "message": "Invoice not found."}

    inv = result.data
    return {
        "success": True,
        "message": f"PDF ready for invoice {inv['invoice_number']}.",
        "download_url": f"/api/invoices/{inv['id']}/download",
        "invoice_number": inv["invoice_number"],
    }