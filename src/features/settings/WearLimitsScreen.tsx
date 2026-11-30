import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text } from 'react-native';

import { db } from '../../db/client';
import { getWearLimits, resetWearLimits, setWearLimit } from '../../db/repositories/wearLimits';
import { SUBTYPES, type SubtypeKey } from '../../domain/catalogue/subtypes';
import { SettingsGroup } from '../../ui/SettingsGroup';
import { SettingsRow } from '../../ui/SettingsRow';
import { Stepper } from '../../ui/Stepper';
import { useTheme } from '../../ui/theme';
import { fontFamilies, size, spacing } from '../../ui/tokens';
import { introStyle } from './introStyle';
import { SettingsPage } from './SettingsPage';

const MAX_WEARS = 60;
// Every type that goes to the laundry, in the catalogue's order (shoes have none).
const LIMITED = SUBTYPES.flatMap((subtype) => ('defaultMaxWears' in subtype ? [subtype.key] : []));

/** « Ports avant lavage » (AN3): a counter per type and the starting values back. */
export function WearLimitsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [limits, setLimits] = useState(() => getWearLimits(db));
  const change = (subtype: SubtypeKey, maxWears: number) => {
    setWearLimit(db, subtype, maxWears);
    setLimits(getWearLimits(db));
  };
  const reset = () => {
    resetWearLimits(db);
    setLimits(getWearLimits(db));
  };
  return (
    <SettingsPage title={t('settings.wearLimits.label')} backLabel={t('settings.backToSettings')}>
      <Text style={[styles.intro, { color: colors.inkSecondary }]}>
        {t('settings.wearLimits.intro')}
      </Text>
      <SettingsGroup>
        {LIMITED.map((subtype) => {
          const label = t(`subtypes.${subtype}`);
          const value = limits[subtype];
          return value === undefined ? null : (
            <SettingsRow
              key={subtype}
              label={label}
              control={{
                kind: 'custom',
                node: (
                  <Stepper
                    accessibilityLabel={label}
                    value={value}
                    min={1}
                    max={MAX_WEARS}
                    onChange={(next) => change(subtype, next)}
                  />
                ),
              }}
            />
          );
        })}
      </SettingsGroup>
      <Text style={[styles.note, { color: colors.inkSecondary }]}>
        {t('settings.wearLimits.source')}
      </Text>
      <Pressable accessibilityRole="button" onPress={reset} style={styles.reset}>
        <Text style={[styles.resetText, { color: colors.inkAccent }]}>
          {t('settings.wearLimits.reset')}
        </Text>
      </Pressable>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  intro: introStyle,
  note: {
    marginTop: spacing.space14,
    marginHorizontal: 4,
    fontFamily: fontFamilies.text,
    fontSize: 12.5,
    lineHeight: 17,
  },
  reset: {
    minHeight: size.sizeTap,
    justifyContent: 'center',
    alignSelf: 'flex-start',
    marginHorizontal: 4,
    marginTop: spacing.space8,
  },
  resetText: {
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 14,
    textDecorationLine: 'underline',
  },
});
