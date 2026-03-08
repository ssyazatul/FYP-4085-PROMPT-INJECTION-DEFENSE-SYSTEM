# app/services/pdf_generator.py
# Generates professional invoice PDFs using ReportLab
from io import BytesIO
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_RIGHT, TA_CENTER


def generate_invoice_pdf(invoice: dict, profile: dict) -> bytes:
    """Generate a professional PDF for the given invoice."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=20 * mm,
        leftMargin=20 * mm,
        topMargin=20 * mm,
        bottomMargin=20 * mm,
    )

    styles = getSampleStyleSheet()

    # Custom styles
    title_style = ParagraphStyle(
        "InvoiceTitle",
        parent=styles["Title"],
        fontSize=24,
        textColor=HexColor("#111111"),
        spaceAfter=4 * mm,
    )
    heading_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading3"],
        fontSize=10,
        textColor=HexColor("#666666"),
        spaceAfter=2 * mm,
    )
    normal_style = ParagraphStyle(
        "InvoiceNormal",
        parent=styles["Normal"],
        fontSize=10,
        textColor=HexColor("#333333"),
    )
    right_style = ParagraphStyle(
        "RightAligned",
        parent=normal_style,
        alignment=TA_RIGHT,
    )
    total_style = ParagraphStyle(
        "TotalStyle",
        parent=normal_style,
        fontSize=14,
        textColor=HexColor("#10b981"),
        alignment=TA_RIGHT,
    )

    elements = []

    # --- Header ---
    elements.append(Paragraph(f"INVOICE", title_style))
    elements.append(Paragraph(f"#{invoice.get('invoice_number', '')}", normal_style))
    elements.append(Spacer(1, 6 * mm))

    # --- From / To ---
    from_lines = [profile.get("full_name", ""), profile.get("company_name", ""), profile.get("email", ""), profile.get("address", "")]
    from_text = "<br/>".join([l for l in from_lines if l])

    to_lines = [invoice.get("client_name", ""), invoice.get("client_email", ""), invoice.get("client_address", "")]
    to_text = "<br/>".join([l for l in to_lines if l])

    info_data = [
        [
            [Paragraph("FROM", heading_style), Paragraph(from_text, normal_style)],
            [Paragraph("BILL TO", heading_style), Paragraph(to_text, normal_style)],
        ]
    ]
    info_table = Table(info_data, colWidths=[85 * mm, 85 * mm])
    info_table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ]))
    elements.append(info_table)
    elements.append(Spacer(1, 4 * mm))

    # --- Dates ---
    issue_date = invoice.get("issue_date", "")
    due_date = invoice.get("due_date", "N/A") or "N/A"
    status = invoice.get("status", "draft").upper()

    date_data = [[
        Paragraph(f"<b>Issue Date:</b> {issue_date}", normal_style),
        Paragraph(f"<b>Due Date:</b> {due_date}", normal_style),
        Paragraph(f"<b>Status:</b> {status}", normal_style),
    ]]
    date_table = Table(date_data, colWidths=[57 * mm, 57 * mm, 57 * mm])
    elements.append(date_table)
    elements.append(Spacer(1, 8 * mm))

    # --- Line Items Table ---
    currency = invoice.get("currency", "MYR")
    items = sorted(
        invoice.get("invoice_items", []),
        key=lambda x: x.get("sort_order", 0),
    )

    table_data = [["Description", "Qty", "Unit Price", "Amount"]]
    for item in items:
        table_data.append([
            item.get("description", ""),
            str(item.get("quantity", 0)),
            f"{currency} {float(item.get('unit_price', 0)):,.2f}",
            f"{currency} {float(item.get('amount', 0)):,.2f}",
        ])

    items_table = Table(table_data, colWidths=[80 * mm, 20 * mm, 35 * mm, 35 * mm])
    items_table.setStyle(TableStyle([
        # Header row
        ("BACKGROUND", (0, 0), (-1, 0), HexColor("#f4f4f5")),
        ("TEXTCOLOR", (0, 0), (-1, 0), HexColor("#71717a")),
        ("FONTSIZE", (0, 0), (-1, 0), 9),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("BOTTOMPADDING", (0, 0), (-1, 0), 8),
        ("TOPPADDING", (0, 0), (-1, 0), 8),
        # Body rows
        ("FONTSIZE", (0, 1), (-1, -1), 10),
        ("TEXTCOLOR", (0, 1), (-1, -1), HexColor("#333333")),
        ("BOTTOMPADDING", (0, 1), (-1, -1), 6),
        ("TOPPADDING", (0, 1), (-1, -1), 6),
        # Alignment
        ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
        # Grid
        ("LINEBELOW", (0, 0), (-1, 0), 1, HexColor("#e4e4e7")),
        ("LINEBELOW", (0, -1), (-1, -1), 1, HexColor("#e4e4e7")),
    ]))
    elements.append(items_table)
    elements.append(Spacer(1, 6 * mm))

    # --- Totals ---
    subtotal = float(invoice.get("subtotal", 0))
    tax_rate = float(invoice.get("tax_rate", 0))
    tax_amount = float(invoice.get("tax_amount", 0))
    total = float(invoice.get("total", 0))

    totals_data = [
        ["", "", "Subtotal", f"{currency} {subtotal:,.2f}"],
        ["", "", f"Tax ({tax_rate}%)", f"{currency} {tax_amount:,.2f}"],
        ["", "", "TOTAL", f"{currency} {total:,.2f}"],
    ]
    totals_table = Table(totals_data, colWidths=[80 * mm, 20 * mm, 35 * mm, 35 * mm])
    totals_table.setStyle(TableStyle([
        ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("TEXTCOLOR", (2, 0), (2, 1), HexColor("#71717a")),
        ("TEXTCOLOR", (3, 0), (3, 1), HexColor("#333333")),
        # Total row
        ("FONTNAME", (2, 2), (-1, 2), "Helvetica-Bold"),
        ("FONTSIZE", (2, 2), (-1, 2), 12),
        ("TEXTCOLOR", (3, 2), (3, 2), HexColor("#10b981")),
        ("LINEABOVE", (2, 2), (-1, 2), 1, HexColor("#e4e4e7")),
        ("TOPPADDING", (0, 2), (-1, 2), 8),
    ]))
    elements.append(totals_table)

    # --- Notes ---
    notes = invoice.get("notes", "")
    if notes:
        elements.append(Spacer(1, 8 * mm))
        elements.append(Paragraph("NOTES", heading_style))
        elements.append(Paragraph(notes, normal_style))

    # Build PDF
    doc.build(elements)
    return buffer.getvalue()