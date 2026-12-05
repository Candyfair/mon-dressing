import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { type City, searchCities } from '../weather/geocoding';
import { Glass } from '../../ui/Glass';
import { Icon } from '../../ui/Icon';
import { useTheme } from '../../ui/theme';
import { fontFamilies, radius, spacing } from '../../ui/tokens';

// Wait for a pause in the typing before asking the geocoding service.
const DEBOUNCE_MS = 300;
const MIN_LENGTH = 2;
const FIELD_HEIGHT = 52;
const ROW_HEIGHT = 52;

interface CitySearchProps {
  onChoose: (city: City) => void;
  /** A stronger edge, so the field stands out (City settings, BB1). */
  outlined?: boolean;
}

/**
 * The city search of AL2 and the « Ville » settings: only the typed name is
 * sent (Open-Meteo Geocoding, SPEC §6.5).
 */
export function CitySearch({ onChoose, outlined = false }: CitySearchProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const cities = useQuery({
    queryKey: ['cities', query, i18n.language],
    queryFn: () => searchCities(query, i18n.language),
    enabled: query.length >= MIN_LENGTH,
    staleTime: Infinity,
  });

  const results = query.length >= MIN_LENGTH ? (cities.data ?? []) : [];
  const message =
    query.length < MIN_LENGTH
      ? null
      : cities.isError
        ? t('settings.city.offline')
        : cities.isSuccess && results.length === 0
          ? t('settings.city.none')
          : null;

  return (
    <View>
      <Glass
        style={[
          styles.field,
          outlined
            ? [styles.outlined, { borderColor: colors.rowIcon }]
            : { borderColor: colors.glassEdge },
        ]}
      >
        <Icon name="search" size={19} color={colors.ink} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('settings.city.placeholder')}
          placeholderTextColor={colors.inkSecondary}
          accessibilityLabel={t('settings.city.placeholder')}
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="search"
          style={[styles.input, { color: colors.ink }]}
        />
      </Glass>
      {message !== null ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.message, { color: colors.inkSecondary }]}
        >
          {message}
        </Text>
      ) : null}
      {results.length > 0 ? (
        <View accessibilityLabel={t('settings.city.list')} style={styles.list}>
          {results.map((city) => (
            <Pressable
              key={`${city.latitude},${city.longitude}`}
              accessibilityRole="button"
              accessibilityLabel={city.region ? `${city.name}, ${city.region}` : city.name}
              onPress={() => {
                // A screen that stays open starts a new search.
                setText('');
                setQuery('');
                onChoose(city);
              }}
              style={[styles.row, { borderColor: colors.divider }]}
            >
              <Icon name="place" size={18} color={colors.ink} />
              <Text style={[styles.name, { color: colors.ink }]} numberOfLines={1}>
                {city.name}
              </Text>
              <Text style={[styles.region, { color: colors.inkSecondary }]} numberOfLines={1}>
                {city.region}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    height: FIELD_HEIGHT,
    borderRadius: radius.radiusFull,
    borderWidth: 1,
    paddingHorizontal: spacing.space16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space10,
  },
  outlined: { borderWidth: 1.5 },
  input: { flex: 1, height: FIELD_HEIGHT, fontFamily: fontFamilies.text, fontSize: 15 },
  message: {
    marginTop: spacing.space14,
    textAlign: 'center',
    fontFamily: fontFamilies.text,
    fontSize: 13.5,
  },
  list: { marginTop: spacing.space8 },
  row: {
    minHeight: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  name: { flexShrink: 1, fontFamily: fontFamilies.text, fontSize: 15 },
  region: {
    flex: 1,
    textAlign: 'right',
    fontFamily: fontFamilies.text,
    fontSize: 13,
  },
});
