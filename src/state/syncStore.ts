import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import { mmkvStorage } from "@lib/index";

type SyncPreferencesState = {
  syncEnabled: boolean;
  setSyncEnabled: (enabled: boolean) => void;
};

export const useSyncStore = create<SyncPreferencesState>()(
  persist(
    (set) => ({
      syncEnabled: true,
      setSyncEnabled: (enabled) => set({ syncEnabled: enabled })
    }),
    {
      name: "grp-sync-preferences",
      storage: createJSONStorage(() => mmkvStorage)
    }
  )
);
