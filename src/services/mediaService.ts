import * as ImagePicker from 'expo-image-picker';
import * as Crypto from 'expo-crypto';
import { getSupabaseClient } from '@/lib/supabase';
import { logger } from '@/lib/logger';
import { CapsuleMedia, MediaKind, PendingMedia } from '@/types/models';

export const MEDIA_BUCKET = 'capsule-media';
export const MAX_MEDIA_PER_CAPSULE = 6;
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const SIGNED_URL_TTL_SECONDS = 60 * 60;

export type MediaValidationError = 'too_many' | 'too_large' | 'unsupported';

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/x-m4v': 'm4v',
};

const MIME_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
  heif: 'image/heif',
  webp: 'image/webp',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  m4v: 'video/x-m4v',
};

export function resolveMimeType(kind: MediaKind, mimeType: string | null | undefined, uri: string): string {
  if (mimeType && EXTENSION_BY_MIME[mimeType.toLowerCase()]) return mimeType.toLowerCase();
  const ext = (uri.split('?')[0] ?? '').split('.').pop()?.toLowerCase() ?? '';
  return MIME_BY_EXTENSION[ext] ?? (kind === 'image' ? 'image/jpeg' : 'video/mp4');
}

/** Validates the pending list (size caps, count cap, supported types). Returns the first error or null. */
export function validatePendingMedia(items: PendingMedia[]): MediaValidationError | null {
  if (items.length > MAX_MEDIA_PER_CAPSULE) return 'too_many';
  for (const item of items) {
    if (!EXTENSION_BY_MIME[item.mimeType]) return 'unsupported';
    const limit = item.kind === 'image' ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
    if (item.sizeBytes > limit) return 'too_large';
  }
  return null;
}

export function buildStoragePath(userId: string, capsuleId: string, mimeType: string, fileId: string): string {
  return `${userId}/${capsuleId}/${fileId}.${EXTENSION_BY_MIME[mimeType] ?? 'bin'}`;
}

/** Opens the system photo/video picker. Returns [] if the user cancels. */
export async function pickMedia(remainingSlots: number): Promise<PendingMedia[]> {
  if (remainingSlots <= 0) return [];
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images', 'videos'],
    allowsMultipleSelection: true,
    selectionLimit: remainingSlots,
    quality: 0.85,
    videoMaxDuration: 180,
  });
  if (result.canceled) return [];

  return result.assets.map((asset) => {
    const kind: MediaKind = asset.type === 'video' ? 'video' : 'image';
    const mimeType = resolveMimeType(kind, asset.mimeType, asset.uri);
    return {
      uri: asset.uri,
      kind,
      mimeType,
      sizeBytes: asset.fileSize ?? 0,
      fileName: asset.fileName ?? `${kind}-${Date.now()}`,
    };
  });
}

export interface UploadResult {
  uploaded: number;
  failed: number;
}

/** Uploads picked media for a freshly sealed capsule and registers each file server-side. */
export async function uploadCapsuleMedia(
  userId: string,
  capsuleId: string,
  items: PendingMedia[],
  onProgress?: (done: number, total: number) => void
): Promise<UploadResult> {
  const supabase = getSupabaseClient();
  if (!supabase || items.length === 0) return { uploaded: 0, failed: items.length };

  let uploaded = 0;
  let failed = 0;

  for (const item of items) {
    try {
      const response = await fetch(item.uri);
      const body = await response.arrayBuffer();
      const path = buildStoragePath(userId, capsuleId, item.mimeType, Crypto.randomUUID());

      const { error: uploadError } = await supabase.storage
        .from(MEDIA_BUCKET)
        .upload(path, body, { contentType: item.mimeType, upsert: false });
      if (uploadError) throw uploadError;

      const { error: registerError } = await supabase.rpc('add_capsule_media', {
        p_capsule_id: capsuleId,
        p_kind: item.kind,
        p_storage_path: path,
        p_mime_type: item.mimeType,
        p_size_bytes: body.byteLength,
      });
      if (registerError) {
        await supabase.storage.from(MEDIA_BUCKET).remove([path]);
        throw registerError;
      }
      uploaded += 1;
    } catch (err) {
      failed += 1;
      logger.error('capsule media upload failed', {
        reason: err instanceof Error ? err.message : 'unknown',
      });
    }
    onProgress?.(uploaded + failed, items.length);
  }

  return { uploaded, failed };
}

/** Lists an UNLOCKED capsule's attachments with signed URLs. The server refuses while locked. */
export async function listCapsuleMedia(capsuleId: string): Promise<CapsuleMedia[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];

  const { data, error } = await supabase.rpc('list_capsule_media', { p_capsule_id: capsuleId });
  if (error || !data || data.length === 0) {
    if (error) logger.error('list_capsule_media failed', { code: error.code });
    return [];
  }

  const { data: signed, error: signError } = await supabase.storage
    .from(MEDIA_BUCKET)
    .createSignedUrls(
      data.map((row) => row.storage_path),
      SIGNED_URL_TTL_SECONDS
    );
  if (signError || !signed) {
    logger.error('createSignedUrls failed', { reason: signError?.message ?? 'unknown' });
    return [];
  }

  const urlByPath = new Map(signed.map((entry) => [entry.path ?? '', entry.signedUrl]));
  return data.flatMap((row) => {
    const url = urlByPath.get(row.storage_path);
    if (!url) return [];
    return [
      {
        id: row.id,
        kind: row.kind === 'video' ? ('video' as const) : ('image' as const),
        mimeType: row.mime_type,
        sizeBytes: row.size_bytes,
        url,
      },
    ];
  });
}

/** Removes a capsule's files from storage (DB rows cascade when the capsule is deleted). */
export async function removeCapsuleMediaFiles(capsuleId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  try {
    const { data } = await supabase
      .from('capsule_media')
      .select('storage_path')
      .eq('capsule_id', capsuleId);
    const paths = (data ?? []).map((row: { storage_path: string }) => row.storage_path);
    if (paths.length > 0) {
      await supabase.storage.from(MEDIA_BUCKET).remove(paths);
    }
  } catch (err) {
    logger.warn('capsule media cleanup failed', {
      reason: err instanceof Error ? err.message : 'unknown',
    });
  }
}
