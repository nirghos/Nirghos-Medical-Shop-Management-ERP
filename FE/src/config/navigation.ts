import {
  BarChart3, Barcode, BookText, Boxes, Building2, ClipboardPlus, CalendarClock, FileText, Gauge, Landmark, MonitorSmartphone, Percent, Pill, ReceiptText, Repeat, ScrollText,
  Settings, ShieldCheck, Stethoscope, Truck, Undo2, UserCog, Users, Wallet, Shield, type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  module?: string;
  action?: string;
}

export interface NavGroup {
  label: string;
  icon: LucideIcon;
  href?: string;
  module?: string;
  items?: NavItem[];
}

export const NAV: NavGroup[] = [
  { label: "Dashboard", icon: Gauge, href: "/dashboard", module: "dashboard" },
  { label: "POS Billing", icon: MonitorSmartphone, href: "/pos", module: "pos" },
  {
    label: "Sales",
    icon: ReceiptText,
    items: [
      { label: "Sales invoices", href: "/sales", module: "sales" },
      { label: "Sales returns", href: "/returns", module: "returns" },
    ],
  },
  {
    label: "Medicine Master",
    icon: Pill,
    items: [
      { label: "Medicines", href: "/medicines", module: "medicines" },
      { label: "Categories", href: "/medicines/categories", module: "medicines" },
      { label: "Manufacturers", href: "/medicines/manufacturers", module: "medicines" },
    ],
  },
  {
    label: "Inventory",
    icon: Boxes,
    items: [
      { label: "Stock overview", href: "/inventory", module: "inventory" },
      { label: "Stock ledger", href: "/inventory/ledger", module: "inventory" },
      { label: "Adjustments & audit", href: "/inventory/adjustments", module: "inventory" },
    ],
  },
  {
    label: "Batch & Expiry",
    icon: CalendarClock,
    items: [
      { label: "Expiry dashboard", href: "/batches/expiry", module: "batches" },
      { label: "All batches", href: "/batches", module: "batches" },
    ],
  },
  {
    label: "Purchase",
    icon: Truck,
    items: [
      { label: "Purchase bills", href: "/purchases", module: "purchases" },
      { label: "Purchase orders", href: "/purchases/orders", module: "purchases" },
      { label: "Purchase returns", href: "/purchases/returns", module: "returns" },
    ],
  },
  { label: "Prescriptions", icon: ClipboardPlus, href: "/prescriptions", module: "prescriptions" },
  { label: "Stock Transfer", icon: Repeat, href: "/transfers", module: "transfers" },
  {
    label: "Parties",
    icon: Users,
    items: [
      { label: "Suppliers", href: "/suppliers", module: "suppliers" },
      { label: "Customers", href: "/customers", module: "customers" },
      { label: "Doctors", href: "/doctors", module: "doctors" },
    ],
  },
  { label: "Barcode & Labels", icon: Barcode, href: "/barcode", module: "barcode" },
  { label: "H1 / X Registers", icon: BookText, href: "/compliance", module: "compliance" },
  {
    label: "GST & Accounting",
    icon: Landmark,
    items: [
      { label: "GST summary", href: "/gst", module: "gst" },
      { label: "Profit & Loss", href: "/accounting", module: "accounting" },
      { label: "Expenses", href: "/accounting/expenses", module: "accounting" },
      { label: "Expense heads", href: "/accounting/categories", module: "accounting" },
      { label: "Payments", href: "/payments", module: "payments" },
    ],
  },
  { label: "Reports", icon: BarChart3, href: "/reports", module: "reports" },
  { label: "Branches", icon: Building2, href: "/branches", module: "branches" },
  {
    label: "Settings",
    icon: Settings,
    items: [
      { label: "Business settings", href: "/settings", module: "settings" },
      { label: "Staff users", href: "/settings/users", module: "users" },
      { label: "Roles & permissions", href: "/settings/roles", module: "roles" },
      { label: "Audit logs", href: "/settings/audit", module: "audit" },
      { label: "Login history", href: "/settings/logins", module: "audit" },
    ],
  },
];

export const SUPER_NAV: NavGroup[] = [
  { label: "SaaS dashboard", icon: Gauge, href: "/super-admin" },
  { label: "Tenants", icon: Building2, href: "/super-admin/tenants" },
  { label: "Plans", icon: Wallet, href: "/super-admin/plans" },
];

export const HOME_ROUTE: Record<string, string> = { dashboard: "/dashboard", pos: "/pos", inventory: "/inventory", purchases: "/purchases", prescriptions: "/prescriptions" };
export const ICONS = { FileText, ScrollText, ShieldCheck, Stethoscope, UserCog, Percent, Undo2, Shield };
