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
  // Disabled: shown faded, does not open (« Ports avant lavage » without
  // airing).
  | { kind: 'link'; value?: string; onPress: () => void; disabled?: boolean }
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
}

/** A settings row: the whole row is the touch target, at least 52 pt high. */
export function SettingsRow({ label, hint, icon, control }: SettingsRowProps) {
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
          accessibilityHint={hint}
          accessibilityState={{ disabled: control.disabled === true }}
          disabled={control.disabled}
          onPress={control.onPress}
          style={[styles.row, control.disabled && styles.disabled]}
        >
          {body}
          {control.value !== undefined ? (
            <Text style={[styles.value, { color: colors.inkSecondary }]}>{control.value}</Text>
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
  disabled: { opacity: 0.4 },
  labels: { flex: 1, minWidth: 120 },
  label: { fontFamily: fontFamilies.text, fontWeight: '500', fontSize: 15, lineHeight: 19.5 },
  hint: {
    marginTop: spacing.space2,
    fontFamily: fontFamilies.text,
    fontSize: 12.5,
    lineHeight: 16.25,
  },
  // A long value wraps on two lines rather than being cut (« Bureau 3 j ·
  // Télé 2 j » on the A06, Candice 30/11).
  value: {
    flexShrink: 1,
    maxWidth: '55%',
    textAlign: 'right',
    fontFamily: fontFamilies.text,
    fontSize: 14,
  },
});
