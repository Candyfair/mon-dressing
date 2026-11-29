import { type Href, router, Tabs, usePathname } from 'expo-router';
import { type ComponentProps, useCallback, useEffect, useState } from 'react';

import { focusTab } from '../../features/shared/tabFocus';
import { useDayWeather } from '../../features/today/useDayWeather';
import { GlassStage } from '../../ui/GlassStage';
import { motion } from '../../ui/motion';
import { TabBar, type TabName } from '../../ui/TabBar';
import { WeatherBackground } from '../../ui/WeatherBackground';
import { ShowTabBadgesContext, type TabBadges } from '../../ui/tabBadges';

const HREF = {
  today: '/',
  laundry: '/laundry',
  wardrobe: '/wardrobe',
} as const satisfies Record<TabName, Href>;

function tabOf(pathname: string): TabName {
  if (pathname.startsWith(HREF.laundry)) return 'laundry';
  if (pathname.startsWith(HREF.wardrobe)) return 'wardrobe';
  return 'today';
}

/** The tab whose screen is shown; null under another route (adding a garment). */
function shownTab(pathname: string): TabName | null {
  const tab = tabOf(pathname);
  return pathname === HREF[tab] ? tab : null;
}

// The menu is drawn outside the navigator, over the GlassStage target, so
// that it can blur the screens on Android.
const noTabBar = () => null;

// Built once: the navigator does not render again with the menu.
const screenOptions = {
  headerShown: false,
  sceneStyle: { backgroundColor: 'transparent' },
  animation: 'fade',
  transitionSpec: {
    animation: 'timing',
    config: { duration: motion.tabs.screenFade },
  },
} as const;

export default function TabsLayout() {
  // The menu takes the day's weather tint in the dark theme.
  const { weather } = useDayWeather();
  // The « +N » badges of the evening sort's end, shown from Today.
  const [badges, setBadges] = useState<TabBadges>({ key: 0, badges: {} });
  const showBadges = useCallback(
    (next: TabBadges['badges']) => setBadges((current) => ({ key: current.key + 1, badges: next })),
    [],
  );
  return (
    <ShowTabBadgesContext value={showBadges}>
      <GlassStage
        behind={
          <>
            {/* Under the screens as they cross-fade: the day's background
                rather than the navigator's white (Candice, 29/11/2026). */}
            <WeatherBackground ambience={weather.ambience} />
            <Tabs tabBar={noTabBar} screenOptions={screenOptions}>
              <Tabs.Screen name="index" />
              <Tabs.Screen name="laundry" />
              <Tabs.Screen name="wardrobe" />
            </Tabs>
          </>
        }
      >
        <TabMenu ambience={weather.ambience} badges={badges} />
      </GlassStage>
    </ShowTabBadgesContext>
  );
}

/**
 * The menu follows the route on its own: a tab change renders it, not the
 * navigator and its screens.
 */
function TabMenu({ ambience, badges }: Pick<ComponentProps<typeof TabBar>, 'ambience' | 'badges'>) {
  const pathname = usePathname();
  useEffect(() => focusTab(shownTab(pathname)), [pathname]);
  // The tab tapped, until its screen is shown: the bubble moves at once,
  // while the new screen renders (it waited for it before, Candice 29/11).
  const [tapped, setTapped] = useState<{ tab: TabName; from: string } | null>(null);
  // Forgotten once the route changes, so a later back to `from` shows its tab.
  if (tapped && tapped.from !== pathname) setTapped(null);
  const active = tapped?.from === pathname ? tapped.tab : tabOf(pathname);
  const select = (tab: TabName) => {
    setTapped({ tab, from: pathname });
    // The bubble starts on this frame, the screen on the next.
    requestAnimationFrame(() => router.navigate(HREF[tab]));
  };
  return <TabBar active={active} onSelect={select} ambience={ambience} badges={badges} />;
}
