import { useState } from 'react';

import { db } from '../../db/client';
import { getWearLimits, resetWearLimits, setWearLimit } from '../../db/repositories/wearLimits';
import type { SubtypeKey } from '../../domain/catalogue/subtypes';

/** « Ports avant lavage »: the limits, saved at each change (only this screen writes them). */
export function useWearLimits() {
  const [limits, setLimits] = useState(() => getWearLimits(db));
  return {
    limits,
    change: (subtype: SubtypeKey, maxWears: number) => {
      setWearLimit(db, subtype, maxWears);
      setLimits(getWearLimits(db));
    },
    reset: () => {
      resetWearLimits(db);
      setLimits(getWearLimits(db));
    },
  };
}
