import type { TFunction } from 'i18next';

import {
  isActive,
  type StatusMenu,
  type StatusOption,
  type StatusPiece,
} from '../../domain/statusMenu';
import type { RadialAction, RadialMenuContent } from '../../ui/radialMenuContext';
import { statusLookOf } from '../../ui/StatusIcon';

export interface FanStatus {
  labelKey: `garmentActions.${'favorite' | 'air' | 'dirty' | 'putAway' | 'toDry' | 'onRack' | 'toIron'}`;
  icon: RadialAction['icon'];
  status: RadialAction['status'];
  fillWhenActive?: boolean;
  // The evening sort's shorter label (design spec 04).
  shortLabelKey?: 'garmentActions.airShort';
}

function labelKeyOf(option: StatusOption): FanStatus['labelKey'] {
  switch (option) {
    case 'favorite':
      return 'garmentActions.favorite';
    case 'airing':
      return 'garmentActions.air';
    case 'dirty':
      return 'garmentActions.dirty';
    case 'stored':
      return 'garmentActions.putAway';
    case 'drying':
      return 'garmentActions.toDry';
    case 'onDryingRack':
      return 'garmentActions.onRack';
    case 'toIron':
      return 'garmentActions.toIron';
    default: {
      const never: never = option;
      return never;
    }
  }
}

/**
 * How a fan draws a status (design specs 04 and 05): the Wardrobe and
 * Today's day fan offer them all, the evening sort its three destinations.
 * A status takes its StatusIcon look; « Ranger » is the wardrobe, without a
 * status of its own.
 */
export function fanStatusOf(option: StatusOption): FanStatus {
  const labelKey = labelKeyOf(option);
  if (option === 'stored') return { labelKey, icon: 'wardrobe', status: undefined };
  const { icon, tint, filled } = statusLookOf(option);
  return {
    labelKey,
    icon,
    status: tint,
    ...(filled ? { fillWhenActive: true } : {}),
    ...(option === 'airing' ? { shortLabelKey: 'garmentActions.airShort' as const } : {}),
  };
}

/**
 * The statuses fan of a piece as the radial menu draws it (SPEC §9.1): no
 * advice, the active status highlighted (« Sélectionné : … »).
 */
export function statusFanMenu(
  piece: StatusPiece,
  menu: StatusMenu,
  t: TFunction,
): RadialMenuContent {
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
