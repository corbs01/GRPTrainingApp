import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import { mmkvStorage } from "@lib/index";
import { getWeekNumberFromDob } from "@lib/weekProgress";

export type PuppySex = "female" | "male" | "unsure";

export type PuppyProfile = {
  name: string;
  dob: string;
  sex: PuppySex;
  photoUri?: string;
  updatedAt?: string;
};

type PuppyState = {
  puppy: PuppyProfile | null;
  hydrated: boolean;
  lastSyncedAt: string | null;
  setHydrated: (hydrated: boolean) => void;
  setPuppy: (profile: PuppyProfile) => void;
  updatePhoto: (photoUri: string | undefined) => void;
  updateDob: (dobIso: string) => void;
  clearPuppy: () => void;
  getCurrentWeekNumber: () => number | null;
  setLastSyncedAt: (timestamp: string | null) => void;
};

export const usePuppyStore = create<PuppyState>()(
  persist(
    (set, get) => ({
      puppy: null,
      hydrated: false,
      lastSyncedAt: null,
      setHydrated: (hydrated) => set({ hydrated }),
      setPuppy: (profile) =>
        set({
          puppy: {
            ...profile,
            name: profile.name.trim(),
            updatedAt: profile.updatedAt ?? new Date().toISOString()
          }
        }),
      updatePhoto: (photoUri) =>
        set((state) =>
          state.puppy
            ? {
                puppy: {
                  ...state.puppy,
                  photoUri,
                  updatedAt: new Date().toISOString()
                }
              }
            : state
        ),
      updateDob: (dobIso) =>
        set((state) =>
          state.puppy
            ? {
                puppy: {
                  ...state.puppy,
                  dob: dobIso,
                  updatedAt: new Date().toISOString()
                }
              }
            : state
        ),
      clearPuppy: () =>
        set({
          puppy: null,
          lastSyncedAt: null
        }),
      getCurrentWeekNumber: () => {
        const dob = get().puppy?.dob;
        return dob ? getWeekNumberFromDob(dob) : null;
      },
      setLastSyncedAt: (timestamp) => set({ lastSyncedAt: timestamp })
    }),
    {
      name: "grp-puppy-store",
      storage: createJSONStorage(() => mmkvStorage),
      partialize: (state) => ({
        puppy: state.puppy,
        lastSyncedAt: state.lastSyncedAt
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      }
    }
  )
);
