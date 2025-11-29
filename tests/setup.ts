import { afterEach, beforeEach, vi } from "vitest";

// Mock react-native-mmkv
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

    getAllKeys() {
      return Array.from(this.storage.keys());
    }
  }

  return { MMKV: MockMMKV };
});

// Mock expo modules that might be used
vi.mock("expo-status-bar", () => ({
  StatusBar: () => null
}));

vi.mock("expo-blur", () => ({
  BlurView: ({ children }: { children: any }) => children
}));

// Mock expo-modules-core
vi.mock("expo-modules-core", () => ({
  NativeModulesProxy: {},
  requireOptionalNativeModule: vi.fn(() => null)
}));

// Mock expo modules that depend on expo-modules-core
vi.mock("expo-file-system", () => ({
  documentDirectory: "/mock-documents/",
  getInfoAsync: vi.fn(),
  makeDirectoryAsync: vi.fn(),
  copyAsync: vi.fn(),
  moveAsync: vi.fn(),
  deleteAsync: vi.fn()
}));
vi.mock("expo-image-manipulator", () => ({
  manipulateAsync: vi.fn(),
  SaveFormat: {
    JPEG: "jpeg",
    PNG: "png"
  }
}));
vi.mock("expo-image-picker", () => ({}));
vi.mock("expo-sqlite", () => ({}));

// Mock react-native-gesture-handler
vi.mock("react-native-gesture-handler", () => ({
  GestureHandlerRootView: ({ children }: { children: any }) => children,
  Gesture: {},
  GestureDetector: ({ children }: { children: any }) => children
}));

// Mock react-native-safe-area-context
vi.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children: any }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 })
}));

// Cleanup after each test
afterEach(() => {
  vi.clearAllMocks();
});

// Global test setup
beforeEach(() => {
  // Reset any global state if needed
});

