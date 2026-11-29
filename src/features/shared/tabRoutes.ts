import type { Href } from 'expo-router';

import type { TabName } from '../../ui/TabBar';

export const TAB_HREF = {
  today: '/',
  laundry: '/laundry',
  wardrobe: '/wardrobe',
} as const satisfies Record<TabName, Href>;

/** The tab a route belongs to; Today for the routes outside the tabs. */
export function tabOf(pathname: string): TabName {
  if (pathname.startsWith(TAB_HREF.laundry)) return 'laundry';
  if (pathname.startsWith(TAB_HREF.wardrobe)) return 'wardrobe';
  return 'today';
}

/** The tab whose screen is shown; null under another route (adding a garment). */
export function shownTab(pathname: string): TabName | null {
  const tab = tabOf(pathname);
  return pathname === TAB_HREF[tab] ? tab : null;
}

/** A tab tapped from a route, until the navigation leaves that route. */
export interface TappedTab {
  tab: TabName;
  from: string;
}

/** The tab the menu shows: the one just tapped, or the route's. */
export function activeTab(tapped: TappedTab | null, pathname: string): TabName {
  return tapped?.from === pathname ? tapped.tab : tabOf(pathname);
}
