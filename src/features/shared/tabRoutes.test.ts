import { activeTab, shownTab, tabOf } from './tabRoutes';

describe('tab routes', () => {
  it('names the tab of a route, and the one shown', () => {
    expect(tabOf('/laundry')).toBe('laundry');
    expect(tabOf('/add')).toBe('today');
    expect(shownTab('/')).toBe('today');
    expect(shownTab('/wardrobe')).toBe('wardrobe');
    expect(shownTab('/add')).toBeNull();
  });

  it('shows the tab just tapped until the route changes', () => {
    const tapped = { tab: 'wardrobe' as const, from: '/' };
    expect(activeTab(tapped, '/')).toBe('wardrobe');
    expect(activeTab(tapped, '/wardrobe')).toBe('wardrobe');
    // Back on the route it was tapped from: that route's tab.
    expect(activeTab(tapped, '/laundry')).toBe('laundry');
    expect(activeTab(null, '/')).toBe('today');
  });
});
