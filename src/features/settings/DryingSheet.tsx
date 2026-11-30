import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Sheet } from '../../ui/Sheet';
import { Stepper } from '../../ui/Stepper';
import { useTheme } from '../../ui/theme';
import { fontFamilies, spacing } from '../../ui/tokens';

// From a quick summer dry to a slow winter one, by 6 hours.
const MIN_HOURS = 6;
const MAX_HOURS = 72;
const STEP_HOURS = 6;

interface DryingSheetProps {
  hours: number;
  onChange: (hours: number) => void;
  onClose: () => void;
}

/**
 * « Temps de séchage » (AN1): how long the laundry dries before it is dry.
 * Its selector is not in the mockups: a counter by 6 h, to review.
 */
export function DryingSheet({ hours, onChange, onClose }: DryingSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const label = t('settings.drying.label');
  return (
    <Sheet accessibilityLabel={label} onClose={onClose}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
        {label}
      </Text>
      <View style={styles.line}>
        <Stepper
          accessibilityLabel={label}
          value={hours}
          min={MIN_HOURS}
          max={MAX_HOURS}
          step={STEP_HOURS}
          format={(value) => t('settings.drying.value', { hours: value })}
          onChange={onChange}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 22,
    marginBottom: spacing.space16,
  },
  line: { alignItems: 'center', paddingBottom: spacing.space8 },
});
