ACTIONS = ["view", "create", "edit", "delete", "export", "approve"]

# permission modules (one per ERP area); a role stores {"module": ["view", "create", ...]}
MODULES = [
    "dashboard", "pos", "sales", "medicines", "inventory", "batches", "purchases", "prescriptions", "suppliers", "customers", "doctors", "returns",
    "transfers", "barcode", "gst", "accounting", "payments", "hr", "reports", "compliance", "branches", "settings", "users", "roles", "audit",
]

MODULE_LABELS = {
    "dashboard": "Dashboard", "pos": "POS Billing", "sales": "Sales & Invoices", "medicines": "Medicine Master", "inventory": "Inventory",
    "batches": "Batch & Expiry", "purchases": "Purchase", "prescriptions": "Prescriptions", "suppliers": "Suppliers", "customers": "Customers",
    "doctors": "Doctors", "returns": "Returns", "transfers": "Stock Transfer", "barcode": "Barcode & Labels", "gst": "GST & Tax",
    "accounting": "Accounting", "payments": "Payments", "hr": "Staff & HR", "reports": "Reports", "compliance": "H1 / Schedule X Registers",
    "branches": "Branches", "settings": "Settings", "users": "Users", "roles": "Roles & Permissions", "audit": "Audit logs",
}

STATUS_CHOICES = [("active", "Active"), ("inactive", "Inactive")]
HOME_PAGES = [("dashboard", "Dashboard"), ("pos", "POS billing"), ("inventory", "Inventory"), ("purchases", "Purchase"), ("prescriptions", "Prescriptions")]

UNITS = [("strip", "Strip"), ("tablet", "Tablet"), ("capsule", "Capsule"), ("bottle", "Bottle"), ("box", "Box"), ("vial", "Vial"), ("tube", "Tube"), ("pcs", "Pieces"), ("sachet", "Sachet")]
PAYMENT_METHODS = [("cash", "Cash"), ("upi", "UPI"), ("card", "Card"), ("bank", "Bank transfer"), ("credit", "Credit (pay later)")]
PAY_MODES = [("cash", "Cash"), ("upi", "UPI"), ("card", "Card"), ("bank", "Bank transfer"), ("cheque", "Cheque")]
INDIAN_STATES = [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
    "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
    "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Delhi", "Jammu and Kashmir", "Ladakh", "Puducherry", "Chandigarh",
]
DOSAGE_FORMS = ["Tablet", "Capsule", "Syrup", "Suspension", "Injection", "Ointment", "Cream", "Gel", "Drops", "Inhaler", "Powder", "Lotion", "Spray", "Sachet", "Other"]
SCHEDULES = [("none", "OTC / Non-scheduled"), ("H", "Schedule H"), ("H1", "Schedule H1"), ("X", "Schedule X")]
