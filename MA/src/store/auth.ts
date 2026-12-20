import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

export interface Me {
  id: string; username: string; first_name: string; last_name: string; business_name: string | null; branch: string | null; branch_name: string | null; role_name: string | null;
  is_admin: boolean; is_superuser: boolean; permissions: Record<string, string[]>; branches: { id: string; name: string; code: string; is_default: boolean }[];
}
interface S {
  user: Me | null; access: string | null; refresh: string | null; branchId: string; ready: boolean;
  load: () => Promise<void>; setSession: (p: { access: string; refresh?: string; user?: Me }) => Promise<void>; setBranch: (id: string) => void; logout: () => Promise<void>;
  can: (module: string, action?: string) => boolean;
}
const KEY = "nirghos-session";

export const useAuth = create<S>((set, get) => ({
  user: null, access: null, refresh: null, branchId: "", ready: false,
  load: async () => {
    try {
      const raw = await SecureStore.getItemAsync(KEY);
      if (raw) set({ ...JSON.parse(raw), ready: true });
      else set({ ready: true });
    } catch {
      set({ ready: true });
    }
  },
  setSession: async ({ access, refresh, user }) => {
    const st = get();
    const u = user ?? st.user;
    let branchId = st.branchId;
    if (u && !u.is_admin && u.branch) branchId = u.branch;
    else if (u && !branchId) branchId = (u.branches.find((b) => b.is_default) ?? u.branches[0])?.id ?? "";
    const next = { user: u, access, refresh: refresh ?? st.refresh, branchId };
    set(next);
    await SecureStore.setItemAsync(KEY, JSON.stringify(next));
  },
  setBranch: (branchId) => {
    set({ branchId });
    const { user, access, refresh } = get();
    SecureStore.setItemAsync(KEY, JSON.stringify({ user, access, refresh, branchId })).catch(() => {});
  },
  logout: async () => {
    set({ user: null, access: null, refresh: null });
    await SecureStore.deleteItemAsync(KEY).catch(() => {});
  },
  can: (module, action = "view") => {
    const u = get().user;
    if (!u) return false;
    return u.is_admin || u.is_superuser || (u.permissions?.[module] ?? []).includes(action);
  },
}));
