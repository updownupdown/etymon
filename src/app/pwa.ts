import { useSyncExternalStore } from "react";
import { registerSW } from "virtual:pwa-register";

/**
 * Service worker updates. A new version installs in the background and
 * waits; the learner applies it from the banner or Settings, which reloads.
 */

export type UpdateState = "idle" | "checking" | "current" | "ready" | "unavailable" | "error";

let state: UpdateState = "idle";
let registration: ServiceWorkerRegistration | undefined;
const listeners = new Set<() => void>();

function set(next: UpdateState) {
  state = next;
  listeners.forEach((l) => l());
}

const updateSW = registerSW({
  immediate: true,
  onRegisteredSW(_url, r) {
    registration = r;
    // Look for a new version hourly while the app stays open.
    if (r) setInterval(() => r.update().catch(() => {}), 60 * 60 * 1000);
  },
  onNeedRefresh() {
    set("ready");
  },
});

function waitForInstall(r: ServiceWorkerRegistration): Promise<void> {
  const worker = r.installing;
  if (!worker) return Promise.resolve();
  return new Promise((resolve) => {
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" || worker.state === "redundant") resolve();
    });
  });
}

export async function checkForUpdate(): Promise<void> {
  if (state === "ready") return;
  if (!registration) return set("unavailable");
  set("checking");
  try {
    await registration.update();
    await waitForInstall(registration);
    // onNeedRefresh may already have moved us to "ready".
    if (registration.waiting) set("ready");
    else if ((state as UpdateState) !== "ready") set("current");
  } catch {
    set(navigator.onLine ? "error" : "unavailable");
  }
}

export function applyUpdate(): void {
  void updateSW(true);
}

export function useUpdateState(): UpdateState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export const APP_VERSION = __APP_VERSION__;
export const BUILD_TIME = __BUILD_TIME__;
