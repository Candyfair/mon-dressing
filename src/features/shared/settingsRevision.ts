import { useSyncExternalStore } from 'react';

// Counts the changes made to the settings, the weekly program or the city
// while the app runs. What reads them once (the day's weather, kept by the
// tabs layout) reads them again when it changes. The data stays in SQLite.
let revision = 0;
const listeners = new Set<() => void>();

/** Called after writing a setting the day's context or weather depends on. */
export function bumpSettingsRevision(): void {
  revision += 1;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The current revision, re-rendering its reader on each change. */
export function useSettingsRevision(): number {
  return useSyncExternalStore(subscribe, () => revision);
}
