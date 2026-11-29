import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { shownPhoto } from '../../db/repositories/garments';
import type { GarmentSheetData } from '../../db/repositories/garmentSheet';
import { getSubtype } from '../../domain/catalogue/subtypes';
import { toggleUsage, USAGE_GROUPS, type UsageGroup } from '../../domain/catalogue/usageGroups';
import { fitsSlot } from '../../domain/lifecycle';
import type { Usage } from '../../domain/types';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';
import { useTheme } from '../../ui/theme';
import { ToggleOption } from '../../ui/ToggleOption';
import { fontFamilies, spacing } from '../../ui/tokens';
import { UsageOption } from '../../ui/UsageOption';
import { TypeGrid } from '../add/TypeGrid';
import { OutfitPiece } from '../today/OutfitPiece';
import { sheetLook } from './pieceLabels';
import { useGarmentSheet } from './useGarmentSheet';
import { awayOf, type ViewSettings } from './wardrobeView';

// AJ1 mockup.
const PIECE = 132;
const SEGMENT_HEIGHT = 36;
const GROUP_HEIGHT = 48;

interface GarmentSheetProps {
  garmentId: string;
  wardrobeId: string;
  settings: ViewSettings;
  /** Something changed: the Wardrobe shows the piece as it now is. */
  onChange: () => void;
  onClose: () => void;
  /** « Supprimer la pièce »: the sheet closes, a popup asks. */
  onDelete: (piece: GarmentSheetData) => void;
}

/**
 * The garment sheet (design spec 08, AJ1 to AJ3): type, wears and
 * availability, photo shown, toggles and usages by group, each change saved
 * at once. Laundry statuses are changed elsewhere (Laundry, evening sort,
 * long press on the Wardrobe).
 */
export function GarmentSheet({
  garmentId,
  wardrobeId,
  settings,
  onChange,
  onClose,
  onDelete,
}: GarmentSheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { sheet, recent, setFlags, setUsages, setType, retryCutout } = useGarmentSheet(
    garmentId,
    wardrobeId,
    onChange,
  );
  const [isChoosingType, setIsChoosingType] = useState(false);
  const [openGroups, setOpenGroups] = useState<ReadonlySet<UsageGroup>>(new Set(['weather']));
  if (!sheet) return null;

  const label = t(`subtypes.${sheet.subtype}`);
  const away = awayOf(sheet, settings);
  const availability = away ? t(`wardrobe.statusNames.${away}`) : t('wardrobe.sheet.available');
  const showsCutout = shownPhoto(sheet) !== sheet.photoOriginalPath;
  const usages: ReadonlySet<Usage> = new Set(sheet.usages);
  const sectionLabel = [styles.sectionLabel, { color: colors.inkSecondary }];

  const toggleGroup = (group: UsageGroup) =>
    setOpenGroups((open) => {
      const next = new Set(open);
      if (!next.delete(group)) next.add(group);
      return next;
    });

  const segment = (text: string, selected: boolean, disabled: boolean, onPress: () => void) => (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.segment,
        selected
          ? { backgroundColor: colors.pastille, borderColor: colors.pastilleEdge }
          : { borderColor: 'transparent' },
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.segmentText, { color: selected ? colors.ink : colors.controlInk }]}>
        {text}
      </Text>
    </Pressable>
  );

  const details = (
    <>
      <View style={styles.head}>
        <OutfitPiece piece={sheetLook(sheet, label)} frame={PIECE} badges={false} />
        <View style={styles.headInfo}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
            {label}
          </Text>
          <Button
            variant="link"
            label={t('add.changeType')}
            onPress={() => setIsChoosingType(true)}
          />
          <View style={styles.worn}>
            <Icon name="worn" size={15} color={colors.inkSecondary} />
            <Text style={[styles.small, { color: colors.inkSecondary }]}>
              {sheet.wearCount > 0
                ? t('wardrobe.sheet.worn', { count: sheet.wearCount, availability })
                : availability}
            </Text>
          </View>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={t('wardrobe.sheet.display')}
            style={[
              styles.segments,
              { borderColor: colors.tileEdge, backgroundColor: colors.controlFill },
            ]}
          >
            {segment(t('wardrobe.sheet.cutout'), showsCutout, sheet.cutoutStatus !== 'done', () =>
              setFlags({ useCutout: true }),
            )}
            {segment(t('wardrobe.sheet.original'), !showsCutout, false, () =>
              setFlags({ useCutout: false }),
            )}
          </View>
          {sheet.cutoutStatus === 'pending' ? (
            <Text style={[styles.small, { color: colors.inkSecondary }]}>
              {t('add.cuttingOut')}
            </Text>
          ) : null}
        </View>
      </View>

      {sheet.cutoutStatus === 'failed' ? (
        <View style={[styles.notice, { backgroundColor: colors.controlFill }]}>
          <Text style={[styles.noticeText, { color: colors.ink }]}>
            {t('wardrobe.sheet.cutoutFailed')}
          </Text>
          <Button variant="link" label={t('wardrobe.sheet.retry')} onPress={retryCutout} />
        </View>
      ) : null}

      <View style={styles.toggles}>
        <ToggleOption
          label={t('add.favorite')}
          icon="favorite"
          checked={sheet.isFavorite}
          onToggle={() => setFlags({ isFavorite: !sheet.isFavorite })}
        />
        <ToggleOption
          label={t('add.statementPiece')}
          icon="statementPiece"
          checked={sheet.statementPiece}
          onToggle={() => setFlags({ statementPiece: !sheet.statementPiece })}
        />
        {/* Shoes are never ironed (SPEC §8.1). */}
        {sheet.slot === 'shoes' ? null : (
          <ToggleOption
            label={t('add.needsIroning')}
            icon="ironing"
            checked={sheet.needsIroning}
            onToggle={() => setFlags({ needsIroning: !sheet.needsIroning })}
          />
        )}
      </View>

      <Text accessibilityRole="header" style={[sectionLabel, styles.usagesTitle]}>
        {t('wardrobe.sheet.usages')}
      </Text>
      {USAGE_GROUPS.map(({ group, usages: groupUsages }) => {
        const chosen = groupUsages.filter((usage) => usages.has(usage));
        const summary =
          chosen.length === 0
            ? t('wardrobe.sheet.allCases')
            : chosen.map((usage) => t(`usages.${usage}`)).join(', ');
        const isOpen = openGroups.has(group);
        return (
          <View key={group} style={[styles.group, { borderTopColor: colors.divider }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              onPress={() => toggleGroup(group)}
              style={styles.groupHead}
            >
              <Text style={[styles.groupTitle, { color: colors.ink }]}>
                {t(`usages.groups.${group}`)}
              </Text>
              <Text numberOfLines={1} style={[styles.summary, { color: colors.inkSecondary }]}>
                {summary}
              </Text>
              <View style={isOpen ? styles.chevronOpen : undefined}>
                <Icon name="chevronDown" size={18} color={colors.ink} />
              </View>
            </Pressable>
            {isOpen ? (
              <View style={styles.usages}>
                {groupUsages.map((usage) => (
                  <UsageOption
                    key={usage}
                    label={t(`usages.${usage}`)}
                    selected={usages.has(usage)}
                    onToggle={() => setUsages(toggleUsage(usages, usage))}
                  />
                ))}
              </View>
            ) : null}
          </View>
        );
      })}

      <Pressable accessibilityRole="button" onPress={() => onDelete(sheet)} style={styles.delete}>
        <Icon name="trash" size={17} color={colors.destructive} />
        <Text style={[styles.deleteText, { color: colors.destructive }]}>
          {t('wardrobe.sheet.delete')}
        </Text>
      </Pressable>
    </>
  );

  const typeChoice = (
    <>
      <Text
        accessibilityRole="header"
        style={[styles.title, styles.typeTitle, { color: colors.ink }]}
      >
        {t('add.typeQuestion')}
      </Text>
      <TypeGrid
        recentSubtypes={recent}
        selected={sheet.subtype}
        onChoose={(subtype) => {
          setType(subtype);
          setIsChoosingType(false);
        }}
        offers={(subtype) => fitsSlot(getSubtype(subtype).slot, sheet)}
        labelStyle={sectionLabel}
      />
    </>
  );

  // A modal, as Today's sheets: above the tab bar, closed by Android's back.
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
        <Sheet
          stretch
          accessibilityLabel={label}
          closeLabel={t('wardrobe.sheet.close')}
          onClose={onClose}
          header={
            <Text style={[styles.autoSaved, { color: colors.inkSecondary }]}>
              {t('wardrobe.sheet.autoSaved')}
            </Text>
          }
        >
          <ScrollView contentContainerStyle={styles.content}>
            {isChoosingType ? typeChoice : details}
          </ScrollView>
        </Sheet>
      </GestureHandlerRootView>
    </Modal>
  );
}

// Sizes and text styles from the AJ1 and AJ3 mockups.
const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingBottom: 30 },
  autoSaved: { fontFamily: fontFamilies.text, fontSize: 12.5 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.space14 },
  headInfo: { flex: 1, alignItems: 'flex-start', gap: spacing.space8 },
  title: {
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 26,
    letterSpacing: -0.52,
  },
  typeTitle: { fontSize: 24, marginBottom: spacing.space6 },
  worn: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  small: { fontFamily: fontFamilies.text, fontSize: 13 },
  segments: {
    height: SEGMENT_HEIGHT,
    padding: 2,
    borderWidth: 1,
    borderRadius: SEGMENT_HEIGHT / 2,
    flexDirection: 'row',
  },
  segment: {
    paddingHorizontal: spacing.space8,
    borderWidth: 1,
    borderRadius: (SEGMENT_HEIGHT - 6) / 2,
    justifyContent: 'center',
  },
  segmentText: { fontFamily: fontFamilies.text, fontSize: 12, fontWeight: '600' },
  disabled: { opacity: 0.45 },
  notice: {
    marginTop: spacing.space14,
    paddingVertical: spacing.space10,
    paddingHorizontal: spacing.space14,
    borderRadius: 14,
    gap: spacing.space6,
    alignItems: 'flex-start',
  },
  noticeText: { fontFamily: fontFamilies.text, fontSize: 13.5, lineHeight: 19 },
  toggles: {
    marginTop: spacing.space16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.space6,
  },
  sectionLabel: {
    marginTop: 12,
    marginBottom: spacing.space8,
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 12.5,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  usagesTitle: { marginTop: 18, marginBottom: 2 },
  group: { borderTopWidth: 1 },
  groupHead: {
    minHeight: GROUP_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space8,
  },
  groupTitle: { fontFamily: fontFamilies.text, fontSize: 14.5, fontWeight: '600' },
  summary: { flex: 1, textAlign: 'right', fontFamily: fontFamilies.text, fontSize: 13.5 },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  usages: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.space6,
    paddingBottom: 12,
  },
  delete: {
    marginTop: 18,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.space6,
  },
  deleteText: { fontFamily: fontFamilies.text, fontSize: 14, fontWeight: '600' },
});
