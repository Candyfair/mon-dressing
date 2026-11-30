import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { db } from '../../db/client';
import { clearDayOverride, dayProgram, setDayOverride } from '../../db/repositories/program';
import type { DayOverrideInput } from '../../domain/engine';
import type { LocalDate } from '../../domain/time';
import { ACTIVITIES, COMMUTE_MODES, type DayContext, OCCASIONS } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Sheet } from '../../ui/Sheet';
import { useTheme } from '../../ui/theme';
import { fontFamilies, spacing } from '../../ui/tokens';
import { UsageOption } from '../../ui/UsageOption';
import { bumpSettingsRevision } from '../shared/settingsRevision';

interface DayProgramSheetProps {
  date: LocalDate;
  // The day as Today resolves it: the week, then today's change.
  context: DayContext;
  onClose: () => void;
}

/**
 * The program chip's compact choice (SPEC §5.3): activity, commutes and
 * occasion for today only, the outfit recomputed at each tap. Not in the
 * mockups: built from the burst add's options (design spec 07), to review
 * at the checkpoint.
 */
export function DayProgramSheet({ date, context, onClose }: DayProgramSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [changed, setChanged] = useState(() => dayProgram(db, date).override !== null);

  const change = (patch: Partial<DayOverrideInput>) => {
    setDayOverride(db, date, patch);
    setChanged(true);
    bumpSettingsRevision();
  };
  const backToWeek = () => {
    clearDayOverride(db, date);
    setChanged(false);
    bumpSettingsRevision();
  };

  const sectionTitle = [styles.section, { color: colors.ink }];
  const title = t('today.program.title');
  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.root}>
        <Sheet accessibilityLabel={title} onClose={onClose}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
            {title}
          </Text>

          <Text accessibilityRole="header" style={sectionTitle}>
            {t('usages.groups.activity')}
          </Text>
          <View style={styles.options}>
            {ACTIVITIES.map((activity) => (
              <UsageOption
                key={activity}
                label={t(`usages.activity.${activity}`)}
                selected={context.activity === activity}
                onToggle={() => {
                  if (context.activity !== activity) change({ activity });
                }}
              />
            ))}
          </View>

          <Text accessibilityRole="header" style={sectionTitle}>
            {t('usages.groups.commute')}
          </Text>
          <View style={styles.options}>
            {COMMUTE_MODES.map((mode) => {
              const on = context.commuteModes.includes(mode);
              return (
                <UsageOption
                  key={mode}
                  label={t(`usages.commute.${mode}`)}
                  selected={on}
                  onToggle={() =>
                    change({
                      // Kept in the list's order, whatever the order of the taps.
                      commuteModes: COMMUTE_MODES.filter((each) =>
                        each === mode ? !on : context.commuteModes.includes(each),
                      ),
                    })
                  }
                />
              );
            })}
          </View>

          <Text accessibilityRole="header" style={sectionTitle}>
            {t('usages.groups.occasion')}
          </Text>
          <View style={styles.options}>
            {OCCASIONS.map((occasion) => (
              <UsageOption
                key={occasion}
                label={t(`usages.occasion.${occasion}`)}
                selected={context.occasion === occasion}
                onToggle={() => {
                  if (context.occasion !== occasion) change({ occasion });
                }}
              />
            ))}
          </View>

          {changed ? (
            <View style={styles.reset}>
              <Button label={t('today.program.backToWeek')} variant="link" onPress={backToWeek} />
            </View>
          ) : null}
        </Sheet>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: {
    fontFamily: fontFamilies.display,
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
  },
  section: {
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 13,
    marginTop: spacing.space16,
    marginBottom: 7,
  },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.space6 },
  reset: { alignItems: 'center', marginTop: spacing.space16 },
});
