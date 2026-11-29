import { fireEvent, render, screen } from '@testing-library/react-native';

import { Popup } from './Popup';

jest.mock('react-native-reanimated', () => jest.requireActual('../test/animationMocks').reanimated);

const props = {
  title: 'Supprimer ce T-shirt ?',
  text: 'Il disparaîtra du Dressing et ne sera plus proposé dans vos tenues.',
  cancelLabel: 'Garder',
  confirmLabel: 'Supprimer',
};

describe('Popup', () => {
  it('asks, says the consequence and offers both ways out', async () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();
    await render(<Popup {...props} onCancel={onCancel} onConfirm={onConfirm} />);
    expect(screen.getByRole('header', { name: 'Supprimer ce T-shirt ?' })).toBeOnTheScreen();
    expect(screen.getByText(props.text)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Garder' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Supprimer' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
