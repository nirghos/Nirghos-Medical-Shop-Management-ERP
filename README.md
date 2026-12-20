# Nirghos Medical Shop Management ERP

One SaaS platform, one database, three clients:

| Folder | What | Stack |
|---|---|---|
| `BE/` | REST API (`/api/v1/`, Swagger at `/api/docs/`) | Django 5 + DRF + JWT, SQLite (dev) / PostgreSQL (prod) |
| `FE/` | Web ERP (desktop / tablet) | Next.js 16 + React 19 + TypeScript + Tailwind 4 |
| `MA/` | Mobile app (quick operations) | Expo + React Native + TypeScript + expo-router |

Web and mobile talk to the **same API** — add a medicine on the web, it shows on the phone.

## Run it

```bash
# 1) API
cd BE
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo          # demo pharmacy, 2 branches, 25 medicines, 30 days of sales
python manage.py runserver          # http://127.0.0.1:8000  (docs: /api/docs/)

# 2) Web
cd FE && npm install && npm run dev      # http://localhost:3000   (API url in FE/.env.local)

# 3) Mobile
cd MA && npm install && npx expo start   # API url in MA/.env (Android emulator: http://10.0.2.2:8000/api/v1; real phone: http://<PC-LAN-IP>:8000/api/v1)
```

Demo logins (after `seed_demo`): `owner / Owner@123`, `pharmacist / Pharma@123`, `cashier / Cashier@123`, `manager / Manager@123`, SaaS super admin `superadmin / Super@12345`.

## What is built (Phase 1-4 of the plan, working end-to-end)

**Core rules enforced on the server (not just the UI)**
- Billing is one atomic transaction: validates prescription, locks batches (`select_for_update`), picks **FEFO** batches, deducts stock, writes invoice + stock ledger + H1/X register. Two cashiers cannot sell the last strip twice; retries are idempotent (`idempotency_key`).
- Expired / quarantined / recalled / empty batches can never be billed. Optional "block within N days of expiry".
- Schedule **H / H1 / X** (and any "prescription required" medicine) cannot be sold without a **pharmacist-verified**, in-date prescription that lists the medicine and has quantity left. No bypass path. H1/X sales write the statutory register.
- Finalised invoices are never edited: cancel (with reason, needs approval right) restores stock, or raise a sales return.
- Returns land in **quarantine**, never straight back to sellable stock; release needs an approver and is blocked for expired/recalled stock.
- Purchase posting creates/tops-up batches + ledger, needs the supplier's drug licence on file, rejects already-expired lots.
- Stock adjustments need approval. Branch transfers move batches (shortfall goes to quarantine).
- Multi-tenant: every record carries `business`; every queryset is tenant-filtered; branch-locked staff see only their branch; role/permission matrix per module/action; audit log on writes; login lockout; plan limits (branches / staff) enforced in the API.

**Web ERP screens (FE/src/app/(app))** — dashboard, POS (barcode, FEFO/batch pick, split pay, hold/resume, A4 / 58 / 80 mm print, WhatsApp share), sales invoices, sales returns, medicine master (+CSV import, categories, manufacturers), stock overview, stock ledger, adjustments, batch & expiry dashboard (quarantine / release / write-off / recall), purchase bills (entry, post, cancel), purchase orders, purchase returns, prescriptions (verify / reject / scan upload / dispensing history), stock transfers, suppliers + ledger, customers + ledger, doctors, barcode label printing, H1/X register, GST summary, P&L, expenses, payments, 8 reports with Excel/CSV/PDF export, branches, staff users, roles & permissions matrix, audit & login history, business settings, super-admin (tenants, plans, MRR).

**Mobile app (MA)** — login (JWT, secure storage, auto refresh), dashboard, stock list (search/filter), medicine detail + batches, **barcode scan**, new sale (cart, customer, prescription pick, cash/UPI/card/credit, WhatsApp share), sales history, expiry alerts, branch switch, read-only **offline cache** (billing always needs the server).

## Not built yet (next phases)
Offer/discount campaigns, HR attendance/salary, integrations marketplace (payment gateway, WhatsApp API, SMS), E-invoice, push notifications, Celery scheduled expiry/subscription alerts, mobile: purchase entry / prescription upload / reports, Gujarati translations, automated test suite, production deployment (Docker/Nginx/PostgreSQL/S3).

## Legal / compliance note
Drug schedule (H/H1/X), GST rate per medicine and retention rules must come from a **verified drug master** and be validated by a qualified pharmacist / your state drug authority before go-live. The software never approves a prescription itself.
