import { useEffect } from 'react';

import type { TabName } from '../../ui/TabBar';

// Which tab is on screen, said by the tabs layout. Expo Router's
// useFocusEffect reads the navigation state, so every screen using it
// rendered again on each tab change, before the new tab could show
// (about 200 ms each on the Galaxy A06, Candice 29/11). Here, a screen only
// hears about its own tab.
type Listener = () => void;

let focused: TabName | null = null;
const listeners = new Map<TabName, Set<Listener>>();

/** The tab on screen, or null under another route (adding a garment). */
export function focusTab(tab: TabName | null): void {
  if (tab === focused) return;
  focused = tab;
  if (tab) listeners.get(tab)?.forEach((listener) => listener());
}

/**
 * Runs `effect` when its tab comes on screen, and at once if it already is
 * (or when `effect` changes meanwhile). Memoise it with useCallback.
 */
export function useTabFocusEffect(tab: TabName, effect: () => void): void {
  useEffect(() => {
    let tabListeners = listeners.get(tab);
    if (!tabListeners) {
      tabListeners = new Set();
      listeners.set(tab, tabListeners);
    }
    tabListeners.add(effect);
    if (focused === tab) effect();
    return () => {
      tabListeners.delete(effect);
    };
  }, [tab, effect]);
}
