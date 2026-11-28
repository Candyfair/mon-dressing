import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';

import {
  isActive,
  type StatusMenu,
  type StatusOption,
  statusAction,
  statusMenu,
} from '../../domain/statusMenu';
import type { RadialAction, RadialRecommendation } from '../../ui/radialMenuContext';
import type { SideTabName } from '../../ui/tabBadges';
import type { useToday } from './useToday';

interface FanAction {
  labelKey: `garmentActions.${'favorite' | 'air' | 'dirty' | 'putAway' | 'toDry' | 'onRack' | 'toIron'}`;
  icon: RadialAction['icon'];
  status: RadialAction['status'];
  fillWhenActive?: boolean;
}

// The Wardrobe's statuses (design spec 05); the labels are translated in the hook.
function fanAction(option: StatusOption): FanAction {
  switch (option) {
    case 'favorite':
      return {
        labelKey: 'garmentActions.favorite',
        icon: 'favorite',
        status: 'Favori',
        fillWhenActive: true,
      };
    case 'airing':
      return { labelKey: 'garmentActions.air', icon: 'airing', status: 'Balcon' };
    case 'dirty':
      return { labelKey: 'garmentActions.dirty', icon: 'washingMachine', status: 'Sale' };
    case 'stored':
      return { labelKey: 'garmentActions.putAway', icon: 'wardrobe', status: undefined };
    case 'drying':
      return { labelKey: 'garmentActions.toDry', icon: 'toDry', status: 'Secher' };
    case 'onDryingRack':
      return { labelKey: 'garmentActions.onRack', icon: 'dryingRack', status: 'Etendoir' };
    case 'toIron':
      return { labelKey: 'garmentActions.toIron', icon: 'ironSteam', status: 'Repasser' };
    default: {
      const never: never = option;
      return never;
    }
  }
}

/**
 * The tab a piece leaving the outfit flies to: an aired piece is worn again
 * like a stored one (as at the evening sort), the others are laundry.
 */
export function tabOfStatus(option: StatusOption): SideTabName {
  return option === 'airing' || option === 'stored' || option === 'favorite'
    ? 'wardrobe'
    : 'laundry';
}

/** A status chosen in the day fan: whether the piece left the outfit, and for where. */
export type DayFanResult = { left: false } | { left: true; tab: SideTabName };

/**
 * Today's long press during the day (SPEC §9.3): the Wardrobe statuses on a
 * piece of an outfit not validated, for a piece worn meanwhile. No advice:
 * the active status is highlighted. Only the status changes, no wear.
 */
export function useDayFan(today: ReturnType<typeof useToday>, enabled: boolean) {
  const { t } = useTranslation();
  const { pieces, settings } = today;
  const on = enabled && !today.frozen && !today.reference;

  const menuOf = (id: string): StatusMenu | null => {
    const piece = pieces.get(id);
    return on && piece ? statusMenu(piece, { airingEnabled: settings.airingEnabled }) : null;
  };

  /** The fan's actions and its highlight, as labels; null: no fan. */
  const menuFor = (
    id: string,
  ): { actions: readonly RadialAction[]; recommendation?: RadialRecommendation } | null => {
    const piece = pieces.get(id);
    const menu = menuOf(id);
    if (!piece || menu === null) return null;
    const actions = menu.options.map((option): RadialAction => {
      const { labelKey, icon, status, ...rest } = fanAction(option);
      const label = t(labelKey);
      return {
        id: option,
        label,
        icon,
        status,
        ...rest,
        active: isActive(piece, option),
        ...(option === menu.selected
          ? { accessibilityLabel: t('garmentActions.selectedAction', { action: label }) }
          : {}),
      };
    });
    if (menu.selected === null) return { actions };
    return {
      actions,
      recommendation: {
        actionId: menu.selected,
        label: t('garmentActions.selected', {
          action: t(fanAction(menu.selected).labelKey).toLocaleLowerCase('fr'),
        }),
      },
    };
  };

  /**
   * Writes the status chosen, at once. Null when nothing was written: an
   * option the fan did not offer, or the writing failed (announced).
   */
  const select = (id: string, actionId: string): DayFanResult | null => {
    const piece = pieces.get(id);
    const menu = menuOf(id);
    const option = menu?.options.find((offered) => offered === actionId);
    if (!piece || !menu || option === undefined) return null;
    const action = statusAction(piece, menu, option, 'today');
    if (action === null) return null;
    const result = today.applyStatus(id, action);
    if (result === null) {
      AccessibilityInfo.announceForAccessibility(t('today.dayFan.failed'));
      return null;
    }
    const cleared = isActive(piece, option);
    const status =
      cleared && (option === 'favorite' || option === 'toIron')
        ? t(`today.dayFan.cleared.${option}`)
        : t(`today.dayFan.set.${cleared ? 'stored' : option}`);
    AccessibilityInfo.announceForAccessibility(
      t('today.dayFan.moved', { piece: piece.label, status }),
    );
    return result.left ? { left: true, tab: tabOfStatus(option) } : { left: false };
  };

  return { on, menuFor, select };
}
