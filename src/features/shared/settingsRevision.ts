import { useSyncExternalStore } from 'react';

// Counts the changes made to the settings, the weekly program or the city
// while the app runs. What reads them once (the day's weather, kept by the
// tabs layout) reads them again when it changes. The data stays in SQLite.
//
// A change made in the Settings screens is only marked: Today, mounted
// under them, would otherwise run the engine again at every tap, which took
// over a second per toggle on the Galaxy A06 (Candice, 30/11). The mark is
// turned into a new revision when the Settings close.
let revision = 0;
let pending = false;
const listeners = new Set<() => void>();
// The Settings screens themselves, told of every write made in any of them.
const writeListeners = new Set<() => void>();

function bump(): void {
  revision += 1;
  listeners.forEach((listener) => listener());
}

/** A settings write: read again once the Settings close. */
export function markSettingsChanged(): void {
  pending = true;
  writeListeners.forEach((listener) => listener());
}

/**
 * Hears every settings write, so an open Settings screen reads the
 * database again when another one (a sub-screen) changed it. Returns the
 * unsubscribe function.
 */
export function onSettingsWrite(listener: () => void): () => void {
  writeListeners.add(listener);
  return () => {
    writeListeners.delete(listener);
  };
}

/** Called when the Settings close: the readers follow, once. */
export function flushSettingsChanges(): void {
  if (!pending) return;
  pending = false;
  bump();
}

/** A write outside the Settings (onboarding, Today): the readers follow now. */
export function bumpSettingsRevision(): void {
  pending = false;
  bump();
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
