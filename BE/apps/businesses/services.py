"""New pharmacy onboarding: default roles (with sensible permissions), GST slabs, categories, chart of accounts."""
from common.constants import MODULES

ALL = ["view", "create", "edit", "delete", "export", "approve"]
RW = ["view", "create", "edit"]
V = ["view"]

DEFAULT_ROLES = {
    "Owner": {"is_admin": True, "home_page": "dashboard", "description": "Full control of the business", "permissions": {}},
    "Branch Manager": {"home_page": "dashboard", "description": "Runs a branch: sales, stock, staff, reports",
                       "permissions": {m: ALL for m in MODULES if m not in ("users", "roles", "settings", "audit", "branches")} | {"branches": V, "settings": V}},
    "Pharmacist": {"home_page": "pos", "description": "Dispenses medicines, verifies prescriptions, maintains registers",
                   "permissions": {"pos": ALL, "sales": RW + ["export"], "medicines": RW, "inventory": V, "batches": V, "prescriptions": ALL, "customers": RW,
                                   "doctors": RW, "returns": RW, "compliance": ["view", "create", "export"], "barcode": V}},
    "Cashier": {"home_page": "pos", "description": "POS billing and payments",
                "permissions": {"pos": RW, "sales": V, "medicines": V, "batches": V, "inventory": V, "customers": RW, "prescriptions": ["view", "create"],
                                "payments": ["view", "create"], "doctors": V}},
    "Inventory Manager": {"home_page": "inventory", "description": "Stock, batches, expiry and transfers",
                          "permissions": {"inventory": ALL, "batches": ALL, "medicines": ALL, "transfers": ALL, "barcode": ALL, "returns": RW, "dashboard": V,
                                          "reports": ["view", "export"]}},
    "Purchase Manager": {"home_page": "purchases", "description": "Suppliers and purchase entry",
                         "permissions": {"purchases": ALL, "suppliers": ALL, "medicines": RW, "batches": V, "inventory": V, "returns": RW, "payments": RW,
                                         "dashboard": V, "reports": ["view", "export"]}},
    "Accountant": {"home_page": "dashboard", "description": "GST, payments and accounts",
                   "permissions": {"accounting": ALL, "gst": ALL, "payments": ALL, "reports": ["view", "export"], "sales": ["view", "export"],
                                   "purchases": ["view", "export"], "suppliers": V, "customers": V, "dashboard": V, "hr": V}},
    "Auditor": {"home_page": "dashboard", "description": "Read-only access for audits",
                "permissions": {m: ["view", "export"] for m in MODULES if m not in ("users", "roles", "settings")}},
}

DEFAULT_CATEGORIES = ["Tablets", "Capsules", "Syrups & Suspensions", "Injections", "Ointments & Creams", "Drops", "Surgicals", "Ayurvedic", "Vitamins & Supplements",
                      "Diabetes Care", "Cardiac", "Baby Care", "Personal Care", "Devices & Equipment"]


def setup_business(business):
    from apps.accounts.models import Role
    from apps.catalog.models import Category
    from apps.finance.models import ExpenseCategory
    for name, cfg in DEFAULT_ROLES.items():
        Role.objects.get_or_create(business=business, name=name, defaults={
            "is_admin": cfg.get("is_admin", False), "is_system": True, "home_page": cfg["home_page"], "description": cfg["description"],
            "permissions": cfg["permissions"]})
    for c in DEFAULT_CATEGORIES:
        Category.objects.get_or_create(business=business, name=c)
    for h in ["Rent", "Electricity", "Salaries & wages", "Packaging", "Transport", "Licences & fees", "Marketing", "Repairs & maintenance", "Miscellaneous"]:
        ExpenseCategory.objects.get_or_create(business=business, name=h)
