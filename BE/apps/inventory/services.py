"""All stock movement goes through here. Callers must hold a row lock on the batch (select_for_update) inside transaction.atomic."""
from django.db import transaction
from rest_framework.exceptions import ValidationError

from .models import Batch, StockLedger


def lock_batch(batch_id):
    return Batch.objects.select_for_update().select_related("medicine").get(pk=batch_id)


@transaction.atomic
def move_stock(batch, delta, txn_type, *, ref_no="", note="", user=None, quarantine=False, allow_negative=False):
    """Change sellable qty (or quarantine qty) of a locked batch by `delta` and append a ledger line."""
    if quarantine:
        if batch.quarantine_qty + delta < 0:
            raise ValidationError(f"Quarantine stock of batch {batch.batch_no} is only {batch.quarantine_qty}.")
        batch.quarantine_qty += delta
        batch.save(update_fields=["quarantine_qty", "updated_at"])
        return None
    if batch.qty + delta < 0 and not allow_negative:
        raise ValidationError(f"Only {batch.qty} of {batch.medicine} (batch {batch.batch_no}) left in stock.")
    batch.qty += delta
    batch.save(update_fields=["qty", "updated_at"])
    return StockLedger.objects.create(
        business=batch.business, branch=batch.branch, medicine=batch.medicine, batch=batch, txn_type=txn_type,
        qty_in=max(delta, 0), qty_out=max(-delta, 0), balance=batch.qty, rate=batch.purchase_rate, ref_no=ref_no, note=note[:255], user=user)


def fefo_batches(business, branch, medicine, *, min_days=0):
    """Sellable batches, first-expiry-first-out. Expired / quarantined / recalled / empty batches are never returned."""
    from django.utils import timezone
    from datetime import timedelta
    cutoff = timezone.localdate() + timedelta(days=max(min_days, 0))
    return (Batch.objects.select_for_update().filter(business=business, branch=branch, medicine=medicine, status="active", qty__gt=0, expiry_date__gt=cutoff)
            .order_by("expiry_date", "created_at"))
