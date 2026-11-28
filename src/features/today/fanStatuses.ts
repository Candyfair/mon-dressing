import type { StatusOption } from '../../domain/statusMenu';
import type { RadialAction } from '../../ui/radialMenuContext';
import type { SideTabName } from '../../ui/tabBadges';

export interface FanStatus {
  labelKey: `garmentActions.${'favorite' | 'air' | 'dirty' | 'putAway' | 'toDry' | 'onRack' | 'toIron'}`;
  icon: RadialAction['icon'];
  status: RadialAction['status'];
  fillWhenActive?: boolean;
  // The evening sort's shorter label (design spec 04).
  shortLabelKey?: 'garmentActions.airShort';
}

/**
 * How Today's fans draw a status (design specs 04 and 05): the day fan
 * offers them all, the evening sort its three destinations. The labels are
 * translated by the hooks.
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
 * The tab a piece leaving the outfit flies to, by day or at the evening sort:
 * an aired piece is worn again like a stored one, the others are laundry
 * (Candice, 21-22/11/2026).
 */
export function tabOfStatus(option: StatusOption): SideTabName {
  switch (option) {
    case 'favorite':
    case 'airing':
    case 'stored':
      return 'wardrobe';
    case 'dirty':
    case 'drying':
    case 'onDryingRack':
    case 'toIron':
      return 'laundry';
    default: {
      const never: never = option;
      return never;
    }
  }
}
