import { photosToRotate, shownPhoto, showsCutout } from './photo';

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

describe('photosToRotate', () => {
  const piece = { photoOriginalPath: 'o.jpg', photoCutoutPath: 'c.png' };
  it('turns the original and its cutout once the cutout is done', () => {
    expect(photosToRotate({ ...piece, cutoutStatus: 'done' })).toEqual({
      originalPath: 'o.jpg',
      cutoutPath: 'c.png',
    });
  });

  it('turns the original alone when there is no cutout', () => {
    expect(photosToRotate({ ...piece, photoCutoutPath: null, cutoutStatus: 'failed' })).toEqual({
      originalPath: 'o.jpg',
      cutoutPath: null,
    });
  });

  it('turns a shared file once', () => {
    expect(photosToRotate({ ...piece, photoCutoutPath: 'o.jpg', cutoutStatus: 'done' })).toEqual({
      originalPath: 'o.jpg',
      cutoutPath: null,
    });
  });

  it('waits while the cutout is running', () => {
    expect(photosToRotate({ ...piece, photoCutoutPath: null, cutoutStatus: 'pending' })).toBeNull();
  });
});
