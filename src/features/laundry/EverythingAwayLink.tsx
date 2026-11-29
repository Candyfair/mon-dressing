import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from '../../ui/theme';
import { fontFamilies, size } from '../../ui/tokens';

// How long the question waits for its second tap before folding back.
const ASK_FOR_MS = 4000;

/**
 * « Tout est lavé et rangé » under the Laundry's title (Candice, 29/11/2026):
 * after a long absence, the whole washing to the wardrobe at once. A first
 * tap asks in place (« Tout ranger ? »), a second one puts away; the
 * question folds back on its own.
 */
export function EverythingAwayLink({ onConfirm }: { onConfirm: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!asking) return;
    AccessibilityInfo.announceForAccessibility(t('laundry.everythingAway.ask'));
    const timer = setTimeout(() => setAsking(false), ASK_FOR_MS);
    return () => clearTimeout(timer);
  }, [asking, t]);

  if (asking) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('laundry.everythingAway.hint')}
        onPress={() => {
          setAsking(false);
          onConfirm();
        }}
        style={({ pressed }) => [
          styles.pill,
          { backgroundColor: colors.select },
          pressed && styles.pressed,
        ]}
      >
        <Text style={[styles.pillText, { color: colors.onSelect }]}>
          {t('laundry.everythingAway.ask')}
        </Text>
      </Pressable>
    );
  }
  return (
    <Pressable accessibilityRole="button" onPress={() => setAsking(true)} style={styles.link}>
      <Text style={[styles.linkText, { color: colors.controlInk }]}>
        {t('laundry.everythingAway.link')}
      </Text>
    </Pressable>
  );
}

const PILL_HEIGHT = 36;

const styles = StyleSheet.create({
  // Same look as « Déjà sec ? », and the shelves' filled actions.
  link: { minHeight: size.sizeTap, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: {
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  pill: {
    alignSelf: 'flex-start',
    minHeight: PILL_HEIGHT,
    marginVertical: (size.sizeTap - PILL_HEIGHT) / 2,
    paddingHorizontal: 14,
    borderRadius: PILL_HEIGHT / 2,
    justifyContent: 'center',
  },
  pillText: { fontFamily: fontFamilies.text, fontWeight: '600', fontSize: 13.5 },
  pressed: { opacity: 0.8 },
});
