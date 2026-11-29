import type { TFunction } from 'i18next';

import {
  isActive,
  type StatusMenu,
  type StatusOption,
  type StatusPiece,
} from '../../domain/statusMenu';
import type { RadialAction, RadialRecommendation } from '../../ui/radialMenuContext';

export interface FanStatus {
  labelKey: `garmentActions.${'favorite' | 'air' | 'dirty' | 'putAway' | 'toDry' | 'onRack' | 'toIron'}`;
  icon: RadialAction['icon'];
  status: RadialAction['status'];
  fillWhenActive?: boolean;
  // The evening sort's shorter label (design spec 04).
  shortLabelKey?: 'garmentActions.airShort';
}

/**
 * How a fan draws a status (design specs 04 and 05): the Wardrobe and
 * Today's day fan offer them all, the evening sort its three destinations.
 */
export function fanStatusOf(option: StatusOption): FanStatus {
  switch (option) {
    case 'favorite':
      return {
        labelKey: 'garmentActions.favorite',
        icon: 'favorite',
        status: 'Favori',
        fillWhenActive: true,
      };
    case 'airing':
      return {
        labelKey: 'garmentActions.air',
        shortLabelKey: 'garmentActions.airShort',
        icon: 'airing',
        status: 'Balcon',
      };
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
 * The statuses fan of a piece as the radial menu draws it (SPEC §9.1): no
 * advice, the active status highlighted (« Sélectionné : … »).
 */
export function statusFanMenu(
  piece: StatusPiece,
  menu: StatusMenu,
  t: TFunction,
): { actions: readonly RadialAction[]; recommendation?: RadialRecommendation } {
  const actions = menu.options.map((option): RadialAction => {
    const { labelKey, icon, status, fillWhenActive } = fanStatusOf(option);
    const label = t(labelKey);
    return {
      id: option,
      label,
      icon,
      status,
      fillWhenActive,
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
        action: t(fanStatusOf(menu.selected).labelKey).toLocaleLowerCase('fr'),
      }),
    },
  };
}

/** The option of `menu` a radial action id names; undefined if not offered. */
export function offeredOption(menu: StatusMenu, actionId: string): StatusOption | undefined {
  return menu.options.find((offered) => offered === actionId);
}

/** What a screen reader hears once a status is written (« T-shirt rayé : au sale »). */
export function statusAnnouncement(
  label: string,
  option: StatusOption,
  cleared: boolean,
  t: TFunction,
): string {
  const status =
    cleared && (option === 'favorite' || option === 'toIron')
      ? t(`statusFan.cleared.${option}`)
      : t(`statusFan.set.${cleared ? 'stored' : option}`);
  return t('statusFan.moved', { piece: label, status });
}
