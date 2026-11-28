import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Button } from '../../ui/Button';
import { Dots } from '../../ui/Dots';
import { LoopingCarousel } from '../../ui/LoopingCarousel';
import type { RadialAction, RadialRecommendation } from '../../ui/radialMenuContext';
import { RadialMenuProvider } from '../../ui/RadialMenuProvider';
import { RadialMenuTarget } from '../../ui/RadialMenuTarget';
import { Sheet } from '../../ui/Sheet';
import { opacity, size, spacing } from '../../ui/tokens';
import { OutfitPiece } from './OutfitPiece';
import { pieceDescription } from './pieceDescription';
import type { TodayPiece } from './useToday';

// AP3 mockup: neighbours of 150 pt, here with empty space around the current
// piece (Candice, S6).
const NEIGHBOUR = 150;
const STEP = (size.garmentSheet + NEIGHBOUR) / 2 + spacing.space16;

interface LayerSheetProps {
  // Place of the layer in the left column, from 1.
  layerNumber: number;
  garments: readonly string[];
  pieces: ReadonlyMap<string, TodayPiece>;
  index: number;
  onIndexChange: (index: number) => void;
  onRemove: () => void;
  onClose: () => void;
  // The fan of the layer shown (SPEC §9.3), also as accessibility actions.
  menu?: {
    actions: readonly RadialAction[];
    recommendation?: RadialRecommendation;
    accessibilityActions: readonly { name: string; label: string }[];
    onSelect: (actionId: string) => void;
  } | null;
}

/**
 * Choosing a layer (design spec 02, AP3): swiping changes the outfit behind
 * the sheet. In a modal, because the sheet and its scrim cover the tab bar;
 * the modal hosts its own radial menu, which the app's would stay under.
 */
export function LayerSheet({
  layerNumber,
  garments,
  pieces,
  index,
  onIndexChange,
  onRemove,
  onClose,
  menu,
}: LayerSheetProps) {
  const { t } = useTranslation();
  // The fan waits for the swiped layer to settle.
  const [moving, setMoving] = useState(false);
  const count = garments.length;
  const position = index + 1;
  const current = pieces.get(garments[index] ?? '');
  const carousel = (
    <LoopingCarousel
      items={garments}
      index={index}
      onIndexChange={onIndexChange}
      renderItem={(id) => {
        const piece = pieces.get(id);
        return piece ? <OutfitPiece piece={piece} frame={size.garmentSheet} /> : null;
      }}
      step={STEP}
      height={size.garmentSheet}
      neighbourOpacity={opacity.neighbourOpacity}
      neighbourScale={NEIGHBOUR / size.garmentSheet}
      accessibilityLabel={t('today.layerSheet.piece', {
        description: current ? pieceDescription(current, t) : '',
        position,
        count,
      })}
      onMovingChange={setMoving}
      extraActions={menu?.accessibilityActions}
      onExtraAction={menu?.onSelect}
    />
  );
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
        <RadialMenuProvider>
          <Sheet
            accessibilityLabel={t('today.layerSheet.title', {
              layer: t('today.slots.layer', { number: layerNumber }),
            })}
            onClose={onClose}
          >
            {menu ? (
              <RadialMenuTarget
                actions={menu.actions}
                recommendation={menu.recommendation}
                onSelect={menu.onSelect}
                enabled={!moving}
                piece={current ? <OutfitPiece piece={current} frame={size.garmentSheet} /> : null}
                style={styles.carousel}
              >
                {carousel}
              </RadialMenuTarget>
            ) : (
              <View style={styles.carousel}>{carousel}</View>
            )}
            <View style={styles.centred}>
              <Dots
                count={count}
                index={index}
                accessibilityLabel={t('today.layerSheet.position', { position, count })}
              />
            </View>
            <View style={[styles.centred, styles.remove]}>
              <Button label={t('today.layerSheet.remove')} variant="secondary" onPress={onRemove} />
            </View>
          </Sheet>
        </RadialMenuProvider>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  carousel: { marginTop: spacing.space6 },
  centred: { alignItems: 'center', marginTop: spacing.space10 },
  remove: { marginTop: spacing.space16 },
});
