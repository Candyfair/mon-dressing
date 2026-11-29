import { fireEvent, render, screen } from '@testing-library/react-native';

import { SegmentedControl } from './SegmentedControl';

describe('SegmentedControl', () => {
  it('says which choice is selected and offers only the enabled ones', async () => {
    const onSelect = jest.fn();
    await render(
      <SegmentedControl
        accessibilityLabel="Affichage"
        segments={[
          { key: 'cutout', label: 'Détourée', disabled: true },
          { key: 'original', label: "Photo d'origine" },
        ]}
        selected="original"
        onSelect={onSelect}
      />,
    );
    expect(screen.getByLabelText('Affichage')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: "Photo d'origine" })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Détourée' })).toBeDisabled();

    await fireEvent.press(screen.getByRole('radio', { name: 'Détourée' }));
    expect(onSelect).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('radio', { name: "Photo d'origine" }));
    expect(onSelect).toHaveBeenCalledWith('original');
  });
});
