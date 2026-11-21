import { fireEvent, render, screen } from '@testing-library/react-native';

import { AccessibilityInfo } from 'react-native';

import '../../i18n';
import { AskButton } from './AskButton';

jest.mock(
  'react-native-reanimated',
  () => jest.requireActual('../../test/animationMocks').reanimated,
);
jest.mock('react-native-worklets', () => jest.requireActual('../../test/animationMocks').worklets);

describe('AskButton', () => {
  it('acts at once without a question', async () => {
    const onPress = jest.fn();
    await render(
      <AskButton
        icon="check"
        variant="solid"
        accessibilityLabel="Terminer le tri"
        ask={null}
        onPress={onPress}
        room={300}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Terminer le tri' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('asks its two parts first, then acts on a second tap', async () => {
    const onPress = jest.fn();
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await render(
      <AskButton
        icon="check"
        variant="solid"
        accessibilityLabel="Terminer le tri"
        ask={{
          first: '2 pièces non triées',
          second: 'Non portées aujourd’hui ?',
          resetKey: 'a,b',
        }}
        onPress={onPress}
        room={300}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Terminer le tri' }));
    expect(onPress).not.toHaveBeenCalled();
    const question = '2 pièces non triées · Non portées aujourd’hui ?';
    expect(announce).toHaveBeenCalledWith(question);
    await fireEvent.press(screen.getByRole('button', { name: question }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('asks a question alone', async () => {
    const onPress = jest.fn();
    await render(
      <AskButton
        icon="wardrobe"
        variant="putOff"
        accessibilityLabel="Ranger le reste : 3 pièces"
        ask={{ first: 'Ranger le reste ?', resetKey: 'a,b,c' }}
        onPress={onPress}
        room={200}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Ranger le reste : 3 pièces' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ranger le reste ?' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('asks one sentence on two lines, and ignores taps once disabled', async () => {
    const onPress = jest.fn();
    const button = (disabled: boolean) => (
      <AskButton
        icon="wardrobe"
        variant="putOff"
        accessibilityLabel="Ranger le reste : 3 pièces"
        ask={{
          first: 'Ranger le reste',
          second: 'et terminer ?',
          sentence: true,
          resetKey: 'a,b,c',
        }}
        onPress={onPress}
        room={400}
        disabled={disabled}
      />
    );
    const { rerender } = await render(button(false));
    await fireEvent.press(screen.getByRole('button', { name: 'Ranger le reste : 3 pièces' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ranger le reste et terminer ?' }));
    expect(onPress).toHaveBeenCalledTimes(1);

    await rerender(button(true));
    await fireEvent.press(screen.getByRole('button'));
    await fireEvent.press(screen.getByRole('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
