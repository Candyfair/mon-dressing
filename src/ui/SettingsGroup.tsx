import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Glass } from './Glass';
import { useTheme } from './theme';
import { fontFamilies, radius, spacing } from './tokens';

interface SettingsGroupProps {
  // Small capitals above the card; none for a screen with a single group.
  title?: string;
  children: ReactNode;
}

/**
 * A group of settings rows on a glass card (design-system SettingsGroup),
 * a divider between two rows, none after the last.
 */
export function SettingsGroup({ title, children }: SettingsGroupProps) {
  const { colors } = useTheme();
  const rows = Children.toArray(children);
  return (
    <View>
      {title !== undefined ? (
        <Text accessibilityRole="header" style={[styles.title, { color: colors.inkSecondary }]}>
          {title}
        </Text>
      ) : null}
      <Glass style={[styles.card, { borderColor: colors.glassEdge }]}>
        {rows.map((row, index) => (
          <Fragment key={isValidElement(row) && row.key !== null ? row.key : index}>
            {index > 0 ? (
              <View style={[styles.divider, { backgroundColor: colors.divider }]} />
            ) : null}
            {row}
          </Fragment>
        ))}
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    marginTop: 22,
    marginBottom: spacing.space8,
    marginHorizontal: 4,
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 12.5,
    lineHeight: 15,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  card: { borderRadius: radius.radiusCard, borderWidth: 1 },
  divider: { height: StyleSheet.hairlineWidth },
});
