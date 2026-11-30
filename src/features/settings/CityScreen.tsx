import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { useTheme } from '../../ui/theme';
import { CitySearch } from '../onboarding/steps/CitySearch';
import type { City } from '../weather/geocoding';
import { introStyle } from './introStyle';
import { SettingsPage } from './SettingsPage';
import { useSettingsData } from './useSettingsData';

/** « Ville »: the AL2 search; choosing a city goes back to the settings. */
export function CityScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { wardrobe, setCity } = useSettingsData();
  const choose = (city: City) => {
    setCity(city);
    router.back();
  };
  return (
    <SettingsPage title={t('settings.city.label')} backLabel={t('settings.backToSettings')}>
      {wardrobe.cityName !== null ? (
        <Text style={[styles.intro, { color: colors.inkSecondary }]}>
          {t('settings.city.current', { name: wardrobe.cityName })}
        </Text>
      ) : null}
      <CitySearch onChoose={choose} />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({ intro: introStyle });
