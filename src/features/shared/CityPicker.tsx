import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { LocationSource } from '../../db/repositories/wardrobes';
import { Button } from '../../ui/Button';
import { useTheme } from '../../ui/theme';
import { fontFamilies } from '../../ui/tokens';
import type { City } from '../weather/geocoding';
import { locateCity } from '../weather/position';
import { CitySearch } from './CitySearch';

type PositionState = 'idle' | 'locating' | 'refused' | 'notFound';

interface CityPickerProps {
  onChoose: (city: City, source: LocationSource) => void;
}

/**
 * The city of AL2 and the « Ville » settings: « Utiliser ma position », which
 * asks for the permission when touched, or the search.
 */
export function CityPicker({ onChoose }: CityPickerProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [position, setPosition] = useState<PositionState>('idle');
  // The attempt whose answer still counts: none once a city was searched
  // or the screen left, and the late answer must not move the user on.
  const attempt = useRef<symbol | null>(null);
  useEffect(
    () => () => {
      attempt.current = null;
    },
    [],
  );

  const locate = async () => {
    const current = Symbol('attempt');
    attempt.current = current;
    setPosition('locating');
    const result = await locateCity();
    if (attempt.current !== current) return;
    attempt.current = null;
    if (result.status === 'found') {
      setPosition('idle');
      onChoose(result.city, 'position');
    } else {
      setPosition(result.status);
    }
  };

  const chooseSearched = (city: City) => {
    attempt.current = null;
    setPosition('idle');
    onChoose(city, 'search');
  };

  return (
    <View>
      <Button
        icon="place"
        label={t(position === 'locating' ? 'settings.city.locating' : 'settings.city.usePosition')}
        disabled={position === 'locating'}
        fullWidth
        onPress={() => void locate()}
      />
      {position === 'refused' || position === 'notFound' ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.message, { color: colors.inkSecondary }]}
        >
          {t(`settings.city.${position}`)}
        </Text>
      ) : null}
      <Text style={[styles.or, { color: colors.inkSecondary }]}>{t('settings.city.or')}</Text>
      <CitySearch onChoose={chooseSearched} />
    </View>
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
