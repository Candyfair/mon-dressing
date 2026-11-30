import { act, renderHook } from '@testing-library/react-native';

import {
  bumpSettingsRevision,
  flushSettingsChanges,
  markSettingsChanged,
  useSettingsRevision,
} from './settingsRevision';

describe('settings revision', () => {
  it('waits for the Settings to close before the readers follow', async () => {
    const { result } = await renderHook(() => useSettingsRevision());
    const start = result.current;

    await act(() => {
      markSettingsChanged();
      markSettingsChanged();
    });
    expect(result.current).toBe(start);

    await act(() => flushSettingsChanges());
    expect(result.current).toBe(start + 1);

    // Nothing changed since: closing again reads nothing.
    await act(() => flushSettingsChanges());
    expect(result.current).toBe(start + 1);
  });

  it('follows at once for a write outside the Settings', async () => {
    const { result } = await renderHook(() => useSettingsRevision());
    const start = result.current;
    await act(() => bumpSettingsRevision());
    expect(result.current).toBe(start + 1);
  });
});
