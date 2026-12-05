import { deleteStoredPhotos, rotateGarmentPhotos } from './photoStore';

const mockMoves: string[] = [];
const mockDeletes: string[] = [];
let mockFailOn: string | null = null;

jest.mock('expo-file-system', () => {
  class MockFile {
    uri: string;
    constructor(base: string | { uri: string }, relative?: string) {
      const root = typeof base === 'string' ? base : base.uri;
      this.uri = relative ? `${root}/${relative}` : root;
    }
    get exists() {
      return true;
    }
    get parentDirectory() {
      return { create: () => undefined };
    }
    moveSync(destination: MockFile) {
      mockMoves.push(`${this.uri} -> ${destination.uri}`);
    }
    delete() {
      mockDeletes.push(this.uri);
    }
  }
  return { File: MockFile, Directory: MockFile, Paths: { document: { uri: 'doc' } } };
});

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
  ImageManipulator: {
    manipulate: (uri: string) => ({
      rotate: () => ({
        renderAsync: async () => {
          if (uri === mockFailOn) throw new Error('render failed');
          return { saveAsync: async () => ({ uri: `cache/${uri.split('/').pop()}` }) };
        },
      }),
    }),
  },
}));

beforeEach(() => {
  mockMoves.length = 0;
  mockDeletes.length = 0;
  mockFailOn = null;
});

describe('rotateGarmentPhotos', () => {
  it('stores the turned original and cutout under new names', async () => {
    const turned = await rotateGarmentPhotos(
      { originalPath: 'photos/g/original.jpg', cutoutPath: 'photos/g/cutout.png' },
      'abc',
    );
    expect(turned).toEqual({
      originalPath: 'photos/g/original-abc.jpg',
      cutoutPath: 'photos/g/cutout-abc.png',
    });
    expect(mockMoves).toEqual([
      'cache/original.jpg -> doc/photos/g/original-abc.jpg',
      'cache/cutout.png -> doc/photos/g/cutout-abc.png',
    ]);
  });

  it('turns the original alone when there is no cutout', async () => {
    const turned = await rotateGarmentPhotos(
      { originalPath: 'photos/g/original.jpg', cutoutPath: null },
      'abc',
    );
    expect(turned.cutoutPath).toBeNull();
    expect(mockMoves).toEqual(['cache/original.jpg -> doc/photos/g/original-abc.jpg']);
  });

  it('leaves the stored photos untouched when a turn fails', async () => {
    mockFailOn = 'doc/photos/g/cutout.png';
    await expect(
      rotateGarmentPhotos(
        { originalPath: 'photos/g/original.jpg', cutoutPath: 'photos/g/cutout.png' },
        'abc',
      ),
    ).rejects.toThrow('render failed');
    expect(mockMoves).toEqual([]);
    expect(mockDeletes).toEqual(['cache/original.jpg']);
  });
});

describe('deleteStoredPhotos', () => {
  it('deletes the previous original and cutout', () => {
    deleteStoredPhotos({
      originalPath: 'photos/g/original.jpg',
      cutoutPath: 'photos/g/cutout.png',
    });
    expect(mockDeletes).toEqual(['doc/photos/g/original.jpg', 'doc/photos/g/cutout.png']);
  });
});
