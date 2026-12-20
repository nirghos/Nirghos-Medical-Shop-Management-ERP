from django.db.models import Sum
from django.utils import timezone
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.decorators import api_view

from common.crud import ScopedSerializer, make_serializer, make_viewset
from common.models import D, q2
from common.utils import get_business
from .models import Expense, ExpenseCategory, Payment


class PaymentSerializer(make_serializer(Payment)):
    def validate(self, attrs):
        attrs = super().validate(attrs)
        direction = attrs.get("direction") or getattr(self.instance, "direction", None)
        if direction == "out" and not attrs.get("supplier"):
            raise serializers.ValidationError({"supplier": "Choose the supplier you are paying."})
        if direction == "in" and not attrs.get("customer"):
            raise serializers.ValidationError({"customer": "Choose the customer who paid."})
        if D(attrs.get("amount")) <= 0:
            raise serializers.ValidationError({"amount": "Amount must be greater than zero."})
        return attrs


PaymentViewSet = make_viewset(Payment, "payments", search=("reference", "supplier__name", "customer__name"), filters=["direction", "mode", "supplier", "customer", "date"],
                              ordering=("-date",), serializer=PaymentSerializer)
ExpenseCategoryViewSet = make_viewset(ExpenseCategory, "accounting", search=("name",), filters=[], ordering=("name",))
ExpenseViewSet = make_viewset(Expense, "accounting", search=("payee", "reference", "note", "category__name"), filters=["category", "mode", "date"], ordering=("-date",))


@api_view(["GET"])
def accounting_dashboard(request):
    """Simple P&L for a period: sales (taxable) - cost of goods - expenses."""
    from apps.sales.models import SaleItem
    business = get_business(request)
    p = request.query_params
    today = timezone.localdate()
    start = p.get("from") or today.replace(day=1).isoformat()
    end = p.get("to") or today.isoformat()
    items = SaleItem.objects.filter(invoice__business=business, invoice__status="final", invoice__invoice_date__range=(start, end))
    revenue = items.aggregate(s=Sum("taxable"))["s"] or 0
    cogs = sum((D(i.qty) * D(i.cost_rate) for i in items.only("qty", "cost_rate")), D(0))
    exp = Expense.objects.filter(business=business, date__range=(start, end))
    by_cat = [{"category": r["category__name"], "amount": r["s"]} for r in exp.values("category__name").annotate(s=Sum("amount")).order_by("-s")]
    expenses = exp.aggregate(s=Sum("amount"))["s"] or 0
    received = Payment.objects.filter(business=business, direction="in", date__range=(start, end)).aggregate(s=Sum("amount"))["s"] or 0
    paid = Payment.objects.filter(business=business, direction="out", date__range=(start, end)).aggregate(s=Sum("amount"))["s"] or 0
    gross = D(revenue) - cogs
    return Response({"from": start, "to": end, "revenue": q2(revenue), "cogs": q2(cogs), "gross_profit": q2(gross), "expenses": q2(expenses),
                     "net_profit": q2(gross - D(expenses)), "expenses_by_category": by_cat, "received": q2(received), "paid": q2(paid)})
