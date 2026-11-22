import { createContext, useContext } from 'react';

/** A « +N » badge on a side tab, popping in after `delay` ms. */
export interface TabBadge {
  count: number;
  delay: number;
}

export type SideTabName = 'laundry' | 'wardrobe';

/** One showing of the badges; each new `key` plays them again. */
export interface TabBadges {
  key: number;
  badges: Partial<Record<SideTabName, TabBadge>>;
}

/**
 * Shows « +N » badges on the side tabs for as long as the evening sort's end
 * animation (design spec 04): transient, never saved. Provided by the tabs
 * layout, which draws the menu.
 */
export const ShowTabBadgesContext = createContext<(badges: TabBadges['badges']) => void>(
  () => undefined,
);

export function useShowTabBadges() {
  return useContext(ShowTabBadgesContext);
}
