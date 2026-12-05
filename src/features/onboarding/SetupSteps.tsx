import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import type { LocationSource } from '../../db/repositories/wardrobes';
import { useTheme } from '../../ui/theme';
import { fontFamilies, spacing } from '../../ui/tokens';
import { CityPicker } from '../shared/CityPicker';
import { CommutePicker } from '../shared/CommutePicker';
import { WeekPicker } from '../shared/WeekPicker';
import { useSettingsData } from '../settings/useSettingsData';
import type { City } from '../weather/geocoding';
import { OnboardingStep } from './OnboardingStep';

/** AL2: the city, for the weather. Finding or choosing one goes on. */
export function CityStep() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { wardrobe, setCity } = useSettingsData();
  const choose = (city: City, source: LocationSource) => {
    setCity(city, source);
    router.push('/onboarding/week');
  };
  return (
    <OnboardingStep
      step="city"
      title={t('onboarding.city.title')}
      intro={t('onboarding.city.intro')}
    >
      {/* Back from the week: the city already chosen. */}
      {wardrobe.cityName !== null ? (
        <Text style={[styles.current, { color: colors.ink }]}>
          {t('settings.city.current', { name: wardrobe.cityName })}
        </Text>
      ) : null}
      <CityPicker onChoose={choose} />
    </OnboardingStep>
  );
}

/** AL3: the weekly program, saved at each choice. */
export function WeekStep() {
  const { t } = useTranslation();
  const { program, setWeekday } = useSettingsData();
  return (
    <OnboardingStep
      step="week"
      title={t('onboarding.week.title')}
      intro={t('onboarding.week.intro')}
      onContinue={() => router.push('/onboarding/commute')}
    >
      <WeekPicker program={program} onChange={setWeekday} />
    </OnboardingStep>
  );
}

/** AL4: how the user goes to the office, several choices allowed. */
export function CommuteStep() {
  const { t } = useTranslation();
  const { settings, toggleCommute } = useSettingsData();
  return (
    <OnboardingStep
      step="commute"
      title={t('onboarding.commute.title')}
      intro={t('onboarding.commute.intro')}
      onContinue={() => router.push('/onboarding/ready')}
    >
      <CommutePicker modes={settings.commuteModes} onToggle={toggleCommute} />
    </OnboardingStep>
  );
}

const styles = StyleSheet.create({
  current: {
    marginBottom: spacing.space16,
    fontFamily: fontFamilies.text,
    fontWeight: '500',
    fontSize: 15,
  },
});
