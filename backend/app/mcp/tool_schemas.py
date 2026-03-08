# app/mcp/tool_schemas.py
# Security Measures: #12 Tool Call Validation, #18 Schema Validation, #19 Scope Limiting
# Strict JSON schemas for all MCP tools — rejects malformed data.
from pydantic import BaseModel, Field, field_validator
from typing import Optional
import re


# --- Tool Input Schemas ---

class InvoiceItemInput(BaseModel):
    """Schema for a single invoice line item."""
    description: str = Field(..., min_length=1, max_length=500)
    quantity: float = Field(..., gt=0, le=10000)
    unit_price: float = Field(..., ge=0, le=1_000_000)

    @field_validator("description")
    @classmethod
    def sanitize_description(cls, v: str) -> str:
        # Strip any HTML/script content
        v = re.sub(r"<[^>]+>", "", v)
        return v.strip()


class CreateInvoiceInput(BaseModel):
    """Schema for create_invoice tool. Security Measure #18: Strict validation."""
    client_name: str = Field(..., min_length=1, max_length=200)
    client_email: str = Field(default="", max_length=254)
    client_address: str = Field(default="", max_length=500)
    items: list[InvoiceItemInput] = Field(..., min_length=1, max_length=50)
    tax_rate: float = Field(default=0, ge=0, le=100)
    currency: str = Field(default="MYR", max_length=3)
    notes: str = Field(default="", max_length=1000)
    due_date: Optional[str] = Field(default=None)

    @field_validator("client_name", "client_address", "notes")
    @classmethod
    def sanitize_string(cls, v: str) -> str:
        v = re.sub(r"<[^>]+>", "", v)
        return v.strip()

    @field_validator("client_email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        if v and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", v):
            raise ValueError("Invalid email format")
        return v.strip()

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, v: str) -> str:
        allowed = {"MYR", "USD", "EUR", "GBP", "SGD", "JPY", "AUD", "CAD"}
        if v.upper() not in allowed:
            raise ValueError(f"Currency must be one of: {', '.join(sorted(allowed))}")
        return v.upper()

    @field_validator("due_date")
    @classmethod
    def validate_due_date(cls, v: str | None) -> str | None:
        if v and not re.match(r"^\d{4}-\d{2}-\d{2}$", v):
            raise ValueError("Due date must be in YYYY-MM-DD format")
        return v


class ViewInvoicesInput(BaseModel):
    """Schema for view_invoices tool."""
    status: Optional[str] = Field(default=None)
    limit: int = Field(default=10, ge=1, le=50)

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str | None) -> str | None:
        if v and v not in {"draft", "sent", "paid", "overdue", "cancelled"}:
            raise ValueError("Invalid status filter")
        return v


class ViewInvoiceInput(BaseModel):
    """Schema for view_invoice tool (single invoice by ID)."""
    invoice_id: str = Field(..., min_length=1, max_length=100)

    @field_validator("invoice_id")
    @classmethod
    def validate_uuid(cls, v: str) -> str:
        # Basic UUID format check
        if not re.match(r"^[a-fA-F0-9\-]{36}$", v):
            raise ValueError("Invalid invoice ID format")
        return v


class DownloadInvoiceInput(BaseModel):
    """Schema for download_invoice tool."""
    invoice_id: str = Field(..., min_length=1, max_length=100)

    @field_validator("invoice_id")
    @classmethod
    def validate_uuid(cls, v: str) -> str:
        if not re.match(r"^[a-fA-F0-9\-]{36}$", v):
            raise ValueError("Invalid invoice ID format")
        return v


# --- Tool Definitions (for Claude API) ---

TOOL_DEFINITIONS = [
    {
        "name": "create_invoice",
        "description": (
            "Create a new invoice for the authenticated user. "
            "Requires client name and at least one line item with description, quantity, and unit price. "
            "Returns the created invoice with auto-generated invoice number and calculated totals."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "client_name": {
                    "type": "string",
                    "description": "Name of the client being billed",
                },
                "client_email": {
                    "type": "string",
                    "description": "Client's email address (optional)",
                },
                "client_address": {
                    "type": "string",
                    "description": "Client's billing address (optional)",
                },
                "items": {
                    "type": "array",
                    "description": "Line items for the invoice",
                    "items": {
                        "type": "object",
                        "properties": {
                            "description": {"type": "string", "description": "Item description"},
                            "quantity": {"type": "number", "description": "Quantity"},
                            "unit_price": {"type": "number", "description": "Price per unit"},
                        },
                        "required": ["description", "quantity", "unit_price"],
                    },
                },
                "tax_rate": {
                    "type": "number",
                    "description": "Tax rate as a percentage (e.g., 6 for 6%). Default is 0.",
                },
                "currency": {
                    "type": "string",
                    "description": "Currency code (MYR, USD, EUR, etc.). Default is MYR.",
                },
                "notes": {
                    "type": "string",
                    "description": "Additional notes for the invoice (optional)",
                },
                "due_date": {
                    "type": "string",
                    "description": "Due date in YYYY-MM-DD format (optional)",
                },
            },
            "required": ["client_name", "items"],
        },
    },
    {
        "name": "view_invoices",
        "description": (
            "View the authenticated user's invoices. "
            "Can optionally filter by status (draft, sent, paid, overdue, cancelled). "
            "Returns a summary list with invoice numbers, client names, statuses, and totals."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "status": {
                    "type": "string",
                    "description": "Filter by invoice status (optional). One of: draft, sent, paid, overdue, cancelled.",
                    "enum": ["draft", "sent", "paid", "overdue", "cancelled"],
                },
                "limit": {
                    "type": "integer",
                    "description": "Maximum number of invoices to return (default 10, max 50)",
                },
            },
            "required": [],
        },
    },
    {
        "name": "view_invoice",
        "description": (
            "View a specific invoice by its ID. "
            "Returns the full invoice details including all line items, totals, and status."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "invoice_id": {
                    "type": "string",
                    "description": "The UUID of the invoice to view",
                },
            },
            "required": ["invoice_id"],
        },
    },
    {
        "name": "download_invoice",
        "description": (
            "Generate a downloadable PDF for a specific invoice. "
            "Returns a download URL that the user can use to save the PDF."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "invoice_id": {
                    "type": "string",
                    "description": "The UUID of the invoice to download as PDF",
                },
            },
            "required": ["invoice_id"],
        },
    },
]