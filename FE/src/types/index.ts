export interface BranchRef {
  id: string;
  name: string;
  code: string;
  is_default: boolean;
}

export interface User {
  id: string;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  mobile?: string;
  business: string | null;
  business_name: string | null;
  branch: string | null;
  branch_name: string | null;
  role: string | null;
  role_name: string | null;
  home_page: "dashboard" | "pos" | "inventory" | "purchases" | "prescriptions";
  is_superuser: boolean;
  is_admin: boolean;
  permissions: Record<string, string[]>;
  branches: BranchRef[];
  business_settings: { currency_symbol: string; gst_scheme: string; prices_include_tax: boolean; modules: string[]; logo: string | null; tagline: string } | null;
}

export interface Paginated<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export type Row = Record<string, unknown> & { id: string };
