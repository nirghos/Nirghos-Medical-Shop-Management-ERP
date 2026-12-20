"""python manage.py seed_demo  - creates plans, a super admin and a realistic demo pharmacy (2 branches, medicines, batches, 30 days of sales)."""
import random
from datetime import timedelta
from types import SimpleNamespace

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Role
from apps.businesses.models import Branch, Business
from apps.businesses.services import setup_business
from apps.catalog.models import Category, Manufacturer, Medicine
from apps.finance.models import Expense, ExpenseCategory, Payment
from apps.inventory.models import Batch
from apps.inventory.services import move_stock
from apps.parties.models import Customer, Doctor, Supplier
from apps.prescriptions.models import Prescription, PrescriptionItem
from apps.purchases.models import PurchaseBill, PurchaseItem
from apps.sales.services import create_invoice
from apps.saas.models import Plan, Subscription

User = get_user_model()

MEDS = [  # name, generic, strength, form, category, manufacturer, mrp, cost, gst, schedule, min
    ("Paracetamol", "Paracetamol", "500mg", "Tablet", "Tablets", "Cipla", 30, 19, 12, "none", 50),
    ("Dolo 650", "Paracetamol", "650mg", "Tablet", "Tablets", "Micro Labs", 32, 21, 12, "none", 60),
    ("Amoxicillin", "Amoxicillin", "250mg", "Capsule", "Capsules", "Sun Pharma", 85, 58, 12, "H", 30),
    ("Augmentin 625", "Amoxicillin + Clavulanic Acid", "625mg", "Tablet", "Tablets", "GSK", 204, 150, 12, "H", 20),
    ("Azithromycin", "Azithromycin", "500mg", "Tablet", "Tablets", "Zydus", 118, 80, 12, "H", 25),
    ("Ibuprofen", "Ibuprofen", "400mg", "Tablet", "Tablets", "Cipla", 24, 14, 12, "none", 40),
    ("Cetirizine", "Cetirizine", "10mg", "Tablet", "Tablets", "Dr Reddy's", 22, 12, 12, "none", 50),
    ("Pantoprazole", "Pantoprazole", "40mg", "Tablet", "Tablets", "Alkem", 98, 62, 12, "H", 40),
    ("Metformin", "Metformin", "500mg", "Tablet", "Diabetes Care", "USV", 42, 26, 12, "H", 40),
    ("Glimepiride", "Glimepiride", "2mg", "Tablet", "Diabetes Care", "Sanofi", 135, 96, 12, "H", 20),
    ("Amlodipine", "Amlodipine", "5mg", "Tablet", "Cardiac", "Torrent", 55, 33, 12, "H", 30),
    ("Atorvastatin", "Atorvastatin", "10mg", "Tablet", "Cardiac", "Lupin", 118, 74, 12, "H", 30),
    ("Alprazolam", "Alprazolam", "0.25mg", "Tablet", "Tablets", "Sun Pharma", 32, 20, 12, "H1", 15),
    ("Tramadol", "Tramadol", "50mg", "Capsule", "Capsules", "Zydus", 62, 41, 12, "H1", 15),
    ("Zolpidem", "Zolpidem", "10mg", "Tablet", "Tablets", "Cipla", 105, 70, 12, "X", 5),
    ("Vitamin C", "Ascorbic Acid", "500mg", "Tablet", "Vitamins & Supplements", "Abbott", 60, 38, 12, "none", 40),
    ("Becosules", "Vitamin B Complex", "", "Capsule", "Vitamins & Supplements", "Pfizer", 46, 30, 12, "none", 40),
    ("Calcium + D3", "Calcium Carbonate + Vitamin D3", "500mg", "Tablet", "Vitamins & Supplements", "Cipla", 118, 78, 12, "none", 30),
    ("ORS Powder", "Oral Rehydration Salts", "", "Powder", "Personal Care", "Abbott", 20, 12, 5, "none", 60),
    ("Cough Syrup", "Dextromethorphan", "100ml", "Syrup", "Syrups & Suspensions", "Dabur", 95, 62, 12, "none", 25),
    ("Betadine Ointment", "Povidone Iodine", "5%", "Ointment", "Ointments & Creams", "Win-Medicare", 85, 58, 18, "none", 20),
    ("Volini Gel", "Diclofenac", "30g", "Gel", "Ointments & Creams", "Sun Pharma", 135, 96, 12, "none", 20),
    ("Insulin Glargine", "Insulin Glargine", "100IU/ml", "Injection", "Diabetes Care", "Sanofi", 640, 520, 5, "H", 10),
    ("Digital Thermometer", "", "", "Other", "Devices & Equipment", "Dr. Morepen", 220, 140, 18, "none", 10),
    ("Surgical Mask", "", "3-ply", "Other", "Surgicals", "Venus", 10, 5, 5, "none", 100),
]
CUSTOMERS = ["Ramesh Patel", "Sunita Shah", "Kiran Mehta", "Hetal Desai", "Mahesh Joshi", "Nirali Trivedi", "Jayesh Modi", "Priya Parikh"]


class Command(BaseCommand):
    help = "Create demo data"

    @transaction.atomic
    def handle(self, *a, **o):
        random.seed(7)
        today = timezone.localdate()
        plans = {}
        for n, m, y, br, us in [("Starter", 499, 4990, 1, 2), ("Professional", 999, 9990, 1, 5), ("Business", 1999, 19990, 3, 15), ("Enterprise", 4999, 49990, 50, 200)]:
            plans[n], _ = Plan.objects.get_or_create(name=n, defaults=dict(monthly_price=m, yearly_price=y, max_branches=br, max_users=us))
        if not User.objects.filter(username="superadmin").exists():
            User.objects.create_superuser("superadmin", "super@nirghos.com", "Super@12345")
        if Business.objects.filter(name="Shree Medical Store").exists():
            self.stdout.write("Demo business already exists."); return
        b = Business.objects.create(name="Shree Medical Store", legal_name="Shree Medical Store", email="owner@shree.com", phone="9898012345", city="Ahmedabad", state="Gujarat",
                                    gstin="24ABCDE1234F1Z5", drug_licence_no="GJ-AHD-20B/21B-4821", drug_licence_expiry=today + timedelta(days=700), tagline="Your health, our priority")
        setup_business(b)
        Subscription.objects.create(business=b, plan=plans["Business"], status="active", start_date=today - timedelta(days=40), end_date=today + timedelta(days=325), billing_cycle="yearly")
        main = Branch.objects.create(business=b, name="Navrangpura (Main)", code="NVR", city="Ahmedabad", address="12, Swastik Society, Navrangpura", phone="079-26561234",
                                     gstin=b.gstin, drug_licence_no=b.drug_licence_no, is_default=True)
        second = Branch.objects.create(business=b, name="Satellite", code="SAT", city="Ahmedabad", address="Shop 4, Satellite Road", phone="079-26925678", gstin=b.gstin)
        roles = {r.name: r for r in Role.objects.filter(business=b)}
        owner = User.objects.create_user("owner", "owner@shree.com", "Owner@123", first_name="Rajesh", last_name="Shah", business=b, role=roles["Owner"])
        User.objects.create_user("pharmacist", "pharma@shree.com", "Pharma@123", first_name="Dr. Meera", last_name="Patel", business=b, branch=main, role=roles["Pharmacist"])
        User.objects.create_user("cashier", "cashier@shree.com", "Cashier@123", first_name="Amit", last_name="Solanki", business=b, branch=main, role=roles["Cashier"])
        User.objects.create_user("manager", "manager@shree.com", "Manager@123", first_name="Vikas", last_name="Rana", business=b, role=roles["Branch Manager"])
        mfrs = {n: Manufacturer.objects.get_or_create(business=b, name=n)[0] for n in {m[5] for m in MEDS}}
        cats = {c.name: c for c in Category.objects.filter(business=b)}
        meds = []
        for i, (n, g, s, f, c, m, mrp, cost, gst, sch, mn) in enumerate(MEDS, 1):
            meds.append(Medicine.objects.create(
                business=b, name=n, sku=f"MED{i:04d}", generic_name=g, strength=s, dosage_form=f, category=cats.get(c), manufacturer=mfrs[m], mrp=mrp, purchase_price=cost,
                sale_price=mrp, gst_rate=gst, schedule=sch, prescription_required=sch != "none", min_stock=mn, max_stock=mn * 10, barcode=f"89012{i:07d}", brand=n,
                rack_location=f"R{random.randint(1, 6)}-S{random.randint(1, 4)}", units_per_pack=10, cold_storage=("Insulin" in n)))
        sups = [Supplier.objects.create(business=b, name=n, company_name=n, contact_person=cp, mobile=mo, gstin=gs, drug_licence_no=dl, state="Gujarat", opening_balance=ob)
                for n, cp, mo, gs, dl, ob in [("ABC Pharma Distributors", "Nilesh Jain", "9825011111", "24AAACA1111A1Z1", "GJ-W-1001", 12000),
                                              ("Sanjivani Medi Agency", "Bhavin Shah", "9825022222", "24AAACS2222B1Z2", "GJ-W-1002", 0),
                                              ("Gujarat Drug House", "Tejas Patel", "9825033333", "24AAACG3333C1Z3", "GJ-W-1003", 5000)]]
        custs = [Customer.objects.create(business=b, name=n, mobile=f"98250{random.randint(10000, 99999)}", credit_limit=5000 if i < 3 else 0, refill_reminder_consent=i % 2 == 0)
                 for i, n in enumerate(CUSTOMERS)]
        docs = [Doctor.objects.create(business=b, name=n, registration_no=r, qualification="MBBS, MD", clinic_name=c, phone="9825099999")
                for n, r, c in [("Dr. Anil Mehta", "G-23455", "Mehta Clinic"), ("Dr. Shweta Desai", "G-31872", "Desai Health Care"), ("Dr. Kunal Shah", "G-40221", "City Hospital")]]
        req = SimpleNamespace(user=owner)
        for k, br in enumerate([main, second]):
            for n in range(8):
                bill = PurchaseBill.objects.create(business=b, branch=br, entry_no=f"PB-{br.code}{n:03d}", supplier=sups[n % 3], bill_no=f"INV-{random.randint(1000, 9999)}", bill_date=today - timedelta(days=45 - n * 3),
                                                   status="posted", posted_by=owner, posted_at=timezone.now())
                for m in meds[n::8]:
                    exp_days = random.choice([20, 45, 75, 150, 300, 500, 700])
                    qty = random.randint(60, 240) if m.min_stock > 5 else 20
                    batch = Batch.objects.create(business=b, branch=br, medicine=m, batch_no=f"{m.name[:2].upper()}{random.randint(100, 999)}{n}", mfg_date=today - timedelta(days=200),
                                                 expiry_date=today + timedelta(days=exp_days), mrp=m.mrp, purchase_rate=m.purchase_price, sale_rate=m.mrp, supplier=bill.supplier, rack=m.rack_location)
                    move_stock(batch, qty, "purchase", ref_no=bill.entry_no, note=str(bill.supplier))
                    PurchaseItem.objects.create(bill=bill, medicine=m, batch_no=batch.batch_no, expiry_date=batch.expiry_date, qty=qty, rate=m.purchase_price, gst_rate=m.gst_rate, mrp=m.mrp,
                                                sale_rate=m.mrp, taxable=qty * m.purchase_price, tax=round(qty * m.purchase_price * float(m.gst_rate) / 100, 2),
                                                total=round(qty * m.purchase_price * (1 + float(m.gst_rate) / 100), 2), batch=batch)
                items = bill.items.all()
                bill.subtotal = bill.taxable = sum(i.taxable for i in items); bill.tax = sum(i.tax for i in items)
                bill.total = round(bill.taxable + bill.tax); bill.paid_amount = bill.total if n % 2 == 0 else 0; bill.payment_status = "paid" if n % 2 == 0 else "unpaid"
                bill.save()
        # expired batch for demo
        Batch.objects.create(business=b, branch=main, medicine=meds[6], batch_no="CT-EXP1", expiry_date=today - timedelta(days=12), mrp=22, purchase_rate=12, sale_rate=22, qty=40, supplier=sups[0])
        # one verified prescription
        rx = Prescription.objects.create(business=b, branch=main, number="RX-00001", patient_name="Ramesh Patel", patient_age=54, patient_contact="9825012345", customer=custs[0], doctor=docs[0],
                                         prescription_date=today - timedelta(days=2), status="verified", verified_by=User.objects.get(username="pharmacist"), verified_at=timezone.now())
        for m, q in [(meds[2], 15), (meds[12], 10), (meds[8], 60)]:
            PrescriptionItem.objects.create(prescription=rx, medicine=m, medicine_name=m.name, qty=q, dosage="1-0-1", duration="5 days")
        Prescription.objects.create(business=b, branch=main, number="RX-00002", patient_name="Sunita Shah", patient_age=41, doctor=docs[1], doctor_registration_no=docs[1].registration_no,
                                    prescription_date=today - timedelta(days=1), status="pending")
        # 30 days of sales (OTC only; restricted items sold via prescription at the end)
        otc = [m for m in meds if m.schedule == "none" and "Insulin" not in m.name]
        for day in range(30, -1, -1):
            for _ in range(random.randint(4, 12)):
                lines = [{"medicine": str(m.pk), "qty": random.randint(1, 4)} for m in random.sample(otc, random.randint(1, 4))]
                pay = random.choice(["cash", "cash", "upi", "upi", "card"])
                try:
                    inv = create_invoice(req, random.choice([main, main, second]), {"items": lines, "payments": [{"mode": pay, "amount": 0}] if False else [], "customer_name": "Walk-in customer"})
                except Exception as e:  # noqa
                    continue
                inv.invoice_date = today - timedelta(days=day)
                inv.payment_mode = pay
                inv.save(update_fields=["invoice_date", "payment_mode"])
                inv.payments.update(mode=pay)
        create_invoice(req, main, {"items": [{"medicine": str(meds[2].pk), "qty": 10}, {"medicine": str(meds[12].pk), "qty": 5}], "prescription": str(rx.pk), "customer": str(custs[0].pk),
                                   "payments": [{"mode": "upi", "amount": 700}]})
        ec = ExpenseCategory.objects.filter(business=b)
        for d in range(0, 28, 4):
            Expense.objects.create(business=b, branch=main, category=random.choice(list(ec)), date=today - timedelta(days=d), amount=random.choice([1500, 3200, 800, 12000]), payee="Vendor")
        Payment.objects.create(business=b, branch=main, direction="out", supplier=sups[0], date=today - timedelta(days=5), amount=8000, mode="bank")
        self.stdout.write(self.style.SUCCESS("Demo ready.\n  Super admin: superadmin / Super@12345\n  Owner: owner / Owner@123   Pharmacist: pharmacist / Pharma@123   Cashier: cashier / Cashier@123"))
