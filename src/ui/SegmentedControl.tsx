import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTheme } from './theme';
import { fontFamilies, spacing } from './tokens';

// AJ1 mockup (garment sheet, « Affichage »).
const HEIGHT = 36;

export interface Segment<K extends string> {
  key: K;
  label: string;
  /** Not offered yet, shown faded (a cutout still running, say). */
  disabled?: boolean;
}

interface SegmentedControlProps<K extends string> {
  /** Name of the group, read before its choices. */
  accessibilityLabel: string;
  segments: readonly Segment<K>[];
  // Null: nothing chosen yet (a day of the week before onboarding).
  selected: K | null;
  onSelect: (key: K) => void;
}

/** A choice between a few options side by side, one of them selected. */
export function SegmentedControl<K extends string>({
  accessibilityLabel,
  segments,
  selected,
  onSelect,
}: SegmentedControlProps<K>) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[styles.group, { borderColor: colors.tileEdge, backgroundColor: colors.controlFill }]}
    >
      {segments.map(({ key, label, disabled = false }) => {
        const isSelected = key === selected;
        return (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected, disabled }}
            disabled={disabled}
            onPress={() => onSelect(key)}
            style={[
              styles.segment,
              isSelected
                ? { backgroundColor: colors.pastille, borderColor: colors.pastilleEdge }
                : styles.unselected,
              disabled && styles.disabled,
            ]}
          >
            {/* On the cream pastille in both themes, as the Wardrobe's categories. */}
            <Text
              style={[styles.label, { color: isSelected ? colors.forestDeep : colors.controlInk }]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    height: HEIGHT,
    padding: 2,
    borderWidth: 1,
    borderRadius: HEIGHT / 2,
    flexDirection: 'row',
    alignSelf: 'flex-start',
  },
  segment: {
    paddingHorizontal: spacing.space8,
    borderWidth: 1,
    borderRadius: (HEIGHT - 6) / 2,
    justifyContent: 'center',
  },
  unselected: { borderColor: 'transparent' },
  label: { fontFamily: fontFamilies.text, fontSize: 12, fontWeight: '600' },
  disabled: { opacity: 0.45 },
});
