from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.accounts import views as accounts
from apps.audit import views as audit
from apps.businesses import views as biz
from apps.catalog import views as catalog
from apps.finance import views as finance
from apps.inventory import views as inv
from apps.notifications import views as notifications
from apps.parties import views as parties
from apps.prescriptions import views as rx
from apps.purchases import views as purchases
from apps.reports import views as reports
from apps.saas import views as saas
from apps.sales import views as sales
from apps.transfers import views as transfers

router = DefaultRouter()
R = router.register
# settings / security
R("branches", biz.BranchViewSet, basename="branch")
R("users", accounts.UserViewSet, basename="user")
R("roles", accounts.RoleViewSet, basename="role")
R("audit-logs", audit.AuditLogViewSet, basename="audit-log")
R("login-logs", audit.LoginLogViewSet, basename="login-log")
R("notifications", notifications.MyNotificationViewSet, basename="notification")
# medicine master
R("medicines", catalog.MedicineViewSet, basename="medicine")
R("categories", catalog.CategoryViewSet, basename="category")
R("manufacturers", catalog.ManufacturerViewSet, basename="manufacturer")
# inventory
R("batches", inv.BatchViewSet, basename="batch")
R("stock-ledger", inv.LedgerViewSet, basename="stock-ledger")
R("stock-adjustments", inv.AdjustmentViewSet, basename="stock-adjustment")
R("transfers", transfers.TransferViewSet, basename="transfer")
# parties
R("suppliers", parties.SupplierViewSet, basename="supplier")
R("customers", parties.CustomerViewSet, basename="customer")
R("doctors", parties.DoctorViewSet, basename="doctor")
# purchase
R("purchase-bills", purchases.PurchaseBillViewSet, basename="purchase-bill")
R("purchase-orders", purchases.PurchaseOrderViewSet, basename="purchase-order")
R("purchase-returns", purchases.PurchaseReturnViewSet, basename="purchase-return")
# sales
R("invoices", sales.InvoiceViewSet, basename="invoice")
R("held-bills", sales.HeldBillViewSet, basename="held-bill")
R("sales-returns", sales.SalesReturnViewSet, basename="sales-return")
R("schedule-register", sales.RegisterViewSet, basename="schedule-register")
R("prescriptions", rx.PrescriptionViewSet, basename="prescription")
# money
R("payments", finance.PaymentViewSet, basename="payment")
R("expenses", finance.ExpenseViewSet, basename="expense")
R("expense-categories", finance.ExpenseCategoryViewSet, basename="expense-category")
# super admin
R("saas/plans", saas.PlanViewSet, basename="plan")
R("saas/tenants", saas.TenantViewSet, basename="tenant")

urlpatterns = [
    path("auth/", include("apps.accounts.auth_urls")),
    path("permissions/", accounts.permissions_view),
    path("settings/business/", biz.business_settings),
    path("dashboard/", reports.dashboard),
    path("reports/<str:name>/", reports.report),
    path("pos/search/", sales.pos_search),
    path("pos/checkout/", sales.pos_checkout),
    path("stock/overview/", inv.stock_overview),
    path("inventory/dashboard/", inv.inventory_dashboard),
    path("accounting/dashboard/", finance.accounting_dashboard),
    path("saas/dashboard/", saas.saas_dashboard),
    path("", include(router.urls)),
]
