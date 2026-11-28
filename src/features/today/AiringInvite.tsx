import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { Sheet } from '../../ui/Sheet';
import { useTheme } from '../../ui/theme';
import { fontFamilies, radius, spacing } from '../../ui/tokens';

// X3 mockup: the airing disc and its icon.
const DISC = 64;
const DISC_ICON = 30;

interface AiringInviteProps {
  onAnswer: (enabled: boolean) => void;
  /** Closed without an answer: asked again at the next sort. */
  onClose: () => void;
}

/**
 * « Aérer plutôt que laver ? » (design spec 04, X3 and Y3): asked at the
 * start of the first sort where a piece could be aired. In a modal, because
 * the sheet and its scrim cover the tab bar.
 */
export function AiringInvite({ onAnswer, onClose }: AiringInviteProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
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
        <Sheet accessibilityLabel={t('today.sort.airingInvite.title')} onClose={onClose}>
          <View style={styles.content}>
            <View
              style={[styles.disc, { backgroundColor: colors.sortReporteBg }]}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              <Icon name="airing" size={DISC_ICON} color={colors.sortReporte} />
            </View>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
              {t('today.sort.airingInvite.title')}
            </Text>
            <Text style={[styles.body, { color: colors.inkSecondary }]}>
              {t('today.sort.airingInvite.body')}
            </Text>
            <View style={styles.enable}>
              <Button
                label={t('today.sort.airingInvite.enable')}
                onPress={() => onAnswer(true)}
                fullWidth
              />
            </View>
            <View style={styles.later}>
              <Button
                label={t('today.sort.airingInvite.later')}
                variant="link"
                onPress={() => onAnswer(false)}
              />
            </View>
            <Text style={[styles.note, { color: colors.inkSecondary }]}>
              {t('today.sort.airingInvite.note')}
            </Text>
          </View>
        </Sheet>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // The sheet's 20 pt sides, plus 4: the mockup's 24 pt.
  content: { alignItems: 'center', paddingHorizontal: 4 },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: radius.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: 18,
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 26,
    lineHeight: 29,
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  body: {
    marginTop: spacing.space10,
    maxWidth: 300,
    fontFamily: fontFamilies.text,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  enable: { alignSelf: 'stretch', marginTop: 26 },
  later: { marginTop: spacing.space8 },
  note: {
    marginTop: spacing.space6,
    fontFamily: fontFamilies.text,
    fontSize: 12.5,
    textAlign: 'center',
  },
});
