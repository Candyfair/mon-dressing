import { render, screen } from '@testing-library/react-native';

import '../../i18n';
import { SortEnding } from './SortEnding';

jest.mock(
  'react-native-reanimated',
  () => jest.requireActual('../../test/animationMocks').reanimated,
);
jest.mock('react-native-worklets', () => jest.requireActual('../../test/animationMocks').worklets);

describe('SortEnding', () => {
  it('says tomorrow’s weather and dresses the frog for it', async () => {
    await render(
      <SortEnding
        tomorrow={{
          min: 11,
          max: 16,
          sky: { kind: 'rain', periods: ['afternoon'] },
          mascot: 'rain',
        }}
        play={false}
      />,
    );
    expect(screen.getByText('Tout est rangé')).toBeOnTheScreen();
    expect(screen.getByText('Demain : 11° → 16°, pluie l’après-midi')).toBeOnTheScreen();
    expect(
      screen.getByRole('image', { name: 'Personnage météo : grenouille en tenue de pluie' }),
    ).toBeOnTheScreen();
  });

  it('names the rain’s times of day', async () => {
    const { rerender } = await render(
      <SortEnding
        tomorrow={{
          min: 2,
          max: 6,
          sky: { kind: 'rain', periods: ['morning', 'evening'] },
          mascot: 'rain',
        }}
        play={false}
      />,
    );
    expect(screen.getByText('Demain : 2° → 6°, pluie le matin et le soir')).toBeOnTheScreen();
    await rerender(
      <SortEnding
        tomorrow={{
          min: 2,
          max: 6,
          sky: { kind: 'rain', periods: ['morning', 'afternoon', 'evening'] },
          mascot: 'rain',
        }}
        play={false}
      />,
    );
    expect(screen.getByText('Demain : 2° → 6°, pluie toute la journée')).toBeOnTheScreen();
  });

  it('shows the welcome frog and no line without a forecast', async () => {
    await render(<SortEnding tomorrow={null} play />);
    expect(screen.queryByText(/Demain/)).toBeNull();
    expect(screen.getByRole('image', { name: 'Personnage météo : grenouille' })).toBeOnTheScreen();
  });
});
