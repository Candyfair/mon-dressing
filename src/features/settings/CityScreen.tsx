import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import type { LocationSource } from '../../db/repositories/wardrobes';
import { fontFamilies, spacing } from '../../ui/tokens';

import { useTheme } from '../../ui/theme';
import { CityPicker } from '../shared/CityPicker';
import type { City } from '../weather/geocoding';
import { SettingsPage } from './SettingsPage';
import { useSettingsData } from './useSettingsData';

/** « Ville »: the AL2 position and search; choosing a city goes back to the settings. */
export function CityScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { wardrobe, setCity } = useSettingsData();
  const choose = (city: City, source: LocationSource) => {
    setCity(city, source);
    router.back();
  };
  return (
    <SettingsPage title={t('settings.city.label')} backLabel={t('settings.backToSettings')}>
      {wardrobe.cityName !== null ? (
        <Text style={[styles.current, { color: colors.ink }]}>
          {t('settings.city.current', { name: wardrobe.cityName })}
        </Text>
      ) : null}
      <CityPicker onChoose={choose} />
    </SettingsPage>
  );
}

// As the labels of the settings rows (Candice, 30/11), further from the title.
const styles = StyleSheet.create({
  current: {
    marginTop: spacing.space24,
    marginBottom: spacing.space16,
    marginHorizontal: 4,
    fontFamily: fontFamilies.text,
    fontWeight: '500',
    fontSize: 15,
    lineHeight: 19.5,
  },
});
