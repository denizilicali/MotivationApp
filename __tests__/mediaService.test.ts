import {
  MAX_IMAGE_BYTES,
  MAX_MEDIA_PER_CAPSULE,
  MAX_VIDEO_BYTES,
  buildStoragePath,
  resolveMimeType,
  validatePendingMedia,
} from '@/services/mediaService';
import { PendingMedia } from '@/types/models';

const item = (over: Partial<PendingMedia> = {}): PendingMedia => ({
  uri: 'file:///a.jpg',
  kind: 'image',
  mimeType: 'image/jpeg',
  sizeBytes: 1000,
  fileName: 'a.jpg',
  ...over,
});

describe('mediaService', () => {
  it('accepts valid photos and videos', () => {
    expect(validatePendingMedia([item(), item({ kind: 'video', mimeType: 'video/mp4' })])).toBeNull();
  });

  it('rejects too many, too large and unsupported files', () => {
    expect(
      validatePendingMedia(Array.from({ length: MAX_MEDIA_PER_CAPSULE + 1 }, () => item()))
    ).toBe('too_many');
    expect(validatePendingMedia([item({ sizeBytes: MAX_IMAGE_BYTES + 1 })])).toBe('too_large');
    expect(
      validatePendingMedia([item({ kind: 'video', mimeType: 'video/mp4', sizeBytes: MAX_VIDEO_BYTES + 1 })])
    ).toBe('too_large');
    expect(validatePendingMedia([item({ mimeType: 'application/pdf' })])).toBe('unsupported');
  });

  it('resolves mime types from picker data or file extension', () => {
    expect(resolveMimeType('image', 'image/png', 'file:///x')).toBe('image/png');
    expect(resolveMimeType('video', undefined, 'file:///clip.MOV?x=1')).toBe('video/quicktime');
    expect(resolveMimeType('image', undefined, 'file:///noext')).toBe('image/jpeg');
    expect(resolveMimeType('video', 'weird/type', 'file:///noext')).toBe('video/mp4');
  });

  it('builds storage paths inside {user}/{capsule}/ matching the server-side check', () => {
    expect(buildStoragePath('u1', 'c1', 'video/quicktime', 'f1')).toBe('u1/c1/f1.mov');
  });
});
