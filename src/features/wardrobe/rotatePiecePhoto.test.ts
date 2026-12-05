import type { StoredPhotos } from '../add/photos/photoStore';
import { rotatePiecePhoto } from './rotatePiecePhoto';

const photos: StoredPhotos = { originalPath: 'o.jpg', cutoutPath: 'c.png' };
const turned: StoredPhotos = { originalPath: 'o-x.jpg', cutoutPath: 'c-x.png' };

function effects(save: () => boolean) {
  const discarded: StoredPhotos[] = [];
  return {
    discarded,
    effects: {
      turn: async () => turned,
      save,
      discard: (deleted: StoredPhotos) => {
        discarded.push(deleted);
      },
    },
  };
}

describe('rotatePiecePhoto', () => {
  it('deletes the old photos once the turned ones are saved', async () => {
    const { discarded, effects: e } = effects(() => true);
    await expect(rotatePiecePhoto(photos, e)).resolves.toBe(true);
    expect(discarded).toEqual([photos]);
  });

  it('deletes the turned photos when the piece changed meanwhile', async () => {
    const { discarded, effects: e } = effects(() => false);
    await expect(rotatePiecePhoto(photos, e)).resolves.toBe(false);
    expect(discarded).toEqual([turned]);
  });

  it('deletes the turned photos when saving fails', async () => {
    const { discarded, effects: e } = effects(() => {
      throw new Error('disk full');
    });
    await expect(rotatePiecePhoto(photos, e)).rejects.toThrow('disk full');
    expect(discarded).toEqual([turned]);
  });

  it('touches nothing when the turn fails', async () => {
    const { discarded, effects: e } = effects(() => true);
    e.turn = async () => {
      throw new Error('render failed');
    };
    await expect(rotatePiecePhoto(photos, e)).rejects.toThrow('render failed');
    expect(discarded).toEqual([]);
  });
});
