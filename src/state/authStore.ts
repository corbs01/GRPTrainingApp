import { create } from "zustand";

export type AuthProvider = "passkey" | "google" | "apple";

export type AuthUser = {
  id: string;
  email: string;
  provider: AuthProvider;
  displayName?: string;
  loggedInAt: string;
};

type AuthState = {
  user: AuthUser | null;
  status: "signedOut" | "loading" | "ready";
  error: string | null;
  lastLoginAt: string | null;
  signInWithEmail: (email: string, passkey: string) => Promise<void>;
  signInWithOAuth: (provider: Exclude<AuthProvider, "passkey">) => Promise<void>;
  signOut: () => void;
};

const sleep = (duration: number) => new Promise((resolve) => setTimeout(resolve, duration));

const buildUserId = (email: string) =>
  `user_${email.toLowerCase().replace(/[^a-z0-9]/g, "")}_${Math.abs(Date.now())}`;

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  status: "signedOut",
  error: null,
  lastLoginAt: null,
  signInWithEmail: async (email, passkey) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !passkey.trim()) {
      set({ error: "Enter your email and passkey to continue." });
      return;
    }

    set({ status: "loading", error: null });
    await sleep(600);

    const loggedInAt = new Date().toISOString();
    set({
      user: {
        id: buildUserId(normalizedEmail),
        email: normalizedEmail,
        provider: "passkey",
        displayName: normalizedEmail.split("@")[0],
        loggedInAt
      },
      status: "ready",
      error: null,
      lastLoginAt: loggedInAt
    });
  },
  signInWithOAuth: async (provider) => {
    set({ status: "loading", error: null });
    await sleep(500);
    const loggedInAt = new Date().toISOString();
    set({
      user: {
        id: `${provider}_${Math.abs(Date.now())}`,
        email: `${provider}-user@example.com`,
        provider,
        displayName: provider === "google" ? "Google friend" : "Apple pal",
        loggedInAt
      },
      status: "ready",
      error: null,
      lastLoginAt: loggedInAt
    });
  },
  signOut: () => set({ user: null, status: "signedOut", error: null })
}));
