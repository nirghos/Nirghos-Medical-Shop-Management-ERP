import uuid
from decimal import ROUND_HALF_UP, Decimal

from django.db import models


class SoftDeleteQuerySet(models.QuerySet):
    def delete(self):
        return super().update(is_deleted=True)


class SoftDeleteManager(models.Manager):
    def get_queryset(self):
        return SoftDeleteQuerySet(self.model, using=self._db).filter(is_deleted=False)


class BaseModel(models.Model):
    """UUID pk + timestamps + soft delete."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_deleted = models.BooleanField(default=False, db_index=True)

    objects = SoftDeleteManager()
    all_objects = models.Manager()

    class Meta:
        abstract = True

    def delete(self, using=None, keep_parents=False):
        self.is_deleted = True
        self.save(update_fields=["is_deleted", "updated_at"])


class TenantModel(BaseModel):
    """Every business record belongs to exactly one business (tenant)."""
    business = models.ForeignKey("businesses.Business", on_delete=models.PROTECT, related_name="+")

    class Meta:
        abstract = True


class BranchModel(TenantModel):
    """Operational records also belong to one branch (outlet)."""
    branch = models.ForeignKey("businesses.Branch", on_delete=models.PROTECT, related_name="+")

    class Meta:
        abstract = True


MONEY = dict(max_digits=12, decimal_places=2, default=0)
QTY = dict(max_digits=14, decimal_places=3, default=0)

D0 = Decimal("0")
CENT = Decimal("0.01")


def D(v):
    """Safe Decimal from anything (None / '' -> 0)."""
    if v is None or v == "":
        return D0
    if isinstance(v, Decimal):
        return v
    return Decimal(str(v))


def q2(v):
    return D(v).quantize(CENT, rounding=ROUND_HALF_UP)


def q3(v):
    return D(v).quantize(Decimal("0.001"), rounding=ROUND_HALF_UP)
