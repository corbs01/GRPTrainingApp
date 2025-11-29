import { PuppyProfile } from "@state/puppyStore";

export type RemoteProfileRecord = PuppyProfile & {
  userId: string;
  updatedAt: string;
};

type ProfileListener = (record: RemoteProfileRecord | null) => void;

type SubscriptionMap = Map<string, Set<ProfileListener>>;

type SyncTransport = {
  fetchProfile: (userId: string) => Promise<RemoteProfileRecord | null>;
  pushProfile: (userId: string, profile: RemoteProfileRecord) => Promise<RemoteProfileRecord>;
  subscribe: (userId: string, listener: ProfileListener) => () => void;
};

class MemorySyncTransport implements SyncTransport {
  private readonly records = new Map<string, RemoteProfileRecord>();
  private readonly listeners: SubscriptionMap = new Map();

  async fetchProfile(userId: string) {
    return this.records.get(userId) ?? null;
  }

  async pushProfile(userId: string, profile: RemoteProfileRecord) {
    this.records.set(userId, profile);
    this.emit(userId, profile);
    return profile;
  }

  subscribe(userId: string, listener: ProfileListener) {
    const existing = this.listeners.get(userId) ?? new Set<ProfileListener>();
    existing.add(listener);
    this.listeners.set(userId, existing);

    return () => {
      const bucket = this.listeners.get(userId);
      if (!bucket) {
        return;
      }
      bucket.delete(listener);
      if (bucket.size === 0) {
        this.listeners.delete(userId);
      }
    };
  }

  private emit(userId: string, value: RemoteProfileRecord | null) {
    const bucket = this.listeners.get(userId);
    if (!bucket) {
      return;
    }
    bucket.forEach((listener) => listener(value));
  }
}

const defaultTransport = new MemorySyncTransport();

export class CloudSyncClient {
  constructor(private readonly transport: SyncTransport = defaultTransport) {}

  async fetchProfile(userId: string) {
    return this.transport.fetchProfile(userId);
  }

  async pushProfile(userId: string, profile: PuppyProfile) {
    const payload: RemoteProfileRecord = {
      ...profile,
      userId,
      updatedAt: profile.updatedAt ?? new Date().toISOString()
    };

    return this.transport.pushProfile(userId, payload);
  }

  subscribeToProfile(userId: string, listener: ProfileListener) {
    return this.transport.subscribe(userId, listener);
  }
}

export const syncClient = new CloudSyncClient();

export const compareUpdatedAt = (a?: string, b?: string) => {
  const timeA = a ? new Date(a).getTime() : 0;
  const timeB = b ? new Date(b).getTime() : 0;
  return timeA - timeB;
};
