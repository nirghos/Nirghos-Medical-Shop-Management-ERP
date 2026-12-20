from decimal import Decimal

from django.db.models import Sum
from rest_framework import serializers
from rest_framework.decorators import action
from rest_framework.response import Response

from common.crud import make_serializer, make_viewset
from common.models import D, q2
from .models import Customer, Doctor, Supplier


def supplier_balance(supplier):
    """What we owe the supplier: opening + purchase bills - purchase returns - payments made."""
    from apps.finance.models import Payment
    from apps.purchases.models import PurchaseBill, PurchaseReturn
    bills = PurchaseBill.objects.filter(supplier=supplier, status="posted").aggregate(s=Sum("total"))["s"] or 0
    rets = PurchaseReturn.objects.filter(supplier=supplier).aggregate(s=Sum("total"))["s"] or 0
    paid = Payment.objects.filter(supplier=supplier, direction="out").aggregate(s=Sum("amount"))["s"] or 0
    return q2(D(supplier.opening_balance) + D(bills) - D(rets) - D(paid))


def customer_balance(customer):
    """What the customer owes: opening + credit sales - sale returns (credit) - receipts."""
    from apps.finance.models import Payment
    from apps.sales.models import SalesInvoice
    credit = SalesInvoice.objects.filter(customer=customer, status="final").aggregate(s=Sum("due_amount"))["s"] or 0
    paid = Payment.objects.filter(customer=customer, direction="in").aggregate(s=Sum("amount"))["s"] or 0
    return q2(D(customer.opening_balance) + D(credit) - D(paid))


class SupplierSerializer(make_serializer(Supplier)):
    outstanding = serializers.SerializerMethodField()

    def get_outstanding(self, obj):
        return supplier_balance(obj)


class CustomerSerializer(make_serializer(Customer)):
    outstanding = serializers.SerializerMethodField()
    total_purchase = serializers.SerializerMethodField()

    def get_outstanding(self, obj):
        return customer_balance(obj)

    def get_total_purchase(self, obj):
        from apps.sales.models import SalesInvoice
        return SalesInvoice.objects.filter(customer=obj, status="final").aggregate(s=Sum("total"))["s"] or 0


class SupplierViewSet(make_viewset(Supplier, "suppliers", search=("name", "company_name", "mobile", "gstin"), filters=["status", "state"], ordering=("name",),
                                   extra_modules=("purchases", "payments", "returns"))):
    serializer_class = SupplierSerializer

    @action(detail=True, methods=["get"])
    def ledger(self, request, pk=None):
        from apps.finance.models import Payment
        from apps.purchases.models import PurchaseBill
        s = self.get_object()
        rows = [{"date": s.created_at.date(), "type": "Opening balance", "ref": "", "debit": 0, "credit": s.opening_balance}]
        rows += [{"date": b.bill_date, "type": "Purchase", "ref": b.bill_no, "debit": 0, "credit": b.total} for b in PurchaseBill.objects.filter(supplier=s, status="posted")]
        rows += [{"date": p.date, "type": "Payment", "ref": p.reference or p.mode, "debit": p.amount, "credit": 0} for p in Payment.objects.filter(supplier=s, direction="out")]
        rows.sort(key=lambda r: r["date"])
        bal = Decimal("0")
        for r in rows:
            bal += D(r["credit"]) - D(r["debit"])
            r["balance"] = q2(bal)
        return Response({"supplier": s.name, "balance": q2(bal), "rows": rows})


class CustomerViewSet(make_viewset(Customer, "customers", search=("name", "mobile", "email"), filters=["status"], ordering=("name",),
                                   extra_modules=("pos", "sales", "prescriptions", "payments", "returns"))):
    serializer_class = CustomerSerializer

    @action(detail=True, methods=["get"])
    def ledger(self, request, pk=None):
        from apps.finance.models import Payment
        from apps.sales.models import SalesInvoice
        c = self.get_object()
        rows = [{"date": c.created_at.date(), "type": "Opening balance", "ref": "", "debit": c.opening_balance, "credit": 0}]
        rows += [{"date": i.invoice_date, "type": "Sale", "ref": i.invoice_no, "debit": i.total, "credit": i.paid_amount} for i in SalesInvoice.objects.filter(customer=c, status="final")]
        rows += [{"date": p.date, "type": "Receipt", "ref": p.reference or p.mode, "debit": 0, "credit": p.amount} for p in Payment.objects.filter(customer=c, direction="in")]
        rows.sort(key=lambda r: r["date"])
        bal = Decimal("0")
        for r in rows:
            bal += D(r["debit"]) - D(r["credit"])
            r["balance"] = q2(bal)
        return Response({"customer": c.name, "balance": q2(bal), "rows": rows})


DoctorViewSet = make_viewset(Doctor, "doctors", search=("name", "registration_no", "clinic_name"), filters=["status"], ordering=("name",),
                             extra_modules=("pos", "prescriptions", "sales"))
