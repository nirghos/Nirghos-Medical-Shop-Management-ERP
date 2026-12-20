"""Server-authoritative billing: one atomic transaction validates prescriptions, locks batches (FEFO), deducts stock and writes the invoice."""
from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.catalog.models import Medicine
from apps.inventory.models import Batch
from apps.inventory.services import fefo_batches, move_stock
from apps.parties.views import customer_balance
from apps.prescriptions.models import VALIDITY_DAYS, Prescription
from common.models import D, q2
from common.permissions import user_has_permission
from .models import SaleItem, SalePayment, SalesInvoice, ScheduleRegister


def next_invoice_no(branch):
    prefix = branch.invoice_prefix or f"{branch.code}/"
    base = SalesInvoice.all_objects.filter(business=branch.business, branch=branch).count() + 1
    while SalesInvoice.all_objects.filter(business=branch.business, invoice_no=f"{prefix}{str(base).zfill(6)}").exists():
        base += 1
    return f"{prefix}{str(base).zfill(6)}"


def _check_prescription(business, rx_id, restricted_lines):
    if not rx_id:
        names = ", ".join(sorted({m.name for m, _ in restricted_lines}))
        raise ValidationError(f"A verified prescription is required for: {names}.")
    rx = Prescription.objects.select_for_update().filter(business=business, pk=rx_id).first()
    if not rx:
        raise ValidationError({"prescription": "Unknown prescription."})
    if rx.status not in ("verified", "fulfilled"):
        raise ValidationError(f"Prescription {rx.number} is {rx.get_status_display().lower()}. A pharmacist must verify it before restricted medicines are sold.")
    if rx.status == "fulfilled":
        raise ValidationError(f"Prescription {rx.number} is already fully dispensed.")
    if (timezone.localdate() - rx.prescription_date).days > VALIDITY_DAYS:
        raise ValidationError(f"Prescription {rx.number} is older than {VALIDITY_DAYS} days and is no longer valid.")
    return rx


@transaction.atomic
def create_invoice(request, branch, data):
    user = request.user
    business = branch.business
    key = (data.get("idempotency_key") or "")[:64]
    if key:
        existing = SalesInvoice.objects.filter(business=business, idempotency_key=key).first()
        if existing:  # retry of the same checkout (e.g. flaky network / offline sync): never bill twice
            return existing
    rows = data.get("items") or []
    if not rows:
        raise ValidationError("Add at least one medicine to the bill.")

    # merge duplicate (medicine, batch) rows
    wanted = []
    for r in rows:
        qty = int(r.get("qty") or 0)
        if qty <= 0:
            raise ValidationError("Quantity must be at least 1.")
        med = Medicine.objects.filter(business=business, pk=r.get("medicine"), status="active").first()
        if not med:
            raise ValidationError("A medicine on the bill is unknown or inactive.")
        wanted.append((med, r.get("batch"), qty, D(r.get("discount_pct") or 0)))

    max_disc = D(business.max_discount_pct)
    can_override = user_has_permission(user, "pos", "approve")
    for med, _, _, disc in wanted:
        if disc < 0 or disc > 100:
            raise ValidationError("Invalid discount.")
        if disc > max_disc and not can_override:
            raise ValidationError(f"Discount above {max_disc}% needs manager approval.")

    # prescription rules for Schedule H / H1 / X and flagged medicines
    restricted = [(m, q) for m, _, q, _ in wanted if m.restricted]
    rx = None
    if restricted:
        rx = _check_prescription(business, data.get("prescription"), restricted)
        remaining = {}
        for it in rx.items.select_for_update():
            if it.medicine_id:
                remaining[it.medicine_id] = remaining.get(it.medicine_id, 0) + it.remaining_qty
        need = {}
        for m, q in restricted:
            need[m.pk] = need.get(m.pk, 0) + q
        for m, q in restricted:
            if m.pk not in remaining:
                raise ValidationError(f"{m} is not on prescription {rx.number}.")
            if need[m.pk] > remaining[m.pk]:
                raise ValidationError(f"Prescription {rx.number} allows only {remaining[m.pk]} more of {m}.")
    elif data.get("prescription"):
        rx = Prescription.objects.filter(business=business, pk=data["prescription"], status="verified").first()

    block_days = business.block_near_expiry_days
    lines, total_gross = [], D(0)
    for med, batch_id, qty, disc in wanted:
        if batch_id:
            batch = Batch.objects.select_for_update().select_related("medicine").filter(business=business, branch=branch, pk=batch_id, medicine=med).first()
            if not batch:
                raise ValidationError(f"Batch for {med} not found at this branch.")
            _assert_sellable(batch, block_days)
            if batch.qty < qty:
                raise ValidationError(f"Only {batch.qty} of {med} (batch {batch.batch_no}) left - another bill may have just sold it.")
            allocs = [(batch, qty)]
        else:
            allocs, need = [], qty
            for b in fefo_batches(business, branch, med, min_days=block_days):
                take = min(b.qty, need)
                allocs.append((b, take))
                need -= take
                if need == 0:
                    break
            if need:
                raise ValidationError(f"Insufficient stock for {med}: {qty - need} available, {qty} requested.")
        for b, q in allocs:
            lines.append((med, b, q, disc))

    # priced lines
    items, sub, disc_total, taxable, tax = [], D(0), D(0), D(0), D(0)
    for med, b, q, disc in lines:
        mrp = D(b.mrp) or D(med.mrp)
        rate = min(D(b.sale_rate) or mrp, mrp)
        gross = q2(D(q) * rate)
        line_total = q2(gross * (1 - disc / 100))
        line_taxable = q2(line_total / (1 + D(med.gst_rate) / 100))
        line_tax = q2(line_total - line_taxable)
        items.append(dict(medicine=med, batch=b, qty=q, mrp=mrp, rate=rate, discount_pct=disc, gst_rate=med.gst_rate, taxable=line_taxable, tax=line_tax,
                          total=line_total, cost_rate=b.purchase_rate))
        sub += D(q) * mrp
        disc_total += D(q) * mrp - line_total
        taxable += line_taxable
        tax += line_tax
        total_gross += line_total
    total = total_gross
    rounded = total.quantize(Decimal("1")) if business.round_off_bills else total
    round_off = q2(rounded - total)

    # payments
    pays = [p for p in (data.get("payments") or []) if p.get("mode") != "credit" and D(p.get("amount")) > 0]
    paid = sum((D(p["amount"]) for p in pays), D(0)) if pays else rounded
    if not pays:
        pays = [{"mode": "cash", "amount": rounded}]
    if paid > rounded:
        raise ValidationError({"payments": "Payments exceed the bill total."})
    due = q2(rounded - paid)
    customer = None
    if data.get("customer"):
        from apps.parties.models import Customer
        customer = Customer.objects.filter(business=business, pk=data["customer"]).first()
        if not customer:
            raise ValidationError({"customer": "Unknown customer."})
    if due > 0:
        if not customer:
            raise ValidationError("Select a customer to sell on credit.")
        limit = D(customer.credit_limit)
        if limit <= 0 or customer_balance(customer) + due > limit:
            raise ValidationError(f"Credit limit exceeded for {customer.name} (limit ₹{limit}).")

    inv = SalesInvoice.objects.create(
        business=business, branch=branch, invoice_no=next_invoice_no(branch), invoice_date=timezone.localdate(), customer=customer,
        customer_name=(customer.name if customer else (data.get("customer_name") or "Walk-in customer"))[:150],
        doctor_id=data.get("doctor") or (rx.doctor_id if rx else None), prescription=rx, subtotal=q2(sub), discount=q2(disc_total), taxable=q2(taxable),
        cgst=q2(tax / 2), sgst=q2(tax - q2(tax / 2)), tax=q2(tax), round_off=round_off, total=q2(rounded), paid_amount=q2(paid), due_amount=due,
        payment_mode=pays[0]["mode"] if len(pays) == 1 else "split", created_by=user, note=(data.get("note") or "")[:255], idempotency_key=key)
    for p in pays:
        SalePayment.objects.create(invoice=inv, mode=p["mode"], amount=q2(p["amount"]), reference=(p.get("reference") or "")[:60])
    for row in items:
        SaleItem.objects.create(invoice=inv, **row)
        move_stock(row["batch"], -row["qty"], "sale", ref_no=inv.invoice_no, note=f"{inv.customer_name}", user=user)

    if rx and restricted:
        left = {}
        for m, _, q, _ in wanted:
            if m.restricted:
                left[m.pk] = left.get(m.pk, 0) + q
        for it in rx.items.select_for_update():
            take = min(left.get(it.medicine_id, 0), it.remaining_qty) if it.medicine_id else 0
            if take:
                it.dispensed_qty += take
                it.save(update_fields=["dispensed_qty"])
                left[it.medicine_id] -= take
        if all(it.remaining_qty == 0 for it in rx.items.all()):
            rx.status = "fulfilled"
            rx.save(update_fields=["status", "updated_at"])
        presc_name = rx.doctor.name if rx.doctor_id else rx.doctor_name
        reg_no = rx.doctor_registration_no or (rx.doctor.registration_no if rx.doctor_id else "")
        for row in items:
            if row["medicine"].schedule in ("H1", "X"):
                ScheduleRegister.objects.create(
                    business=business, branch=branch, schedule=row["medicine"].schedule, date=inv.invoice_date, invoice=inv, prescription=rx,
                    patient_name=rx.patient_name, patient_age=rx.patient_age, patient_address=rx.patient_address, prescriber_name=presc_name,
                    prescriber_registration_no=reg_no, medicine=row["medicine"], batch_no=row["batch"].batch_no, qty=row["qty"], dispensed_by=user)
    return inv


def _assert_sellable(batch, block_days=0):
    today = timezone.localdate()
    if batch.status != "active":
        raise ValidationError(f"Batch {batch.batch_no} of {batch.medicine} is {batch.get_status_display().lower()} and cannot be sold.")
    if batch.expiry_date < today:
        raise ValidationError(f"Batch {batch.batch_no} of {batch.medicine} expired on {batch.expiry_date:%d-%m-%Y} and is blocked from billing.")
    if block_days and batch.expiry_date <= today + timedelta(days=block_days):
        raise ValidationError(f"Batch {batch.batch_no} of {batch.medicine} expires within {block_days} days and is blocked from billing.")


@transaction.atomic
def cancel_invoice(request, inv, reason):
    inv = SalesInvoice.objects.select_for_update().get(pk=inv.pk)
    if inv.status != "final":
        raise ValidationError("Invoice is already cancelled.")
    if inv.returns.exists():
        raise ValidationError("This invoice has sales returns - it cannot be cancelled.")
    for it in inv.items.select_related("batch"):
        b = Batch.objects.select_for_update().select_related("medicine").get(pk=it.batch_id)
        move_stock(b, it.qty, "cancel", ref_no=inv.invoice_no, note=f"Cancelled: {reason}", user=request.user)
    if inv.prescription_id:
        rx = Prescription.objects.select_for_update().get(pk=inv.prescription_id)
        left = {}
        for it in inv.items.all():
            if it.medicine.restricted:
                left[it.medicine_id] = left.get(it.medicine_id, 0) + it.qty
        for pi in rx.items.select_for_update():
            give = min(left.get(pi.medicine_id, 0), pi.dispensed_qty) if pi.medicine_id else 0
            if give:
                pi.dispensed_qty -= give
                pi.save(update_fields=["dispensed_qty"])
                left[pi.medicine_id] -= give
        if rx.status == "fulfilled":
            rx.status = "verified"
            rx.save(update_fields=["status", "updated_at"])
    inv.register_entries.update(cancelled=True)
    inv.status, inv.cancel_reason, inv.cancelled_by, inv.cancelled_at = "cancelled", reason[:255], request.user, timezone.now()
    inv.due_amount = 0
    inv.save()
    return inv
