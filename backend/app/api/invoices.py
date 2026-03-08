# app/api/invoices.py
# Invoice download endpoint — generates PDF server-side
from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import StreamingResponse
from io import BytesIO

from app.security.signature import verify_request_signature
from app.services.supabase_client import get_supabase
from app.services.audit_logger import log_audit
from app.services.pdf_generator import generate_invoice_pdf

router = APIRouter()


@router.get("/invoices/{invoice_id}/download")
async def download_invoice(invoice_id: str, request: Request):
    """
    Generate and return a PDF for the given invoice.
    
    Security:
    - HMAC signature verification (only BFF can call this)
    - User scope enforcement (can only download own invoices)
    - Audit logging
    """
    # 1. Verify signature
    auth = await verify_request_signature(request)
    user_id = auth["user_id"]

    # 2. Fetch invoice (scoped to user)
    supabase = get_supabase()
    result = (
        supabase.table("invoices")
        .select("*, invoice_items(*)")
        .eq("id", invoice_id)
        .eq("user_id", user_id)
        .single()
        .execute()
    )

    if not result.data:
        raise HTTPException(status_code=404, detail="Invoice not found")

    invoice = result.data

    # 3. Fetch user profile for the PDF header
    profile_result = (
        supabase.table("profiles")
        .select("*")
        .eq("id", user_id)
        .single()
        .execute()
    )
    profile = profile_result.data or {}

    # 4. Generate PDF
    pdf_buffer = generate_invoice_pdf(invoice, profile)

    # 5. Audit log
    await log_audit(
        user_id=user_id,
        action="invoice_downloaded",
        resource_type="invoice",
        resource_id=invoice_id,
        details={"invoice_number": invoice["invoice_number"]},
    )

    # 6. Return as streaming response
    return StreamingResponse(
        BytesIO(pdf_buffer),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="invoice-{invoice["invoice_number"]}.pdf"',
            "X-Content-Type-Options": "nosniff",
        },
    )