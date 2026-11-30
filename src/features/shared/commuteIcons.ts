import type { CommuteMode } from '../../domain/types';
import type { IconName } from '../../ui/Icon';

// One icon per commute mode (Candice, 2026-11-21).
export const COMMUTE_ICONS: Record<CommuteMode, IconName> = {
  walking: 'walking',
  bike: 'bike',
  scooter: 'scooter',
  publicTransport: 'publicTransport',
  car: 'car',
  motorbike: 'motorbike',
};
