import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { db } from '../../db/client';
import { getWearLimits, resetWearLimits, setWearLimit } from '../../db/repositories/wearLimits';
import type { SubtypeKey } from '../../domain/catalogue/subtypes';
import { keepIfSame } from '../shared/sameData';

/** « Ports avant lavage »: the limits, read on focus, saved at each change. */
export function useWearLimits() {
  const [limits, setLimits] = useState(() => getWearLimits(db));
  useFocusEffect(
    useCallback(() => setLimits((current) => keepIfSame(current, getWearLimits(db))), []),
  );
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
