"""Excel / CSV / PDF output shared by every list endpoint and report."""
import csv
import io
from datetime import date, datetime
from decimal import Decimal

from django.http import HttpResponse

SKIP_KEYS = {"id", "created_at", "updated_at", "business", "image", "items", "qr_token"}


def _cell(v):
    if v is None:
        return ""
    if isinstance(v, bool):
        return "Yes" if v else "No"
    if isinstance(v, (int, float, Decimal)):
        return v
    if isinstance(v, (date, datetime)):
        return v.isoformat(sep=" ", timespec="minutes") if isinstance(v, datetime) else v.isoformat()
    if isinstance(v, (list, dict)):
        return str(v)
    return str(v)


def tabulate_rows(rows):
    """Serializer rows -> (headers, matrix): FK ids are replaced by their *_label."""
    if not rows:
        return [], []
    keys = list(rows[0].keys())
    labelled = {k[:-6] for k in keys if k.endswith("_label")}
    cols = []
    for k in keys:
        if k in SKIP_KEYS or k in labelled:
            continue
        cols.append((k[:-6] if k.endswith("_label") else k, k))
    headers = [c[0].replace("_", " ").title() for c in cols]
    return headers, [[_cell(r.get(src)) for _, src in cols] for r in rows]


def export_response(title, headers, matrix, fmt, filename=None):
    name = (filename or title).lower().replace(" ", "-")
    if fmt == "csv":
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(headers)
        w.writerows(matrix)
        resp = HttpResponse(buf.getvalue(), content_type="text/csv")
        resp["Content-Disposition"] = f'attachment; filename="{name}.csv"'
        return resp
    if fmt == "pdf":
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4, landscape
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import Paragraph, SimpleDocTemplate, Table, TableStyle
        out = io.BytesIO()
        doc = SimpleDocTemplate(out, pagesize=landscape(A4), leftMargin=18, rightMargin=18, topMargin=18, bottomMargin=18)
        data = [headers] + [[str(c)[:28] for c in row] for row in matrix]
        table = Table(data, repeatRows=1)
        table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#142B45")), ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 6.5), ("GRID", (0, 0), (-1, -1), 0.25, colors.grey),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F1F5F9")])]))
        doc.build([Paragraph(title, getSampleStyleSheet()["Title"]), table])
        resp = HttpResponse(out.getvalue(), content_type="application/pdf")
        resp["Content-Disposition"] = f'attachment; filename="{name}.pdf"'
        return resp
    from openpyxl import Workbook
    from openpyxl.styles import Font
    wb = Workbook()
    ws = wb.active
    ws.title = title[:30]
    ws.append(headers)
    for c in ws[1]:
        c.font = Font(bold=True)
    for row in matrix:
        ws.append(row)
    for i, h in enumerate(headers, 1):
        ws.column_dimensions[ws.cell(1, i).column_letter].width = max(12, min(40, len(h) + 6))
    out = io.BytesIO()
    wb.save(out)
    resp = HttpResponse(out.getvalue(), content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
    resp["Content-Disposition"] = f'attachment; filename="{name}.xlsx"'
    return resp
