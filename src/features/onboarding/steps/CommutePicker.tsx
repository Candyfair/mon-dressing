import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COMMUTE_MODES, type CommuteMode } from '../../../domain/types';
import { Glass } from '../../../ui/Glass';
import { Icon } from '../../../ui/Icon';
import { useTheme } from '../../../ui/theme';
import { fontFamilies, spacing } from '../../../ui/tokens';
import { COMMUTE_ICONS } from '../../shared/commuteIcons';

const TILE_HEIGHT = 96;
const TILE_RADIUS = 20;
const ICON = 28;
const GAP = spacing.space10;

interface CommutePickerProps {
  modes: readonly CommuteMode[];
  onToggle: (mode: CommuteMode) => void;
}

/** « Comment allez-vous au bureau ? » (AL4), also the « Trajet du bureau » settings. */
export function CommutePicker({ modes, onToggle }: CommutePickerProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={styles.grid}>
      {COMMUTE_MODES.map((mode) => {
        const on = modes.includes(mode);
        const label = t(`usages.commute.${mode}`);
        const content = (
          <>
            <Icon
              name={COMMUTE_ICONS[mode]}
              size={ICON}
              strokeWidth={1.7}
              color={on ? colors.onSelect : colors.ink}
            />
            <Text style={[styles.label, { color: on ? colors.onSelect : colors.ink }]}>
              {label}
            </Text>
          </>
        );
        return (
          <Pressable
            key={mode}
            accessibilityRole="checkbox"
            accessibilityLabel={label}
            accessibilityState={{ checked: on }}
            onPress={() => onToggle(mode)}
            style={styles.cell}
          >
            {on ? (
              <View
                style={[
                  styles.tile,
                  styles.on,
                  { backgroundColor: colors.select, borderColor: colors.select },
                ]}
              >
                {content}
              </View>
            ) : (
              <Glass style={[styles.tile, { borderColor: colors.glassEdge }]}>{content}</Glass>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  // Three per row.
  cell: { width: `${(100 - 2 * 3.2) / 3}%` },
  tile: {
    minHeight: TILE_HEIGHT,
    borderRadius: TILE_RADIUS,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.space8,
    paddingHorizontal: spacing.space6,
    paddingVertical: spacing.space10,
  },
  on: { borderWidth: 1.5 },
  label: {
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 13.5,
    lineHeight: 16,
    textAlign: 'center',
  },
});
