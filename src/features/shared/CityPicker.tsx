import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { LocationSource } from '../../db/repositories/wardrobes';
import { Button } from '../../ui/Button';
import { useTheme } from '../../ui/theme';
import { fontFamilies } from '../../ui/tokens';
import type { City } from '../weather/geocoding';
import { CitySearch } from './CitySearch';
import { type PositionState, useCityChoice } from './useCityChoice';

interface CityPickerProps {
  onChoose: (city: City, source: LocationSource) => void;
}

/**
 * The city of AL2: « Utiliser ma position », which asks for the permission
 * when touched, or the search.
 */
export function CityPicker({ onChoose }: CityPickerProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { position, locate, chooseSearched } = useCityChoice(onChoose);

  return (
    <View>
      <PositionButton position={position} onPress={() => void locate()} />
      <PositionMessage position={position} />
      <Text style={[styles.or, { color: colors.inkSecondary }]}>{t('settings.city.or')}</Text>
      <CitySearch onChoose={chooseSearched} />
    </View>
  );
}

/** « Utiliser ma position », waiting while the position is read. */
export function PositionButton({
  position,
  onPress,
}: {
  position: PositionState;
  onPress: () => void;
}) {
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

/** Why no position was found, under the button. */
export function PositionMessage({ position }: { position: PositionState }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (position !== 'refused' && position !== 'notFound') return null;
  return (
    <Text accessibilityLiveRegion="polite" style={[styles.message, { color: colors.inkSecondary }]}>
      {t(`settings.city.${position}`)}
    </Text>
  );
}

// From the AL2 mockup.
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
