from datetime import timedelta

from django.db.models import Count, F, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.response import Response

from apps.catalog.models import Medicine
from apps.finance.models import Expense, Payment
from apps.inventory.models import Batch
from apps.inventory.views import stock_overview
from apps.parties.models import Customer, Supplier
from apps.parties.views import supplier_balance
from apps.purchases.models import PurchaseBill
from apps.sales.models import SaleItem, SalesInvoice, ScheduleRegister
from common.export import export_response, tabulate_rows
from common.models import D, q2
from common.permissions import user_has_permission
from common.utils import get_business, requested_branch_id


def _branch(request, qs, field="branch_id"):
    bid = requested_branch_id(request)
    return qs.filter(**{field: bid}) if bid else qs


@api_view(["GET"])
def dashboard(request):
    if not user_has_permission(request.user, "dashboard", "view"):
        raise PermissionDenied()
    business = get_business(request)
    today = timezone.localdate()
    inv = _branch(request, SalesInvoice.objects.filter(business=business, status="final"))
    items = _branch(request, SaleItem.objects.filter(invoice__business=business, invoice__status="final"), "invoice__branch_id")
    pur = _branch(request, PurchaseBill.objects.filter(business=business, status="posted"))
    today_inv = inv.filter(invoice_date=today)
    sales_today = today_inv.aggregate(s=Sum("total"), n=Count("id"))
    cost_today = sum((D(i.qty) * D(i.cost_rate) for i in items.filter(invoice__invoice_date=today).only("qty", "cost_rate")), D(0))
    taxable_today = items.filter(invoice__invoice_date=today).aggregate(s=Sum("taxable"))["s"]
    month_start = today.replace(day=1)
    trend_from = today - timedelta(days=29)
    sales_by_day = {r["d"]: r["s"] for r in inv.filter(invoice_date__gte=trend_from).values(d=F("invoice_date")).annotate(s=Sum("total"))}
    pur_by_day = {r["d"]: r["s"] for r in pur.filter(bill_date__gte=trend_from).values(d=F("bill_date")).annotate(s=Sum("total"))}
    trend = []
    for i in range(30):
        d = trend_from + timedelta(days=i)
        trend.append({"date": d.isoformat(), "sales": q2(sales_by_day.get(d)), "purchase": q2(pur_by_day.get(d))})
    top = items.filter(invoice__invoice_date__gte=today - timedelta(days=30)).values("medicine__name").annotate(qty=Sum("qty"), amount=Sum("total")).order_by("-amount")[:6]
    batches = _branch(request, Batch.objects.filter(business=business, qty__gt=0))
    live = batches.filter(status="active")
    per_med = {r["medicine_id"]: r["s"] for r in live.filter(expiry_date__gte=today).values("medicine_id").annotate(s=Sum("qty"))}
    low = [m for m in Medicine.objects.filter(business=business, status="active") if 0 < per_med.get(m.pk, 0) <= m.min_stock]
    out_of_stock = sum(1 for m in Medicine.objects.filter(business=business, status="active") if per_med.get(m.pk, 0) <= 0)
    stock_val = batches.aggregate(v=Sum(F("qty") * F("purchase_rate")))["v"]
    near = batches.filter(expiry_date__gte=today, expiry_date__lte=today + timedelta(days=business.near_expiry_days)).select_related("medicine").order_by("expiry_date")
    expired = _branch(request, Batch.objects.filter(business=business)).filter(expiry_date__lt=today).filter(Q(qty__gt=0) | Q(quarantine_qty__gt=0))
    supplier_due = sum((max(supplier_balance(s), D(0)) for s in Supplier.objects.filter(business=business)), D(0))
    pay_summary = list(SalesInvoice.objects.none())
    from apps.sales.models import SalePayment
    pays = SalePayment.objects.filter(invoice__in=today_inv).values("mode").annotate(s=Sum("amount"))
    exp_month = _branch(request, Expense.objects.filter(business=business, date__gte=month_start)).aggregate(s=Sum("amount"))["s"]
    return Response({
        "today": {"sales": q2(sales_today["s"]), "invoices": sales_today["n"], "profit": q2(D(taxable_today) - cost_today), "purchase": q2(pur.filter(bill_date=today).aggregate(s=Sum("total"))["s"])},
        "month": {"sales": q2(inv.filter(invoice_date__gte=month_start).aggregate(s=Sum("total"))["s"]), "purchase": q2(pur.filter(bill_date__gte=month_start).aggregate(s=Sum("total"))["s"]),
                  "expenses": q2(exp_month)},
        "inventory": {"total_medicines": Medicine.objects.filter(business=business, status="active").count(), "low_stock": len(low), "out_of_stock": out_of_stock,
                      "near_expiry": near.count(), "expired": expired.count(), "stock_value": q2(stock_val)},
        "customers": Customer.objects.filter(business=business).count(), "suppliers": Supplier.objects.filter(business=business).count(), "supplier_due": q2(supplier_due),
        "customer_due": q2(inv.aggregate(s=Sum("due_amount"))["s"]), "trend": trend, "top_medicines": [{"name": r["medicine__name"], "qty": r["qty"], "amount": q2(r["amount"])} for r in top],
        "payment_mix": [{"mode": r["mode"], "amount": q2(r["s"])} for r in pays],
        "alerts": {"low_stock": [{"name": str(m), "stock": per_med.get(m.pk, 0), "min": m.min_stock} for m in low[:6]],
                   "near_expiry": [{"name": str(b.medicine), "batch": b.batch_no, "expiry": b.expiry_date, "days": b.days_to_expiry, "qty": b.qty} for b in near[:6]],
                   "expired": [{"name": str(b.medicine), "batch": b.batch_no, "expiry": b.expiry_date, "qty": b.qty + b.quarantine_qty} for b in expired.select_related("medicine")[:6]]},
        "recent_sales": [{"invoice_no": i.invoice_no, "customer": i.customer_name, "total": i.total, "mode": i.payment_mode, "time": i.created_at}
                         for i in inv.order_by("-created_at")[:6]]})


def _rows_sales(request, p):
    qs = _branch(request, SalesInvoice.objects.filter(business=get_business(request), status="final")).select_related("customer")
    if p.get("from"):
        qs = qs.filter(invoice_date__gte=p["from"])
    if p.get("to"):
        qs = qs.filter(invoice_date__lte=p["to"])
    return [{"date": i.invoice_date, "invoice": i.invoice_no, "customer": i.customer_name, "taxable": i.taxable, "cgst": i.cgst, "sgst": i.sgst, "total": i.total,
             "paid": i.paid_amount, "due": i.due_amount, "mode": i.payment_mode} for i in qs.order_by("-invoice_date", "-created_at")[:3000]]


def _rows_purchase(request, p):
    qs = _branch(request, PurchaseBill.objects.filter(business=get_business(request), status="posted")).select_related("supplier")
    if p.get("from"):
        qs = qs.filter(bill_date__gte=p["from"])
    if p.get("to"):
        qs = qs.filter(bill_date__lte=p["to"])
    return [{"date": b.bill_date, "entry": b.entry_no, "supplier": b.supplier.name, "supplier_invoice": b.bill_no, "taxable": b.taxable, "tax": b.tax, "total": b.total,
             "paid": b.paid_amount, "due": b.total - b.paid_amount} for b in qs.order_by("-bill_date")[:3000]]


def _rows_expiry(request, p):
    business = get_business(request)
    today = timezone.localdate()
    days = int(p.get("days") or business.near_expiry_days)
    qs = _branch(request, Batch.objects.filter(business=business)).filter(Q(qty__gt=0) | Q(quarantine_qty__gt=0), expiry_date__lte=today + timedelta(days=days)).select_related("medicine", "supplier")
    return [{"medicine": str(b.medicine), "batch": b.batch_no, "expiry": b.expiry_date, "days_left": b.days_to_expiry, "qty": b.qty, "quarantine": b.quarantine_qty,
             "supplier": b.supplier.name if b.supplier else "", "value": q2(D(b.qty + b.quarantine_qty) * D(b.purchase_rate))} for b in qs.order_by("expiry_date")[:3000]]


def _rows_profit(request, p):
    qs = _branch(request, SaleItem.objects.filter(invoice__business=get_business(request), invoice__status="final"), "invoice__branch_id")
    if p.get("from"):
        qs = qs.filter(invoice__invoice_date__gte=p["from"])
    if p.get("to"):
        qs = qs.filter(invoice__invoice_date__lte=p["to"])
    agg = {}
    for i in qs.select_related("medicine").only("qty", "taxable", "cost_rate", "medicine__name"):
        r = agg.setdefault(i.medicine.name, {"medicine": i.medicine.name, "qty": 0, "revenue": D(0), "cost": D(0)})
        r["qty"] += i.qty
        r["revenue"] += i.taxable
        r["cost"] += D(i.qty) * D(i.cost_rate)
    rows = []
    for r in agg.values():
        profit = r["revenue"] - r["cost"]
        rows.append({**r, "revenue": q2(r["revenue"]), "cost": q2(r["cost"]), "profit": q2(profit), "margin_pct": q2(profit / r["revenue"] * 100) if r["revenue"] else 0})
    return sorted(rows, key=lambda r: -r["profit"])


def _rows_gst(request, p):
    qs = _branch(request, SaleItem.objects.filter(invoice__business=get_business(request), invoice__status="final"), "invoice__branch_id")
    if p.get("from"):
        qs = qs.filter(invoice__invoice_date__gte=p["from"])
    if p.get("to"):
        qs = qs.filter(invoice__invoice_date__lte=p["to"])
    out = []
    for r in qs.values("gst_rate", "medicine__hsn_code").annotate(taxable=Sum("taxable"), tax=Sum("tax")).order_by("gst_rate"):
        out.append({"hsn": r["medicine__hsn_code"], "gst_rate": r["gst_rate"], "taxable_value": q2(r["taxable"]), "cgst": q2(D(r["tax"]) / 2), "sgst": q2(D(r["tax"]) / 2), "total_tax": q2(r["tax"])})
    return out


def _rows_register(request, p):
    qs = _branch(request, ScheduleRegister.objects.filter(business=get_business(request), cancelled=False)).select_related("medicine")
    if p.get("schedule"):
        qs = qs.filter(schedule=p["schedule"])
    return [{"date": r.date, "schedule": r.schedule, "patient": r.patient_name, "age": r.patient_age, "prescriber": r.prescriber_name, "registration": r.prescriber_registration_no,
             "medicine": str(r.medicine), "batch": r.batch_no, "qty": r.qty} for r in qs[:3000]]


def _rows_supplier(request, p):
    return [{"supplier": s.name, "gstin": s.gstin, "mobile": s.mobile, "outstanding": supplier_balance(s)} for s in Supplier.objects.filter(business=get_business(request))]


REPORTS = {"sales": ("Sales report", _rows_sales), "purchase": ("Purchase report", _rows_purchase), "expiry": ("Expiry report", _rows_expiry),
           "profit": ("Profit by medicine", _rows_profit), "gst": ("GST sales summary", _rows_gst), "register": ("Schedule H1 / X register", _rows_register),
           "supplier-due": ("Supplier outstanding", _rows_supplier)}
REPORT_MODULE = {"gst": "gst", "register": "compliance", "supplier-due": "suppliers", "purchase": "purchases", "expiry": "batches"}


@api_view(["GET"])
def report(request, name):
    if name == "stock":
        return stock_overview(request._request)
    if name not in REPORTS:
        raise NotFound("Unknown report.")
    if not user_has_permission(request.user, REPORT_MODULE.get(name, "reports"), "view") and not user_has_permission(request.user, "reports", "view"):
        raise PermissionDenied()
    title, fn = REPORTS[name]
    rows = fn(request, request.query_params)
    fmt = request.query_params.get("export")
    if fmt in ("xlsx", "csv", "pdf"):
        if not user_has_permission(request.user, "reports", "export"):
            raise PermissionDenied("You do not have permission to export.")
        heads, matrix = tabulate_rows(rows)
        return export_response(title, heads, matrix, fmt)
    return Response({"title": title, "count": len(rows), "results": rows})
