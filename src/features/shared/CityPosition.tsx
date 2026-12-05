import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { Button } from '../../ui/Button';
import { useTheme } from '../../ui/theme';
import { fontFamilies } from '../../ui/tokens';
import type { PositionState } from './useCityChoice';

interface PositionButtonProps {
  position: PositionState;
  onPress: () => void;
}

/** « Utiliser ma position », waiting while the position is read (AL2, BB1). */
export function PositionButton({ position, onPress }: PositionButtonProps) {
  const { t } = useTranslation();
  return (
    <Button
      icon="place"
      label={t(position === 'locating' ? 'settings.city.locating' : 'settings.city.usePosition')}
      disabled={position === 'locating'}
      fullWidth
      onPress={onPress}
    />
  );
}

interface PositionMessageProps {
  position: PositionState;
}

/** Why no position was found, under the button. */
export function PositionMessage({ position }: PositionMessageProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (position !== 'refused' && position !== 'notFound') return null;
  return (
    <Text accessibilityLiveRegion="polite" style={[styles.message, { color: colors.inkSecondary }]}>
      {t(`settings.city.${position}`)}
    </Text>
  );
}

/** « ou », between the search and the position button. */
export function OrSeparator() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return <Text style={[styles.or, { color: colors.inkSecondary }]}>{t('settings.city.or')}</Text>;
}

// From the AL2 and BB1 mockups.
const styles = StyleSheet.create({
  or: {
    marginTop: 18,
    marginBottom: 10,
    textAlign: 'center',
    fontFamily: fontFamilies.text,
    fontSize: 13,
  },
  // As the messages of the search.
  message: {
    marginTop: 14,
    textAlign: 'center',
    fontFamily: fontFamilies.text,
    fontSize: 13.5,
    lineHeight: 18,
  },
});
