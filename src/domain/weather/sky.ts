/**
 * The sky of one forecast hour, from its WMO weather code (Open-Meteo), for
 * « Météo actuelle » on the City settings (BB1).
 */
export type Sky =
  | 'clear'
  | 'partlyCloudy'
  | 'overcast'
  | 'fog'
  | 'drizzle'
  | 'lightRain'
  | 'rain'
  | 'heavyRain'
  | 'freezingRain'
  | 'snow'
  | 'showers'
  | 'snowShowers'
  | 'thunderstorm';

// WMO 4677 codes as Open-Meteo documents them: the only reading of the codes
// (isSnow and isClear build on it).
export function skyOf(weatherCode: number): Sky {
  if (weatherCode <= 1) return 'clear';
  if (weatherCode === 2) return 'partlyCloudy';
  if (weatherCode === 3) return 'overcast';
  if (weatherCode === 45 || weatherCode === 48) return 'fog';
  if (weatherCode >= 51 && weatherCode <= 55) return 'drizzle';
  if (weatherCode === 56 || weatherCode === 57 || weatherCode === 66 || weatherCode === 67) {
    return 'freezingRain';
  }
  if (weatherCode === 61) return 'lightRain';
  if (weatherCode === 63) return 'rain';
  if (weatherCode === 65) return 'heavyRain';
  if (weatherCode >= 71 && weatherCode <= 77) return 'snow';
  if (weatherCode >= 80 && weatherCode <= 82) return 'showers';
  if (weatherCode === 85 || weatherCode === 86) return 'snowShowers';
  if (weatherCode >= 95) return 'thunderstorm';
  // An unknown code: the most neutral sky.
  return 'overcast';
}
