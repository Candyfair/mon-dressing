import type { StatusOption } from '../../domain/statusMenu';
import type { SideTabName } from '../../ui/tabBadges';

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
