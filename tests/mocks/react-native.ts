export type AppStateStatus = "active" | "background" | "inactive" | "unknown";

type Listener = (status: AppStateStatus) => void;

type Subscription = {
  remove: () => void;
};

const noop = () => {};

export const AppState = {
  addEventListener: (_event: "change", listener: Listener): Subscription => {
    // Tests don't rely on AppState transitions, so we only capture the listener.
    return { remove: noop };
  }
};
