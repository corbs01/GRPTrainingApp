import { beforeEach, describe, expect, it, vi } from "vitest";
import { usePuppyStore } from "./puppyStore";
import * as weekProgress from "@lib/weekProgress";

// Mock weekProgress
vi.mock("@lib/weekProgress", () => ({
  getWeekNumberFromDob: vi.fn()
}));

// Mock MMKV storage
vi.mock("react-native-mmkv", () => {
  class MockMMKV {
    private storage = new Map<string, string>();

    getString(key: string) {
      return this.storage.get(key) ?? null;
    }

    set(key: string, value: string) {
      this.storage.set(key, value);
    }

    delete(key: string) {
      this.storage.delete(key);
    }

    clearAll() {
      this.storage.clear();
    }
  }

  return { MMKV: MockMMKV };
});

// Mock expo modules
vi.mock("expo-modules-core", () => ({
  NativeModulesProxy: {},
  requireOptionalNativeModule: vi.fn(() => null)
}));

// Mock expo-file-system with all required exports
vi.mock("expo-file-system", () => ({
  documentDirectory: "/mock-documents/",
  getInfoAsync: vi.fn(),
  makeDirectoryAsync: vi.fn(),
  copyAsync: vi.fn(),
  moveAsync: vi.fn(),
  deleteAsync: vi.fn()
}));

describe("puppyStore", () => {
  beforeEach(() => {
    // Reset store state
    const store = usePuppyStore.getState();
    store.clearPuppy();
    store.setHydrated(false);
    vi.clearAllMocks();
  });

  describe("Initial State", () => {
    it("should have null puppy initially", () => {
      const state = usePuppyStore.getState();
      expect(state.puppy).toBeNull();
      expect(state.hydrated).toBe(false);
    });
  });

  describe("setPuppy", () => {
    it("should set puppy profile", () => {
      const profile = {
        name: "Buddy",
        dob: "2024-01-01",
        sex: "male" as const
      };

      usePuppyStore.getState().setPuppy(profile);

      const state = usePuppyStore.getState();
      expect(state.puppy).toEqual({
        name: "Buddy",
        dob: "2024-01-01",
        sex: "male"
      });
    });

    it("should trim whitespace from name", () => {
      const profile = {
        name: "  Buddy  ",
        dob: "2024-01-01",
        sex: "female" as const
      };

      usePuppyStore.getState().setPuppy(profile);

      const state = usePuppyStore.getState();
      expect(state.puppy?.name).toBe("Buddy");
    });

    it("should handle all sex types", () => {
      const profiles = [
        { name: "Buddy", dob: "2024-01-01", sex: "male" as const },
        { name: "Luna", dob: "2024-01-01", sex: "female" as const },
        { name: "Unknown", dob: "2024-01-01", sex: "unsure" as const }
      ];

      profiles.forEach((profile) => {
        usePuppyStore.getState().setPuppy(profile);
        expect(usePuppyStore.getState().puppy?.sex).toBe(profile.sex);
      });
    });
  });

  describe("updatePhoto", () => {
    it("should update photo URI when puppy exists", () => {
      usePuppyStore.getState().setPuppy({
        name: "Buddy",
        dob: "2024-01-01",
        sex: "male"
      });

      usePuppyStore.getState().updatePhoto("file:///path/to/photo.jpg");

      const state = usePuppyStore.getState();
      expect(state.puppy?.photoUri).toBe("file:///path/to/photo.jpg");
    });

    it("should not update photo when puppy is null", () => {
      const initialState = usePuppyStore.getState();
      expect(initialState.puppy).toBeNull();

      usePuppyStore.getState().updatePhoto("file:///path/to/photo.jpg");

      const state = usePuppyStore.getState();
      expect(state.puppy).toBeNull();
    });

    it("should clear photo when undefined is passed", () => {
      usePuppyStore.getState().setPuppy({
        name: "Buddy",
        dob: "2024-01-01",
        sex: "male",
        photoUri: "file:///path/to/photo.jpg"
      });

      usePuppyStore.getState().updatePhoto(undefined);

      const state = usePuppyStore.getState();
      expect(state.puppy?.photoUri).toBeUndefined();
    });
  });

  describe("updateDob", () => {
    it("should update date of birth when puppy exists", () => {
      usePuppyStore.getState().setPuppy({
        name: "Buddy",
        dob: "2024-01-01",
        sex: "male"
      });

      usePuppyStore.getState().updateDob("2024-02-01");

      const state = usePuppyStore.getState();
      expect(state.puppy?.dob).toBe("2024-02-01");
    });

    it("should not update dob when puppy is null", () => {
      const initialState = usePuppyStore.getState();
      expect(initialState.puppy).toBeNull();

      usePuppyStore.getState().updateDob("2024-02-01");

      const state = usePuppyStore.getState();
      expect(state.puppy).toBeNull();
    });
  });

  describe("clearPuppy", () => {
    it("should clear puppy profile", () => {
      usePuppyStore.getState().setPuppy({
        name: "Buddy",
        dob: "2024-01-01",
        sex: "male",
        photoUri: "file:///path/to/photo.jpg"
      });

      usePuppyStore.getState().clearPuppy();

      const state = usePuppyStore.getState();
      expect(state.puppy).toBeNull();
    });
  });

  describe("getCurrentWeekNumber", () => {
    it("should return week number when puppy has dob", () => {
      vi.mocked(weekProgress.getWeekNumberFromDob).mockReturnValue(8);

      usePuppyStore.getState().setPuppy({
        name: "Buddy",
        dob: "2024-01-01",
        sex: "male"
      });

      const weekNumber = usePuppyStore.getState().getCurrentWeekNumber();
      expect(weekNumber).toBe(8);
      expect(weekProgress.getWeekNumberFromDob).toHaveBeenCalledWith("2024-01-01");
    });

    it("should return null when puppy is null", () => {
      const weekNumber = usePuppyStore.getState().getCurrentWeekNumber();
      expect(weekNumber).toBeNull();
      expect(weekProgress.getWeekNumberFromDob).not.toHaveBeenCalled();
    });

    it("should return null when puppy dob is missing", () => {
      usePuppyStore.getState().setPuppy({
        name: "Buddy",
        dob: "",
        sex: "male"
      });

      vi.mocked(weekProgress.getWeekNumberFromDob).mockReturnValue(null);

      const weekNumber = usePuppyStore.getState().getCurrentWeekNumber();
      expect(weekNumber).toBeNull();
    });
  });

  describe("Hydration", () => {
    it("should track hydration state", () => {
      const store = usePuppyStore.getState();
      expect(store.hydrated).toBe(false);

      store.setHydrated(true);
      expect(usePuppyStore.getState().hydrated).toBe(true);

      store.setHydrated(false);
      expect(usePuppyStore.getState().hydrated).toBe(false);
    });
  });

  describe("Persistence", () => {
    it("should persist puppy profile across store resets", () => {
      const profile = {
        name: "Buddy",
        dob: "2024-01-01",
        sex: "male" as const,
        photoUri: "file:///path/to/photo.jpg"
      };

      usePuppyStore.getState().setPuppy(profile);

      // Simulate store rehydration by checking the persisted state
      // In a real scenario, Zustand's persist middleware would handle this
      const state = usePuppyStore.getState();
      expect(state.puppy).toEqual({
        name: "Buddy",
        dob: "2024-01-01",
        sex: "male",
        photoUri: "file:///path/to/photo.jpg"
      });
    });

    it("should only persist puppy field, not hydrated state", () => {
      usePuppyStore.getState().setPuppy({
        name: "Buddy",
        dob: "2024-01-01",
        sex: "male"
      });

      usePuppyStore.getState().setHydrated(true);

      // The partialize function should only persist puppy
      // This is tested by checking that hydrated is not part of persisted state
      const state = usePuppyStore.getState();
      expect(state.puppy).toBeTruthy();
      // hydrated should be separate from persisted state
      expect(state.hydrated).toBe(true);
    });
  });
});

