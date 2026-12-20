import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useTheme = create<{ dark: boolean; collapsed: boolean; toggle: () => void; toggleSidebar: () => void }>()(
  persist(
    (set) => ({
      dark: false,
      collapsed: false,
      toggle: () => set((s) => ({ dark: !s.dark })),
      toggleSidebar: () => set((s) => ({ collapsed: !s.collapsed })),
    }),
    { name: "nirghos-med-theme" },
  ),
);
