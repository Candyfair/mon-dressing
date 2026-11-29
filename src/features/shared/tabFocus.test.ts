import { renderHook } from '@testing-library/react-native';

import { focusTab, useTabFocusEffect } from './tabFocus';

describe('useTabFocusEffect', () => {
  afterEach(() => focusTab(null));

  it('runs when its tab comes on screen, not for another tab', async () => {
    const effect = jest.fn();
    await renderHook(() => useTabFocusEffect('laundry', effect));
    expect(effect).not.toHaveBeenCalled();
    focusTab('wardrobe');
    expect(effect).not.toHaveBeenCalled();
    focusTab('laundry');
    focusTab('laundry');
    expect(effect).toHaveBeenCalledTimes(1);
    focusTab(null);
    focusTab('laundry');
    expect(effect).toHaveBeenCalledTimes(2);
  });

  it('runs at once when its tab is already on screen, and stops once unmounted', async () => {
    focusTab('today');
    const effect = jest.fn();
    const { unmount } = await renderHook(() => useTabFocusEffect('today', effect));
    expect(effect).toHaveBeenCalledTimes(1);
    await unmount();
    focusTab(null);
    focusTab('today');
    expect(effect).toHaveBeenCalledTimes(1);
  });
});
