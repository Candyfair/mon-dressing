import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { TimeSetting } from '../../db/repositories/settings';
import { ROTATION_PACES } from '../../domain/types';
import { SegmentedControl } from '../../ui/SegmentedControl';
import { SettingsGroup } from '../../ui/SettingsGroup';
import { SettingsRow } from '../../ui/SettingsRow';
import { spacing } from '../../ui/tokens';
import { COMMUTE_ICONS } from '../shared/commuteIcons';
import { flushSettingsChanges } from '../shared/settingsRevision';
import { formatClockTime } from './clockTime';
import { DryingSheet } from './DryingSheet';
import { NotificationsGroup } from './NotificationsGroup';
import { SettingsPage } from './SettingsPage';
import { TimeSheet } from './TimeSheet';
import { useSettingsData } from './useSettingsData';
import { weekSummary } from './weekSummary';

const TIME_ROWS = [
  { key: 'outfitReadyTime', icon: 'sun' },
  { key: 'officeDepartureTime', icon: 'leave' },
  { key: 'officeReturnTime', icon: 'comeBack' },
  { key: 'eveningSortTime', icon: 'moon' },
] as const satisfies readonly { key: TimeSetting; icon: string }[];

type OpenSheet = { kind: 'time'; setting: TimeSetting } | { kind: 'drying' } | null;

/**
 * Réglages (design spec 10, AN1–AN2). S9 shows what works without the
 * Tier 2 pieces: no demo wardrobe, tip jar, about texts or language yet.
 */
export function SettingsScreen() {
  const { t } = useTranslation();
  const { settings, program, wardrobe, update, setTime } = useSettingsData();
  const [sheet, setSheet] = useState<OpenSheet>(null);
  // « Lyon · position » when the city was found from the position.
  const cityLabel =
    wardrobe.cityName !== null && settings.useGeolocation
      ? t('settings.city.fromPosition', { name: wardrobe.cityName })
      : (wardrobe.cityName ?? undefined);
  // Leaving the Settings (their first screen closes): Today follows the changes.
  useEffect(() => flushSettingsChanges, []);

  const week = weekSummary(program)
    .map(({ activity, days }) => t(`settings.week.short.${activity}`, { days }))
    .join(' · ');
  const commute = settings.commuteModes.map((mode) => t(`usages.commute.${mode}`)).join(', ');
  const firstMode = settings.commuteModes[0];

  return (
    <SettingsPage
      title={t('settings.title')}
      backLabel={t('settings.back')}
      overlay={
        sheet?.kind === 'time' ? (
          <TimeSheet
            label={t(`settings.times.${sheet.setting}`)}
            value={settings[sheet.setting]}
            onChange={(time) => setTime(sheet.setting, time)}
            onClose={() => setSheet(null)}
          />
        ) : sheet?.kind === 'drying' ? (
          <DryingSheet
            hours={settings.dryingDelayHours}
            onChange={(hours) => update({ dryingDelayHours: hours })}
            onClose={() => setSheet(null)}
          />
        ) : null
      }
    >
      <View style={styles.groups}>
        <SettingsGroup title={t('settings.groups.week')}>
          <SettingsRow
            icon="calendar"
            label={t('settings.week.label')}
            control={{
              kind: 'link',
              value: week || undefined,
              onPress: () => router.push('/settings/week'),
            }}
          />
          <SettingsRow
            icon={firstMode !== undefined ? COMMUTE_ICONS[firstMode] : 'walking'}
            label={t('settings.commute.label')}
            control={{
              kind: 'link',
              value: commute || undefined,
              onPress: () => router.push('/settings/commute'),
            }}
          />
          <SettingsRow
            icon="bike"
            label={t('settings.bikeFilter.label')}
            hint={t('settings.bikeFilter.hint')}
            control={{
              kind: 'switch',
              on: settings.wardrobeBikeFilter,
              onChange: (on) => update({ wardrobeBikeFilter: on }),
            }}
          />
          <SettingsRow
            icon="lunch"
            label={t('settings.lunch.label')}
            hint={t('settings.lunch.hint')}
            control={{
              kind: 'switch',
              on: settings.lunchOutingEnabled,
              onChange: (on) => update({ lunchOutingEnabled: on }),
            }}
          />
          <SettingsRow
            icon="place"
            label={t('settings.city.label')}
            control={{
              kind: 'link',
              value: cityLabel,
              onPress: () => router.push('/settings/city'),
            }}
          />
        </SettingsGroup>

        <SettingsGroup title={t('settings.groups.times')}>
          {TIME_ROWS.map(({ key, icon }) => (
            <SettingsRow
              key={key}
              icon={icon}
              label={t(`settings.times.${key}`)}
              control={{
                kind: 'link',
                value: formatClockTime(settings[key], t),
                onPress: () => setSheet({ kind: 'time', setting: key }),
              }}
            />
          ))}
        </SettingsGroup>

        <SettingsGroup title={t('settings.groups.outfits')}>
          <SettingsRow
            icon="outfit"
            label={t('settings.rotation.label')}
            hint={t('settings.rotation.hint')}
            control={{
              kind: 'custom',
              node: (
                <SegmentedControl
                  accessibilityLabel={t('settings.rotation.label')}
                  segments={ROTATION_PACES.map((pace) => ({
                    key: pace,
                    label: t(`settings.rotation.${pace}`),
                  }))}
                  selected={settings.rotationPace}
                  onSelect={(pace) => update({ rotationPace: pace })}
                />
              ),
            }}
          />
        </SettingsGroup>

        <SettingsGroup title={t('settings.groups.laundry')}>
          <SettingsRow
            icon="dryingRack"
            label={t('settings.dryingRack.label')}
            hint={t('settings.dryingRack.hint')}
            control={{
              kind: 'switch',
              on: settings.dryingRackCountsAsStorage,
              onChange: (on) => update({ dryingRackCountsAsStorage: on }),
            }}
          />
          <SettingsRow
            icon="toDry"
            label={t('settings.drying.label')}
            control={{
              kind: 'link',
              value: t('settings.drying.value', { hours: settings.dryingDelayHours }),
              onPress: () => setSheet({ kind: 'drying' }),
            }}
          />
          <SettingsRow
            icon="airing"
            label={t('settings.airing.label')}
            hint={t('settings.airing.hint')}
            control={{
              kind: 'switch',
              // Not asked yet (first evening sort) reads as off.
              on: settings.airingEnabled === true,
              onChange: (on) => update({ airingEnabled: on }),
            }}
          />
          <SettingsRow
            icon="worn"
            label={t('settings.wearLimits.label')}
            control={{
              kind: 'link',
              value: t('settings.wearLimits.value'),
              // The limit only changes the evening sort's advice between
              // airing and the laundry (Candice, 30/11).
              disabled: settings.airingEnabled !== true,
              onPress: () => router.push('/settings/wear-limits'),
            }}
          />
        </SettingsGroup>

        <NotificationsGroup settings={settings} update={update} />

        <SettingsGroup title={t('settings.groups.about')}>
          <SettingsRow
            icon="info"
            label={t('settings.version')}
            control={{ kind: 'value', value: Constants.expoConfig?.version ?? '' }}
          />
        </SettingsGroup>
      </View>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  groups: { gap: spacing.space2 },
});
