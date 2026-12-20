import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "@/types";

interface AuthState {
  user: User | null;
  access: string | null;
  refresh: string | null;
  /** branch the user is working in ("" = all branches, owners only) */
  branchId: string;
  hydrated: boolean;
  setSession: (s: { user?: User; access: string; refresh?: string }) => void;
  setUser: (u: User) => void;
  setBranch: (id: string) => void;
  logout: () => void;
  can: (module: string, action: string) => boolean;
}

/** non-admin users tied to a branch only ever work in that branch (same rule as the API) */
export const isLocked = (u: User | null | undefined) => !!u?.branch && !u.is_admin && !u.is_superuser;

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      access: null,
      refresh: null,
      branchId: "",
      hydrated: false,
      setSession: (s) =>
        set((st) => {
          const user = s.user ?? st.user;
          // locked users always work in their own branch; others default to the default branch
          let branchId = st.branchId;
          if (isLocked(user)) branchId = user!.branch!;
          else if (!branchId && user?.branches?.length) branchId = (user.branches.find((b) => b.is_default) ?? user.branches[0]).id;
          return { user, access: s.access, refresh: s.refresh ?? st.refresh, branchId };
        }),
      setUser: (user) =>
        set((st) => ({
          user,
          branchId: isLocked(user) ? user.branch! : st.branchId && (st.branchId === "all" || user.branches.some((b) => b.id === st.branchId)) ? st.branchId : (user.branches.find((b) => b.is_default) ?? user.branches[0])?.id ?? "",
        })),
      setBranch: (branchId) => set({ branchId }),
      logout: () => set({ user: null, access: null, refresh: null }),
      can: (module, action) => {
        const u = get().user;
        if (!u) return false;
        if (u.is_admin || u.is_superuser) return true;
        return (u.permissions?.[module] ?? []).includes(action);
      },
    }),
    {
      name: "nirghos-med-auth",
      partialize: (s) => ({ user: s.user, access: s.access, refresh: s.refresh, branchId: s.branchId }),
    },
  ),
);

export const branchName = () => {
  const { user, branchId } = useAuth.getState();
  if (branchId === "all") return "All branches";
  return user?.branches.find((b) => b.id === branchId)?.name ?? "";
};
