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
    ("Pantocid DSR", "Pantoprazole + Domperidone", "40mg", "Capsule", "Capsules", "Sun Pharma", 188, 126, 12, "H", 25),
    ("Montair LC", "Montelukast + Levocetirizine", "10mg", "Tablet", "Tablets", "Cipla", 215, 150, 12, "H", 20),
    ("Telma 40", "Telmisartan", "40mg", "Tablet", "Cardiac", "Lupin", 148, 98, 12, "H", 25),
    ("Ecosprin 75", "Aspirin", "75mg", "Tablet", "Cardiac", "USV", 5, 3, 12, "none", 80),
    ("Rosuvastatin", "Rosuvastatin", "10mg", "Tablet", "Cardiac", "Torrent", 210, 140, 12, "H", 20),
    ("Metformin SR", "Metformin", "1000mg", "Tablet", "Diabetes Care", "USV", 68, 44, 12, "H", 30),
    ("Janumet", "Sitagliptin + Metformin", "50/500mg", "Tablet", "Diabetes Care", "Sanofi", 352, 270, 12, "H", 10),
    ("Thyronorm", "Thyroxine", "50mcg", "Tablet", "Tablets", "Abbott", 185, 130, 12, "H", 15),
    ("Combiflam", "Ibuprofen + Paracetamol", "400/325mg", "Tablet", "Tablets", "Sanofi", 44, 29, 12, "none", 60),
    ("Crocin Advance", "Paracetamol", "500mg", "Tablet", "Tablets", "GSK", 20, 13, 12, "none", 60),
    ("Sinarest", "Paracetamol + Phenylephrine", "", "Tablet", "Tablets", "Centaur", 58, 38, 12, "none", 40),
    ("Allegra 120", "Fexofenadine", "120mg", "Tablet", "Tablets", "Sanofi", 205, 140, 12, "none", 20),
    ("Limcee", "Vitamin C", "500mg", "Tablet", "Vitamins & Supplements", "Abbott", 25, 15, 12, "none", 50),
    ("Shelcal 500", "Calcium + Vitamin D3", "500mg", "Tablet", "Vitamins & Supplements", "Torrent", 128, 88, 12, "none", 30),
    ("Neurobion Forte", "Vitamin B Complex", "", "Tablet", "Vitamins & Supplements", "P&G", 36, 24, 12, "none", 50),
    ("Revital H", "Multivitamin", "", "Capsule", "Vitamins & Supplements", "Sun Pharma", 355, 260, 12, "none", 20),
    ("Zincovit", "Multivitamin + Zinc", "", "Tablet", "Vitamins & Supplements", "Apex", 105, 72, 12, "none", 30),
    ("Digene Gel", "Antacid", "200ml", "Syrup", "Syrups & Suspensions", "Abbott", 118, 80, 12, "none", 20),
    ("Benadryl Syrup", "Diphenhydramine", "150ml", "Syrup", "Syrups & Suspensions", "J&J", 125, 86, 12, "none", 20),
    ("Ascoril LS", "Levosalbutamol + Ambroxol", "100ml", "Syrup", "Syrups & Suspensions", "Glenmark", 128, 90, 12, "H", 20),
    ("Zerodol-SP", "Aceclofenac + Paracetamol + Serratiopeptidase", "", "Tablet", "Tablets", "Ipca", 110, 74, 12, "H", 25),
    ("Moov Cream", "Pain Relief", "50g", "Cream", "Ointments & Creams", "Reckitt", 160, 112, 12, "none", 20),
    ("Soframycin Skin Cream", "Framycetin", "30g", "Cream", "Ointments & Creams", "Sanofi", 56, 38, 12, "none", 20),
    ("Candid Cream", "Clotrimazole", "15g", "Cream", "Ointments & Creams", "Glenmark", 98, 66, 12, "none", 15),
    ("Otrivin Nasal Drops", "Xylometazoline", "10ml", "Drops", "Drops", "GSK", 78, 54, 12, "none", 20),
    ("Refresh Tears Eye Drops", "Carboxymethylcellulose", "10ml", "Drops", "Drops", "Allergan", 142, 100, 12, "none", 15),
    ("Ciplox Eye Drops", "Ciprofloxacin", "10ml", "Drops", "Drops", "Cipla", 62, 42, 12, "H", 15),
    ("Asthalin Inhaler", "Salbutamol", "100mcg", "Inhaler", "Tablets", "Cipla", 165, 118, 12, "H", 15),
    ("Electral ORS", "Oral Rehydration Salts", "21.8g", "Powder", "Personal Care", "FDC", 22, 14, 5, "none", 60),
    ("Glucon-D", "Glucose", "450g", "Powder", "Personal Care", "Zydus", 175, 128, 12, "none", 15),
    ("Cerelac Wheat", "Infant Cereal", "300g", "Powder", "Baby Care", "Nestle", 268, 215, 18, "none", 15),
    ("Digital BP Monitor", "", "", "Other", "Devices & Equipment", "Omron", 1850, 1380, 18, "none", 3),
    ("Glucometer Strips", "", "50 strips", "Other", "Devices & Equipment", "Accu-Chek", 950, 760, 12, "none", 5),
    ("Crepe Bandage", "", "6 inch", "Other", "Surgicals", "Dynaplast", 78, 48, 12, "none", 20),
    ("Sanitary Pads", "", "XL 20s", "Other", "Personal Care", "Whisper", 185, 142, 12, "none", 20),
    ("Hand Sanitizer", "Isopropyl Alcohol", "200ml", "Lotion", "Personal Care", "Dettol", 112, 78, 18, "none", 25),
]
CUSTOMERS = ["Ramesh Patel", "Sunita Shah", "Kiran Mehta", "Hetal Desai", "Mahesh Joshi", "Nirali Trivedi", "Jayesh Modi", "Priya Parikh", "Dhruv Amin", "Bhavna Raval", "Chirag Thakkar", "Falguni Pandya", "Harsh Vyas", "Meena Bhatt"]


def _backdate(inv, day):
    """Give a back-dated demo invoice a believable time of day instead of 'now'."""
    from datetime import datetime, time
    from apps.sales.models import SalesInvoice
    t = time(random.randint(9, 20), random.randint(0, 59))
    ts = timezone.make_aware(datetime.combine(day, t))
    if ts > timezone.now():
        ts = timezone.now() - timedelta(minutes=random.randint(5, 240))
    SalesInvoice.objects.filter(pk=inv.pk).update(created_at=ts)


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
            for n in range(10):
                bill = PurchaseBill.objects.create(business=b, branch=br, entry_no=f"PB-{br.code}{n:03d}", supplier=sups[n % 3], bill_no=f"INV-{random.randint(1000, 9999)}", bill_date=today - timedelta(days=29 - n * 3),
                                                   status="posted", posted_by=owner, posted_at=timezone.now())
                for m in meds[n::10]:
                    exp_days = random.choice([25, 50, 80, 150, 300, 420, 540, 700]) if random.random() < 0.35 else random.choice([300, 420, 540, 700])
                    qty = random.randint(120, 320) if m.min_stock >= 30 else (random.randint(40, 100) if m.min_stock >= 10 else 12)
                    batch = Batch.objects.create(business=b, branch=br, medicine=m, batch_no=f"{m.name[:2].upper()}{random.randint(100, 999)}{n}", mfg_date=today - timedelta(days=200),
                                                 expiry_date=today + timedelta(days=exp_days), mrp=m.mrp, purchase_rate=m.purchase_price, sale_rate=m.mrp, supplier=bill.supplier, rack=m.rack_location)
                    move_stock(batch, qty, "purchase", ref_no=bill.entry_no, note=str(bill.supplier))
                    PurchaseItem.objects.create(bill=bill, medicine=m, batch_no=batch.batch_no, expiry_date=batch.expiry_date, qty=qty, rate=m.purchase_price, gst_rate=m.gst_rate, mrp=m.mrp,
                                                sale_rate=m.mrp, taxable=qty * m.purchase_price, tax=round(qty * m.purchase_price * float(m.gst_rate) / 100, 2),
                                                total=round(qty * m.purchase_price * (1 + float(m.gst_rate) / 100), 2), batch=batch)
                items = bill.items.all()
                bill.subtotal = bill.taxable = sum(i.taxable for i in items); bill.tax = sum(i.tax for i in items)
                bill.total = round(bill.taxable + bill.tax); bill.paid_amount = bill.total if n < 8 else 0; bill.payment_status = "paid" if n < 8 else "unpaid"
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
            for _ in range(random.randint(14, 30) if day else 9):
                lines = [{"medicine": str(m.pk), "qty": random.randint(1, 3)} for m in random.sample(otc, random.randint(1, 5))]
                pay = random.choice(["cash", "cash", "upi", "upi", "card"])
                try:
                    inv = create_invoice(req, random.choice([main, main, second]), {"items": lines, "payments": [{"mode": pay, "amount": 0}] if False else [], "customer_name": "Walk-in customer"})
                except Exception as e:  # noqa
                    continue
                inv.invoice_date = today - timedelta(days=day)
                _backdate(inv, inv.invoice_date)
                inv.payment_mode = pay
                inv.save(update_fields=["invoice_date", "payment_mode"])
                inv.payments.update(mode=pay)
        create_invoice(req, main, {"items": [{"medicine": str(meds[2].pk), "qty": 10}, {"medicine": str(meds[12].pk), "qty": 5}], "prescription": str(rx.pk), "customer": str(custs[0].pk),
                                   "payments": [{"mode": "upi", "amount": 700}]})
        pharm = User.objects.get(username="pharmacist")
        restricted = [m for m in meds if m.schedule == "H1"] * 2 + [m for m in meds if m.schedule == "H" and m.min_stock >= 20]
        for i in range(7):
            m = restricted[i % len(restricted)]; cu = custs[i + 1]; dc = docs[i % 3]; d = random.randint(1, 20)
            rxi = Prescription.objects.create(business=b, branch=main, number=f"RX-{i + 3:05d}", patient_name=cu.name, patient_age=random.randint(24, 71), customer=cu, doctor=dc,
                                              prescription_date=today - timedelta(days=d + 1), status="verified", verified_by=pharm, verified_at=timezone.now())
            PrescriptionItem.objects.create(prescription=rxi, medicine=m, medicine_name=m.name, qty=12, dosage="1-0-1", duration="6 days")
            try:
                inv = create_invoice(req, main, {"items": [{"medicine": str(m.pk), "qty": random.randint(4, 10)}], "prescription": str(rxi.pk), "customer": str(cu.pk), "payments": []})
                inv.invoice_date = today - timedelta(days=d); inv.save(update_fields=["invoice_date"]); _backdate(inv, inv.invoice_date)
            except Exception as e:  # noqa
                self.stdout.write(f"rx sale skipped: {e}")
        ec = {e.name: e for e in ExpenseCategory.objects.filter(business=b)}
        for head, amt, d in [("Rent", 12000, 24), ("Salaries & wages", 24000, 20), ("Electricity", 3400, 14), ("Transport", 1800, 9), ("Miscellaneous", 900, 4), ("Packaging", 1250, 2), ("Marketing", 2000, 11)]:
            Expense.objects.create(business=b, branch=main, category=ec[head], date=today - timedelta(days=d), amount=amt, payee="Vendor")
        Payment.objects.create(business=b, branch=main, direction="out", supplier=sups[0], date=today - timedelta(days=5), amount=8000, mode="bank")
        # a few workflow records through the real API (returns -> quarantine, transfer, stock adjustments) so those screens are not empty
        from rest_framework.test import APIClient
        from apps.sales.models import SalesInvoice
        api = APIClient(HTTP_HOST="localhost"); api.force_authenticate(owner)
        hdr = {"HTTP_X_BRANCH_ID": str(main.pk)}
        recent = list(SalesInvoice.objects.filter(branch=main, status="final", customer_name="Walk-in customer").order_by("-invoice_date")[:40])
        made = 0
        for inv in recent:
            if made >= 3:
                break
            si = inv.items.first()
            if not si or si.qty < 1:
                continue
            r = api.post("/api/v1/sales-returns/create/", {"invoice": str(inv.pk), "items": [{"sale_item": str(si.pk), "qty": 1}], "reason": ["Wrong Item", "Damaged Pack", "Customer Return"][made], "refund_mode": "cash"}, format="json", **hdr)
            made += 1 if r.status_code < 300 else 0
        sellable = list(Batch.objects.filter(branch=main, qty__gte=150, expiry_date__gt=today + timedelta(days=200)).select_related("medicine")[:3])
        if sellable:
            r = api.post("/api/v1/transfers/", {"from_branch": str(main.pk), "to_branch": str(second.pk), "transfer_date": str(today - timedelta(days=3)),
                                                "items": [{"batch": str(sellable[0].pk), "qty": 40}]}, format="json", **hdr)
            if r.status_code < 300:
                api.post(f"/api/v1/transfers/{r.json()['id']}/receive/", {}, format="json", **hdr)
            if len(sellable) > 1:
                api.post("/api/v1/transfers/", {"from_branch": str(main.pk), "to_branch": str(second.pk), "transfer_date": str(today), "items": [{"batch": str(sellable[1].pk), "qty": 25}]}, format="json", **hdr)
            for i, bt in enumerate(sellable[1:3]):
                r = api.post("/api/v1/stock-adjustments/", {"batch": str(bt.pk), "new_qty": bt.qty - 3, "reason": "count", "note": "Monthly physical stock count"}, format="json", **hdr)
                if i == 0 and r.status_code < 300:
                    api.post(f"/api/v1/stock-adjustments/{r.json()['id']}/approve/", {}, format="json", **hdr)
        self.stdout.write(self.style.SUCCESS("Demo ready.\n  Super admin: superadmin / Super@12345\n  Owner: owner / Owner@123   Pharmacist: pharmacist / Pharma@123   Cashier: cashier / Cashier@123"))
