import { useEffect, useRef, useState } from 'react';

import type { LocationSource } from '../../db/repositories/wardrobes';
import type { City } from '../weather/geocoding';
import { locateCity } from '../weather/position';

export type PositionState = 'idle' | 'locating' | 'refused' | 'notFound';

/**
 * « Utiliser ma position » and the search, whatever their order on screen
 * (AL2, BB1): the permission is asked when the button is touched, and a
 * late position never overrides a city searched meanwhile.
 */
export function useCityChoice(onChoose: (city: City, source: LocationSource) => void) {
  const [position, setPosition] = useState<PositionState>('idle');
  // The attempt whose answer still counts: none once a city was searched
  // or the screen left, and the late answer must not move the user on.
  const attempt = useRef<symbol | null>(null);
  useEffect(
    () => () => {
      attempt.current = null;
    },
    [],
  );

  const locate = async () => {
    const current = Symbol('attempt');
    attempt.current = current;
    setPosition('locating');
    const result = await locateCity();
    if (attempt.current !== current) return;
    attempt.current = null;
    if (result.status === 'found') {
      setPosition('idle');
      onChoose(result.city, 'position');
    } else {
      setPosition(result.status);
    }
  };

  const chooseSearched = (city: City) => {
    attempt.current = null;
    setPosition('idle');
    onChoose(city, 'search');
  };

  return { position, locate, chooseSearched };
}
