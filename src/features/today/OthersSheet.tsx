import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { parseUsage } from '../../domain/catalogue/usageGroups';
import type { OtherPiece, RowSlot } from '../../domain/engine';
import { Sheet } from '../../ui/Sheet';
import { useTheme } from '../../ui/theme';
import { fontFamilies, size, spacing } from '../../ui/tokens';
import { OutfitPiece } from './OutfitPiece';
import type { TodayPiece } from './useToday';

interface OthersListProps {
  row: RowSlot;
  others: readonly OtherPiece[];
  pieces: ReadonlyMap<string, TodayPiece>;
  onChoose: (garmentId: string) => void;
}

/**
 * The pieces the usages left out of a row (SPEC §9.3), on one line, each
 * with its usages of the group that left it out. Touching one chooses it.
 * Layout and copy validated by Candice, 28/11/2026.
 */
export function OthersList({ row, others, pieces, onChoose }: OthersListProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
        {t(`today.others.title.${row}`)}
      </Text>
      {/* One line, in the engine's order (weather, activity, occasion): the
          usages under each piece say why, no section title (Candice, 28/11/2026). */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.line}
      >
        {others.map(({ id, reason }) => {
          const piece = pieces.get(id);
          if (!piece) return null;
          const usages = piece.usages
            .filter((usage) => parseUsage(usage).group === reason)
            .map((usage) => t(`usages.${usage}`))
            .join(' · ');
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={t('today.others.piece', {
                piece: piece.label,
                reason: t(`today.others.reason.${reason}`),
                usages,
              })}
              onPress={() => onChoose(id)}
              style={styles.cell}
            >
              <OutfitPiece piece={piece} frame={size.garmentShelf} badges={false} />
              <Text numberOfLines={2} style={[styles.usages, { color: colors.inkSecondary }]}>
                {usages}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

interface OthersSheetProps extends OthersListProps {
  onClose: () => void;
}

/** The other pieces of a row of the outfit, in their own sheet. */
export function OthersSheet({ onClose, ...list }: OthersSheetProps) {
  const { t } = useTranslation();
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
        <Sheet accessibilityLabel={t(`today.others.title.${list.row}`)} onClose={onClose}>
          <OthersList {...list} />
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
  line: { gap: spacing.space8, marginTop: spacing.space16 },
  cell: { width: size.garmentShelf, alignItems: 'center' },
  usages: {
    marginTop: spacing.space2,
    fontFamily: fontFamilies.text,
    fontSize: 12,
    textAlign: 'center',
  },
});
