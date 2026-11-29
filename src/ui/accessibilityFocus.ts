import type { ComponentRef } from 'react';
import { AccessibilityInfo, findNodeHandle, type View } from 'react-native';

export type FocusTarget = ComponentRef<typeof View>;

/** Moves the screen reader's focus onto a view, when it is still drawn. */
export function moveAccessibilityFocus(target: FocusTarget | null | undefined): void {
  const node = target ? findNodeHandle(target) : null;
  if (typeof node === 'number') AccessibilityInfo.setAccessibilityFocus(node);
}
