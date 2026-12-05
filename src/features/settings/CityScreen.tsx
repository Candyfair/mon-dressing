import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { Wardrobe } from '../../db/schema';
import { localDate } from '../../domain/time';
import { currentHour, type Sky, skyOf } from '../../domain/weather';
import { Glass } from '../../ui/Glass';
import { Icon, type IconName } from '../../ui/Icon';
import { useTheme } from '../../ui/theme';
import { fontFamilies, radius, spacing } from '../../ui/tokens';
import { OrSeparator, PositionButton, PositionMessage } from '../shared/CityPosition';
import { CitySearch } from '../shared/CitySearch';
import { useCityChoice } from '../shared/useCityChoice';
import { useForecast } from '../weather/useForecast';
import { wardrobeCoordinates } from '../weather/wardrobeCoordinates';
import { SettingsPage } from './SettingsPage';
import { useSettingsData } from './useSettingsData';

const NOTE_ICON = 16;

/**
 * « Ville » (BB1, BC1): the chosen city with the weather right now, then the
 * search and « Utiliser ma position ». A new city shows in the card; the
 * screen stays open (Candice, 05/12/2026).
 */
export function CityScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { settings, wardrobe, setCity } = useSettingsData();
  const { position, locate, chooseSearched } = useCityChoice(setCity);

  return (
    <SettingsPage title={t('settings.city.label')} backLabel={t('settings.backToSettings')}>
      {wardrobe.cityName !== null ? (
        <ChosenCity
          name={wardrobe.cityName}
          wardrobe={wardrobe}
          byPosition={settings.useGeolocation}
        />
      ) : null}

      <Text accessibilityRole="header" style={[styles.groupTitle, { color: colors.inkSecondary }]}>
        {t('settings.city.change')}
      </Text>
      <CitySearch outlined onChoose={chooseSearched} />
      <OrSeparator />
      <PositionButton position={position} onPress={() => void locate()} />
      <PositionMessage position={position} />
      <View style={styles.note}>
        <View style={styles.noteIcon}>
          <Icon name="info" size={NOTE_ICON} color={colors.rowIcon} />
        </View>
        <Text style={[styles.noteText, { color: colors.inkSecondary }]}>
          {t('settings.city.positionNote')}
        </Text>
      </View>
    </SettingsPage>
  );
}

interface ChosenCityProps {
  // The wardrobe's city name, known to be set.
  name: string;
  wardrobe: Wardrobe;
  byPosition: boolean;
}

/** « Ville choisie »: the city, how it was chosen, and its weather now. */
function ChosenCity({ name, wardrobe, byPosition }: ChosenCityProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  // The hour the screen opened: enough for « Météo actuelle ».
  const [now] = useState(() => new Date());
  const { timeZone } = wardrobe;
  const forecast =
    useForecast(wardrobeCoordinates(wardrobe), localDate(now, timeZone)).data ?? null;
  const hour = forecast ? currentHour(forecast, now, timeZone) : null;
  const weather = hour && {
    temperature: Math.round(hour.temperature),
    sky: skyOf(hour.weatherCode),
  };

  return (
    <Glass style={[styles.card, { borderColor: colors.glassEdge }]}>
      <Text style={[styles.label, { color: colors.inkSecondary }]}>
        {t('settings.city.chosen')}
      </Text>
      <Text accessibilityRole="header" style={[styles.city, { color: colors.ink }]}>
        {name}
      </Text>
      <View style={styles.line}>
        <Icon name="place" size={NOTE_ICON} color={colors.rowIcon} />
        <Text style={[styles.source, { color: colors.inkSecondary }]}>
          {t(byPosition ? 'settings.city.byPosition' : 'settings.city.bySearch')}
        </Text>
      </View>
      {/* Offline or still loading: no weather line rather than a guess. */}
      {weather ? (
        <View style={[styles.weather, { borderTopColor: colors.divider }]}>
          <Icon name={SKY_ICONS[weather.sky]} size={18} color={colors.rowIcon} />
          <Text style={[styles.weatherText, { color: colors.ink }]}>
            {t('settings.city.weatherNow')}
            <Text style={styles.bold}>
              {t('settings.city.weatherNowValue', {
                temperature: weather.temperature,
                sky: t(`settings.city.sky.${weather.sky}`),
              })}
            </Text>
          </Text>
        </View>
      ) : null}
    </Glass>
  );
}

const SKY_ICONS: Record<Sky, IconName> = {
  clear: 'sun',
  partlyCloudy: 'cloud',
  overcast: 'cloud',
  fog: 'cloud',
  drizzle: 'rainCloud',
  lightRain: 'rainCloud',
  rain: 'rainCloud',
  heavyRain: 'rainCloud',
  freezingRain: 'rainCloud',
  showers: 'rainCloud',
  thunderstorm: 'rainCloud',
  snow: 'snowflake',
  snowShowers: 'snowflake',
};

// From the BB1 mockup.
const styles = StyleSheet.create({
  card: {
    marginTop: 6,
    paddingTop: 18,
    paddingHorizontal: 20,
    paddingBottom: spacing.space16,
    borderRadius: radius.radiusCard,
    borderWidth: 1,
  },
  label: {
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 12.5,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  city: {
    marginTop: spacing.space6,
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 46,
    lineHeight: 50,
    letterSpacing: -1.38,
  },
  line: {
    marginTop: spacing.space8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space6,
  },
  source: { flexShrink: 1, fontFamily: fontFamilies.text, fontSize: 14 },
  weather: {
    marginTop: spacing.space14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space8,
  },
  weatherText: { flexShrink: 1, fontFamily: fontFamilies.text, fontSize: 15 },
  bold: { fontWeight: '600' },
  groupTitle: {
    marginTop: spacing.space24,
    marginBottom: spacing.space10,
    marginHorizontal: 4,
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 12.5,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  note: {
    marginTop: 12,
    marginHorizontal: 4,
    flexDirection: 'row',
    gap: spacing.space8,
  },
  noteIcon: { marginTop: 2 },
  noteText: { flex: 1, fontFamily: fontFamilies.text, fontSize: 13.5, lineHeight: 19.5 },
});
