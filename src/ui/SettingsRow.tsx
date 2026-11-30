import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from './Icon';
import { Switch } from './Switch';
import { useTheme } from './theme';
import { fontFamilies, spacing } from './tokens';

const ROW_ICON = 20;
const CHEVRON = 16;
const MIN_HEIGHT = 52;

// The one control on the right of a row (design-system SettingsGroup).
export type SettingsControl =
  // Value + chevron: opens a screen or a selector.
  | { kind: 'link'; value?: string; onPress: () => void }
  | { kind: 'switch'; on: boolean; onChange: (on: boolean) => void }
  // A value shown with nothing to open (the version).
  | { kind: 'value'; value: string }
  // Its own accessible control (a counter, a segmented choice).
  | { kind: 'custom'; node: ReactNode };

interface SettingsRowProps {
  label: string;
  // Under the label, in `ink-secondary`.
  hint?: string;
  icon?: IconName;
  control: SettingsControl;
  // A label the value alone would not explain to a screen reader.
  accessibilityHint?: string;
}

/** A settings row: the whole row is the touch target, at least 52 pt high. */
export function SettingsRow({ label, hint, icon, control, accessibilityHint }: SettingsRowProps) {
  const { colors } = useTheme();
  const body = (
    <>
      {icon !== undefined ? <Icon name={icon} size={ROW_ICON} color={colors.rowIcon} /> : null}
      <View style={styles.labels}>
        <Text style={[styles.label, { color: colors.ink }]}>{label}</Text>
        {hint !== undefined ? (
          <Text style={[styles.hint, { color: colors.inkSecondary }]}>{hint}</Text>
        ) : null}
      </View>
    </>
  );
  switch (control.kind) {
    case 'link':
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={control.value !== undefined ? `${label}, ${control.value}` : label}
          accessibilityHint={accessibilityHint}
          onPress={control.onPress}
          style={styles.row}
        >
          {body}
          {control.value !== undefined ? (
            <Text style={[styles.value, { color: colors.inkSecondary }]} numberOfLines={1}>
              {control.value}
            </Text>
          ) : null}
          <Icon name="chevronRight" size={CHEVRON} color={colors.inkSecondary} />
        </Pressable>
      );
    case 'switch':
      return (
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel={label}
          accessibilityHint={hint}
          accessibilityState={{ checked: control.on }}
          onPress={() => control.onChange(!control.on)}
          style={styles.row}
        >
          {body}
          <Switch on={control.on} />
        </Pressable>
      );
    case 'value':
      return (
        <View accessible accessibilityLabel={`${label}, ${control.value}`} style={styles.row}>
          {body}
          <Text style={[styles.value, { color: colors.inkSecondary }]}>{control.value}</Text>
        </View>
      );
    case 'custom':
      return (
        <View style={[styles.row, styles.wrap]}>
          {body}
          {control.node}
        </View>
      );
    default: {
      const exhaustive: never = control;
      return exhaustive;
    }
  }
}

const styles = StyleSheet.create({
  row: {
    minHeight: MIN_HEIGHT,
    paddingVertical: spacing.space8,
    paddingHorizontal: spacing.space14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  // A wide control goes under the label rather than squeezing it.
  wrap: { flexWrap: 'wrap', rowGap: spacing.space8 },
  labels: { flex: 1, minWidth: 140 },
  label: { fontFamily: fontFamilies.text, fontWeight: '500', fontSize: 15, lineHeight: 19.5 },
  hint: {
    marginTop: spacing.space2,
    fontFamily: fontFamilies.text,
    fontSize: 12.5,
    lineHeight: 16.25,
  },
  value: { flexShrink: 1, fontFamily: fontFamilies.text, fontSize: 14 },
});
