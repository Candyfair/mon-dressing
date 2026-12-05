import { deleteStoredPhotos, rotateGarmentPhotos } from './photoStore';

// The files on disk, by URI.
const mockFiles = new Set<string>();
let mockFailOn: string | null = null;

jest.mock('expo-file-system', () => {
  class MockFile {
    uri: string;
    constructor(base: string | { uri: string }, relative?: string) {
      const root = typeof base === 'string' ? base : base.uri;
      this.uri = relative ? `${root}/${relative}` : root;
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    get parentDirectory() {
      return { create: () => undefined };
    }
    moveSync(destination: MockFile) {
      if (destination.uri === mockFailOn) throw new Error('move failed');
      mockFiles.delete(this.uri);
      mockFiles.add(destination.uri);
    }
    delete() {
      mockFiles.delete(this.uri);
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
          return {
            saveAsync: async () => {
              const cacheUri = `cache/${uri.split('/').pop()}`;
              mockFiles.add(cacheUri);
              return { uri: cacheUri };
            },
          };
        },
      }),
    }),
  },
}));

const stored = { originalPath: 'photos/g/original.jpg', cutoutPath: 'photos/g/cutout.png' };
const STORED_FILES = ['doc/photos/g/original.jpg', 'doc/photos/g/cutout.png'];

beforeEach(() => {
  mockFiles.clear();
  STORED_FILES.forEach((uri) => mockFiles.add(uri));
  mockFailOn = null;
});

const files = () => [...mockFiles].sort();

describe('rotateGarmentPhotos', () => {
  it('stores the turned original and cutout under new names', async () => {
    await expect(rotateGarmentPhotos(stored, 'abc')).resolves.toEqual({
      originalPath: 'photos/g/original-abc.jpg',
      cutoutPath: 'photos/g/cutout-abc.png',
    });
    expect(files()).toEqual([
      'doc/photos/g/cutout-abc.png',
      'doc/photos/g/cutout.png',
      'doc/photos/g/original-abc.jpg',
      'doc/photos/g/original.jpg',
    ]);
  });

  it('turns the original alone when there is no cutout', async () => {
    const turned = await rotateGarmentPhotos({ ...stored, cutoutPath: null }, 'abc');
    expect(turned.cutoutPath).toBeNull();
    expect(mockFiles.has('doc/photos/g/original-abc.jpg')).toBe(true);
  });

  it.each([
    ['rendering the original', 'doc/photos/g/original.jpg'],
    ['rendering the cutout', 'doc/photos/g/cutout.png'],
    ['moving the cutout', 'doc/photos/g/cutout-abc.png'],
  ])('leaves only the stored photos when %s fails', async (_step, failOn) => {
    mockFailOn = failOn;
    await expect(rotateGarmentPhotos(stored, 'abc')).rejects.toThrow('failed');
    expect(files()).toEqual([...STORED_FILES].sort());
  });
});

describe('deleteStoredPhotos', () => {
  it('deletes the previous original and cutout', () => {
    deleteStoredPhotos(stored);
    expect(files()).toEqual([]);
  });
});
