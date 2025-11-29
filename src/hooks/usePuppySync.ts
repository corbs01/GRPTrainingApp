import { useEffect, useRef } from "react";

import { syncClient, compareUpdatedAt } from "@lib/syncClient";
import { useAuthStore } from "@state/authStore";
import { usePuppyStore, PuppyProfile } from "@state/puppyStore";
import { useSyncStore } from "@state/syncStore";

const mergeProfiles = (local: PuppyProfile | null, remote: PuppyProfile | null) => {
  if (local && remote) {
    return compareUpdatedAt(local.updatedAt, remote.updatedAt) >= 0 ? local : remote;
  }
  return local ?? remote ?? null;
};

export const usePuppySync = () => {
  const user = useAuthStore((state) => state.user);
  const syncEnabled = useSyncStore((state) => state.syncEnabled);
  const puppy = usePuppyStore((state) => state.puppy);
  const setPuppy = usePuppyStore((state) => state.setPuppy);
  const clearPuppy = usePuppyStore((state) => state.clearPuppy);
  const setLastSyncedAt = usePuppyStore((state) => state.setLastSyncedAt);
  const hydrated = usePuppyStore((state) => state.hydrated);
  const remoteFingerprint = useRef<string | null>(null);

  useEffect(() => {
    if (!user || !syncEnabled || !hydrated) {
      remoteFingerprint.current = null;
      return;
    }

    let isMounted = true;
    let unsubscribe: (() => void) | null = null;

    const hydrateFromCloud = async () => {
      const remote = await syncClient.fetchProfile(user.id);
      if (!isMounted) {
        return;
      }
      const currentLocal = usePuppyStore.getState().puppy;
      const winner = mergeProfiles(currentLocal, remote);
      if (winner) {
        setPuppy(winner);
        remoteFingerprint.current = winner.updatedAt ?? null;
        if (!remote || winner.updatedAt !== remote.updatedAt) {
          await syncClient.pushProfile(user.id, winner);
        }
      }
      setLastSyncedAt(new Date().toISOString());
    };

    hydrateFromCloud().catch((error) => {
      console.warn("Failed to hydrate puppy profile", error);
    });

    unsubscribe = syncClient.subscribeToProfile(user.id, (incoming) => {
      remoteFingerprint.current = incoming?.updatedAt ?? null;
      if (!incoming) {
        clearPuppy();
      } else {
        setPuppy(incoming);
      }
      setLastSyncedAt(new Date().toISOString());
    });

    const interval = setInterval(async () => {
      const latest = await syncClient.fetchProfile(user.id);
      const merged = mergeProfiles(usePuppyStore.getState().puppy, latest);
      if (merged) {
        remoteFingerprint.current = merged.updatedAt ?? null;
        setPuppy(merged);
        setLastSyncedAt(new Date().toISOString());
      }
    }, 60_000);

    return () => {
      isMounted = false;
      if (unsubscribe) {
        unsubscribe();
      }
      clearInterval(interval);
    };
  }, [user, syncEnabled, hydrated, clearPuppy, setLastSyncedAt, setPuppy]);

  useEffect(() => {
    if (!user || !syncEnabled || !puppy?.updatedAt) {
      return;
    }

    if (remoteFingerprint.current === puppy.updatedAt) {
      return;
    }

    let cancelled = false;
    const push = async () => {
      await syncClient.pushProfile(user.id, puppy);
      if (!cancelled) {
        remoteFingerprint.current = puppy.updatedAt ?? null;
        setLastSyncedAt(new Date().toISOString());
      }
    };

    push().catch((error) => {
      console.warn("Failed to push puppy profile", error);
    });

    return () => {
      cancelled = true;
    };
  }, [puppy, syncEnabled, user, setLastSyncedAt]);
};
