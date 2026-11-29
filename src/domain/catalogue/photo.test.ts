import { shownPhoto, showsCutout } from './photo';

describe('shownPhoto', () => {
  const photos = { photoOriginalPath: 'o.jpg', photoCutoutPath: 'c.png', useCutout: true };
  it('shows the cutout, unless the original was chosen or there is no cutout', () => {
    expect(shownPhoto(photos)).toBe('c.png');
    expect(shownPhoto({ ...photos, useCutout: false })).toBe('o.jpg');
    expect(shownPhoto({ ...photos, photoCutoutPath: null })).toBe('o.jpg');
  });

  it('says the cutout is shown even when both paths are the same', () => {
    expect(showsCutout({ ...photos, photoCutoutPath: 'o.jpg' })).toBe(true);
    expect(showsCutout({ ...photos, useCutout: false })).toBe(false);
  });
});
