import { CameraView } from 'expo-camera';
import { Image } from 'expo-image';
import { type RefObject, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Icon, type IconName } from '../../ui/Icon';
import { fontFamilies, radius, spacing } from '../../ui/tokens';
import { cameraColors, cameraShadows } from './cameraColors';
import { GlassButton } from './GlassButton';

// Framing area of BA1: 32 pt from the sides, 311 × 340 pt on a 375 pt wide
// screen, radius 26 pt. The corners are drawn 6 pt outside it, 30 pt long.
const FRAME_SIDE = 32;
const FRAME_RATIO = 340 / 311;
const FRAME_RADIUS = 26;
const CORNER_GAP = 6;
const CORNER_LENGTH = 30;
const CORNER_RADIUS = 14;
// Space from the tips to the corners, and from the frame to the buttons.
const FRAME_MARGIN_TOP = 18;
const FRAME_MARGIN_BOTTOM = 32;
// Space from the bottom corners to the note under the frame.
const NOTE_GAP = spacing.space10;
// Night veil over the picture outside the frame, 86 % in BA1 (no token).
const VEIL_OPACITY = 0.86;
// Fill of the tip icon discs, 18 % in BA1 (no token).
const TIP_DISC_OPACITY = 0.18;

const FOOTER_HEIGHT = 84;
const HEADER_HEIGHT = 44;

const TIPS: readonly { key: 'flat' | 'light' | 'whole'; icon: IconName }[] = [
  { key: 'flat', icon: 'flatSurface' },
  { key: 'light', icon: 'sun' },
  { key: 'whole', icon: 'frameCorners' },
];

interface BurstCameraProps {
  cameraRef: RefObject<CameraView | null>;
  /** False while the type sheet is open: the preview pauses but stays mounted. */
  isActive: boolean;
  isBusy: boolean;
  addedCount: number;
  lastPhotoUri: string | null;
  onClose: () => void;
  onDone: () => void;
  onShutter: () => void;
  onPickFromGallery: () => void;
  onOpenAdded: () => void;
}

interface Frame {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * The frame fills the space between the tips and the buttons, at the BA1
 * proportions when there is room, and is centred in that space.
 */
function frameBetween(width: number, top: number, bottom: number): Frame {
  const frameWidth = width - 2 * FRAME_SIDE;
  const available = Math.max(0, bottom - top);
  const frameHeight = Math.min(frameWidth * FRAME_RATIO, available);
  const frameTop = top + (available - frameHeight) / 2;
  return {
    left: FRAME_SIDE,
    top: frameTop,
    right: width - FRAME_SIDE,
    bottom: frameTop + frameHeight,
  };
}

/** The whole screen minus the rounded frame (even-odd fill). */
function veilPath(width: number, height: number, { left, top, right, bottom }: Frame): string {
  const r = Math.min(FRAME_RADIUS, (bottom - top) / 2);
  return [
    `M0 0H${width}V${height}H0Z`,
    `M${left + r} ${top}H${right - r}A${r} ${r} 0 0 1 ${right} ${top + r}`,
    `V${bottom - r}A${r} ${r} 0 0 1 ${right - r} ${bottom}`,
    `H${left + r}A${r} ${r} 0 0 1 ${left} ${bottom - r}`,
    `V${top + r}A${r} ${r} 0 0 1 ${left + r} ${top}Z`,
  ].join(' ');
}

function cornersPath({ left, top, right, bottom }: Frame): string {
  const x0 = left - CORNER_GAP;
  const y0 = top - CORNER_GAP;
  const x1 = right + CORNER_GAP;
  const y1 = bottom + CORNER_GAP;
  const L = CORNER_LENGTH;
  const R = CORNER_RADIUS;
  return [
    `M${x0} ${y0 + L}V${y0 + R}Q${x0} ${y0} ${x0 + R} ${y0}H${x0 + L}`,
    `M${x1 - L} ${y0}H${x1 - R}Q${x1} ${y0} ${x1} ${y0 + R}V${y0 + L}`,
    `M${x1} ${y1 - L}V${y1 - R}Q${x1} ${y1} ${x1 - R} ${y1}H${x1 - L}`,
    `M${x0 + L} ${y1}H${x0 + R}Q${x0} ${y1} ${x0} ${y1 - R}V${y1 - L}`,
  ].join(' ');
}

/** Full-screen camera of the burst add flow (BA1), always dark. */
export function BurstCamera({
  cameraRef,
  isActive,
  isBusy,
  addedCount,
  lastPhotoUri,
  onClose,
  onDone,
  onShutter,
  onPickFromGallery,
  onOpenAdded,
}: BurstCameraProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const headerTop = insets.top + spacing.space8;
  const introTop = headerTop + HEADER_HEIGHT + spacing.space14;
  const footerBottom = insets.bottom + 20;
  // Bottom of the text block, measured: it grows with the text size.
  const [introBottom, setIntroBottom] = useState<number | null>(null);
  const onIntroLayout = (event: LayoutChangeEvent) => {
    const { y, height: introHeight } = event.nativeEvent.layout;
    setIntroBottom(y + introHeight);
  };
  // Height of the note under the frame, measured too.
  const [noteHeight, setNoteHeight] = useState<number | null>(null);
  const onNoteLayout = (event: LayoutChangeEvent) => {
    setNoteHeight(event.nativeEvent.layout.height);
  };
  const frame =
    introBottom === null || noteHeight === null
      ? null
      : frameBetween(
          width,
          introBottom + FRAME_MARGIN_TOP,
          height -
            footerBottom -
            FOOTER_HEIGHT -
            FRAME_MARGIN_BOTTOM -
            CORNER_GAP -
            NOTE_GAP -
            noteHeight,
        );

  return (
    <View style={styles.screen}>
      <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" active={isActive} />

      {frame ? (
        <Svg
          width={width}
          height={height}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
          accessible={false}
        >
          <Path
            d={veilPath(width, height, frame)}
            fill={cameraColors.ground}
            fillOpacity={VEIL_OPACITY}
            fillRule="evenodd"
          />
          <Path
            d={cornersPath(frame)}
            fill="none"
            stroke={cameraColors.action}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.veil]} pointerEvents="none" />
      )}

      <View style={[styles.header, { top: headerTop }]}>
        <GlassButton
          accessibilityLabel={t('common.close')}
          onPress={onClose}
          onVeil
          icon={<Icon name="close" size={20} color={cameraColors.ink} />}
        />
        <Pressable
          accessibilityRole="button"
          onPress={onDone}
          style={({ pressed }) => [styles.done, pressed && styles.dimmed]}
        >
          <Text style={styles.doneText}>{t('add.done')}</Text>
        </Pressable>
      </View>

      <View style={[styles.intro, { top: introTop }]} onLayout={onIntroLayout}>
        <Text style={styles.title} accessibilityRole="header">
          {t('add.title')}
        </Text>
        <Text style={styles.subtitle}>{t('add.intro')}</Text>
        <View style={styles.tips}>
          {TIPS.map(({ key, icon }) => (
            <View key={key} style={styles.tip}>
              <View style={styles.tipDisc}>
                <View style={[StyleSheet.absoluteFill, styles.tipDiscFill]} />
                <Icon name={icon} size={15} color={cameraColors.rowIcon} strokeWidth={2} />
              </View>
              <Text style={styles.tipText}>{t(`add.tips.${key}`)}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Placed under the frame once both blocks are measured. */}
      <Text
        style={[
          styles.note,
          frame ? { top: frame.bottom + CORNER_GAP + NOTE_GAP } : styles.unplaced,
        ]}
        onLayout={onNoteLayout}
      >
        {t('add.frameNote')}
      </Text>

      <View style={[styles.footer, { bottom: footerBottom }]}>
        {addedCount > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('add.addedCount', { count: addedCount })}
            onPress={onOpenAdded}
            style={styles.stack}
          >
            {lastPhotoUri ? (
              <Image source={{ uri: lastPhotoUri }} style={styles.stackPhoto} contentFit="cover" />
            ) : null}
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{addedCount}</Text>
            </View>
          </Pressable>
        ) : (
          <View style={styles.stackPlaceholder} />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('add.takePhoto')}
          accessibilityState={{ disabled: isBusy }}
          disabled={isBusy}
          onPress={onShutter}
          style={({ pressed }) => [styles.shutter, (pressed || isBusy) && styles.dimmed]}
        >
          <View style={styles.shutterCore} />
        </Pressable>
        <GlassButton
          accessibilityLabel={t('add.pickFromGallery')}
          disabled={isBusy}
          onPress={onPickFromGallery}
          diameter={52}
          onVeil
          icon={<Icon name="gallery" size={22} color={cameraColors.ink} />}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: cameraColors.ground },
  veil: { backgroundColor: cameraColors.ground, opacity: VEIL_OPACITY },
  header: {
    position: 'absolute',
    left: spacing.space16,
    right: spacing.space16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // Plum like the other add buttons, with the cream edge of the dark theme.
  done: {
    minHeight: HEADER_HEIGHT,
    paddingHorizontal: 20,
    borderRadius: radius.radiusFull,
    backgroundColor: cameraColors.addAction,
    boxShadow: cameraShadows.shadowAdd,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneText: {
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 14.5,
    color: cameraColors.cream,
  },
  intro: { position: 'absolute', left: spacing.space24, right: spacing.space24 },
  title: {
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 22,
    lineHeight: 25,
    letterSpacing: -0.44,
    color: cameraColors.ink,
  },
  subtitle: {
    marginTop: spacing.space8,
    fontFamily: fontFamilies.text,
    fontSize: 14.5,
    lineHeight: 20,
    color: cameraColors.inkSecondary,
  },
  tips: { marginTop: 12, gap: spacing.space6 },
  tip: { flexDirection: 'row', alignItems: 'center', gap: spacing.space10 },
  tipDisc: {
    width: 26,
    height: 26,
    borderRadius: radius.radiusFull,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipDiscFill: { backgroundColor: cameraColors.rowIcon, opacity: TIP_DISC_OPACITY },
  tipText: {
    flexShrink: 1,
    fontFamily: fontFamilies.text,
    fontWeight: '500',
    fontSize: 14,
    color: cameraColors.ink,
  },
  note: {
    position: 'absolute',
    left: FRAME_SIDE,
    right: FRAME_SIDE,
    fontFamily: fontFamilies.text,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    color: cameraColors.inkSecondary,
  },
  unplaced: { top: 0, opacity: 0 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: FOOTER_HEIGHT,
    paddingHorizontal: spacing.space40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stack: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: cameraColors.cream,
    boxShadow: cameraShadows.shadowAdd,
  },
  stackPhoto: { flex: 1, borderRadius: 14 },
  stackPlaceholder: { width: 52, height: 52 },
  badge: {
    position: 'absolute',
    right: -6,
    top: -6,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 5,
    borderRadius: radius.radiusFull,
    backgroundColor: cameraColors.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: fontFamilies.text,
    fontWeight: '700',
    fontSize: 12,
    color: cameraColors.onAction,
  },
  shutter: {
    width: 80,
    height: 80,
    borderRadius: radius.radiusFull,
    borderWidth: 4,
    borderColor: cameraColors.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterCore: {
    width: 64,
    height: 64,
    borderRadius: radius.radiusFull,
    backgroundColor: cameraColors.action,
  },
  dimmed: { opacity: 0.6 },
});
