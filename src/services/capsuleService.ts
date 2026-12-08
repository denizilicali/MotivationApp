import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSupabaseClient } from '@/lib/supabase';
import { logger } from '@/lib/logger';
import { validateCapsuleInput } from '@/lib/validation';
import { CapsuleDraft, CapsuleSummary, OpenedCapsule } from '@/types/models';

const DRAFT_STORAGE_KEY = 'keepsake.capsule_draft.v1';

export interface ListCapsulesResult {
  capsules: CapsuleSummary[];
  serverNow: string;
}

export class CapsuleServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'NOT_CONFIGURED'
      | 'UNAUTHENTICATED'
      | 'VALIDATION'
      | 'LOCKED'
      | 'NOT_FOUND'
      | 'UNKNOWN'
  ) {
    super(message);
    this.name = 'CapsuleServiceError';
  }
}

/**
 * Computes effective capsule status strictly from a server-provided timestamp
 * (never trusting the device clock — CAP-12).
 */
export function computeEffectiveStatus(
  capsule: Pick<CapsuleSummary, 'unlockAt' | 'openedAt'>,
  serverNowIso: string
): CapsuleSummary['status'] {
  if (capsule.openedAt) {
    return 'opened';
  }
  const serverNowMs = new Date(serverNowIso).getTime();
  const unlockMs = new Date(capsule.unlockAt).getTime();
  if (!Number.isNaN(serverNowMs) && !Number.isNaN(unlockMs) && unlockMs <= serverNowMs) {
    return 'ready';
  }
  return 'locked';
}

/**
 * Fetches all capsules owned by the authenticated user via server-validated RPC.
 * Locked capsule content is NEVER returned by this endpoint (CAP-05).
 */
export async function listUserCapsules(): Promise<ListCapsulesResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new CapsuleServiceError('Backend is not configured', 'NOT_CONFIGURED');
  }

  const { data, error } = await supabase.rpc('list_user_capsules');

  if (error) {
    logger.error('list_user_capsules failed', { code: error.code });
    if (error.code === '42501') {
      throw new CapsuleServiceError('Please sign in to view your capsules.', 'UNAUTHENTICATED');
    }
    throw new CapsuleServiceError('Could not load capsules.', 'UNKNOWN');
  }

  const rows = data ?? [];
  const serverNow = rows[0]?.server_now ?? new Date().toISOString();

  const capsules: CapsuleSummary[] = rows
    .map((row) => ({
      id: row.id,
      title: row.title,
      createdAt: row.created_at,
      unlockAt: row.unlock_at,
      openedAt: row.opened_at,
      status: computeEffectiveStatus(
        { unlockAt: row.unlock_at, openedAt: row.opened_at },
        row.server_now
      ),
    }))
    .sort((a, b) => new Date(a.unlockAt).getTime() - new Date(b.unlockAt).getTime());

  return { capsules, serverNow };
}

/**
 * Validates and locks a new time capsule via PostgreSQL RPC.
 * Server validates unlock_at > now() against UTC server clock (CAP-03, CAP-12).
 */
export async function createLockedCapsule(params: {
  title: string;
  content: string;
  unlockAt: Date;
}): Promise<CapsuleSummary> {
  const validation = validateCapsuleInput({
    title: params.title,
    content: params.content,
    unlockAt: params.unlockAt,
  });

  if (!validation.valid) {
    throw new CapsuleServiceError('Invalid capsule input', 'VALIDATION');
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new CapsuleServiceError('Backend is not configured', 'NOT_CONFIGURED');
  }

  const { data, error } = await supabase.rpc('create_locked_capsule', {
    p_title: params.title.trim(),
    p_content: params.content.trim(),
    p_unlock_at: params.unlockAt.toISOString(),
  });

  if (error) {
    logger.error('create_locked_capsule failed', { code: error.code });
    if (error.code === '42501') {
      throw new CapsuleServiceError('Please sign in to seal your capsule.', 'UNAUTHENTICATED');
    }
    if (error.code === '22023') {
      throw new CapsuleServiceError(error.message, 'VALIDATION');
    }
    throw new CapsuleServiceError('Unable to seal capsule right now.', 'UNKNOWN');
  }

  const row = data?.[0];
  if (!row) {
    throw new CapsuleServiceError('Unexpected empty response when sealing capsule.', 'UNKNOWN');
  }

  await clearCapsuleDraft();

  return {
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    unlockAt: row.unlock_at,
    openedAt: row.opened_at,
    status: 'locked',
  };
}

/**
 * Opens an unlocked capsule or reads an already-opened capsule via server RPC.
 * Refuses prematurely locked capsules on the server (CAP-05, CAP-07, CAP-08, CAP-12).
 */
export async function openCapsule(capsuleId: string): Promise<OpenedCapsule> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new CapsuleServiceError('Backend is not configured', 'NOT_CONFIGURED');
  }

  const { data, error } = await supabase.rpc('open_capsule', {
    p_capsule_id: capsuleId,
  });

  if (error) {
    logger.error('open_capsule failed', { code: error.code, capsuleId });
    if (error.code === 'P0002') {
      throw new CapsuleServiceError('Capsule not found.', 'NOT_FOUND');
    }
    if (error.code === '42501') {
      if (error.message.toLowerCase().includes('still locked')) {
        throw new CapsuleServiceError('This capsule is still locked.', 'LOCKED');
      }
      throw new CapsuleServiceError('Authentication required.', 'UNAUTHENTICATED');
    }
    throw new CapsuleServiceError('Unable to open capsule right now.', 'UNKNOWN');
  }

  const row = data?.[0];
  if (!row) {
    throw new CapsuleServiceError('Capsule not found.', 'NOT_FOUND');
  }

  return {
    id: row.id,
    title: row.title,
    content: row.content,
    createdAt: row.created_at,
    unlockAt: row.unlock_at,
    openedAt: row.opened_at,
    status: 'opened',
  };
}

/**
 * Permanently deletes a user's capsule (cascades to capsule_contents and notification_jobs).
 */
export async function deleteCapsule(capsuleId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new CapsuleServiceError('Backend is not configured', 'NOT_CONFIGURED');
  }

  const { error } = await supabase.from('capsules').delete().eq('id', capsuleId);

  if (error) {
    logger.error('deleteCapsule failed', { code: error.code, capsuleId });
    throw new CapsuleServiceError('Unable to delete capsule right now.', 'UNKNOWN');
  }
}

// ---------------------------------------------------------------------------
// Local Draft Persistence (Capsule State #1: Draft)
// ---------------------------------------------------------------------------

export async function saveCapsuleDraft(draft: Omit<CapsuleDraft, 'updatedAt'>): Promise<void> {
  const payload: CapsuleDraft = {
    ...draft,
    updatedAt: new Date().toISOString(),
  };
  await AsyncStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
}

export async function loadCapsuleDraft(): Promise<CapsuleDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CapsuleDraft>;
    if (typeof parsed.title === 'string' && typeof parsed.content === 'string') {
      return {
        title: parsed.title,
        content: parsed.content,
        unlockAt: typeof parsed.unlockAt === 'string' ? parsed.unlockAt : '',
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearCapsuleDraft(): Promise<void> {
  await AsyncStorage.removeItem(DRAFT_STORAGE_KEY);
}
