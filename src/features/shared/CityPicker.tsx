import { View } from 'react-native';

import type { LocationSource } from '../../db/repositories/wardrobes';
import type { City } from '../weather/geocoding';
import { OrSeparator, PositionButton, PositionMessage } from './CityPosition';
import { CitySearch } from './CitySearch';
import { useCityChoice } from './useCityChoice';

interface CityPickerProps {
  onChoose: (city: City, source: LocationSource) => void;
}

/**
 * The city of AL2: « Utiliser ma position », which asks for the permission
 * when touched, or the search.
 */
export function CityPicker({ onChoose }: CityPickerProps) {
  const { position, locate, chooseSearched } = useCityChoice(onChoose);
  return (
    <View>
      <PositionButton position={position} onPress={() => void locate()} />
      <PositionMessage position={position} />
      <OrSeparator />
      <CitySearch onChoose={chooseSearched} />
    </View>
  );
}
