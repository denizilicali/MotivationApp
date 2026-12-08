import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CapsuleServiceError,
  clearCapsuleDraft,
  computeEffectiveStatus,
  createLockedCapsule,
  deleteCapsule,
  listUserCapsules,
  loadCapsuleDraft,
  openCapsule,
  saveCapsuleDraft,
} from '@/services/capsuleService';
import * as supabaseModule from '@/lib/supabase';

describe('capsuleService (CAP-05..CAP-12)', () => {
  const mockRpc = jest.fn();
  const mockDeleteEq = jest.fn();
  const mockFrom = jest.fn(() => ({
    delete: () => ({ eq: mockDeleteEq }),
  }));

  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.clearAllMocks();
    jest.spyOn(supabaseModule, 'getSupabaseClient').mockReturnValue({
      rpc: mockRpc,
      from: mockFrom,
    } as unknown as ReturnType<typeof supabaseModule.getSupabaseClient>);
  });

  it('CAP-12: computes status using server_now rather than device clock', () => {
    // Even if device clock were tampered far into the future, server_now governs status
    const serverNow = '2026-12-03T12:00:00.000Z';

    expect(
      computeEffectiveStatus(
        { unlockAt: '2026-12-03T12:05:00.000Z', openedAt: null },
        serverNow
      )
    ).toBe('locked');

    expect(
      computeEffectiveStatus(
        { unlockAt: '2026-12-03T12:00:00.000Z', openedAt: null },
        serverNow
      )
    ).toBe('ready');

    expect(
      computeEffectiveStatus(
        {
          unlockAt: '2026-12-01T12:00:00.000Z',
          openedAt: '2026-12-02T10:00:00.000Z',
        },
        serverNow
      )
    ).toBe('opened');
  });

  it('CAP-06 & LIB-03: listUserCapsules sorts by unlockAt and never includes locked content', async () => {
    mockRpc.mockResolvedValueOnce({
      data: [
        {
          id: 'cap-2',
          title: 'Later',
          created_at: '2026-12-01T00:00:00Z',
          unlock_at: '2027-06-01T00:00:00Z',
          opened_at: null,
          status: 'locked',
          server_now: '2026-12-03T12:00:00Z',
        },
        {
          id: 'cap-1',
          title: 'Ready now',
          created_at: '2026-11-01T00:00:00Z',
          unlock_at: '2026-12-03T11:00:00Z',
          opened_at: null,
          status: 'ready',
          server_now: '2026-12-03T12:00:00Z',
        },
      ],
      error: null,
    });

    const result = await listUserCapsules();
    expect(result.capsules.map((c) => c.id)).toEqual(['cap-1', 'cap-2']);
    expect(result.capsules[0]?.status).toBe('ready');
    expect(result.capsules[1]?.status).toBe('locked');
    expect((result.capsules[1] as unknown as Record<string, unknown>).content).toBeUndefined();
  });

  it('CAP-05: openCapsule rejects locked capsules with LOCKED error code', async () => {
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: '42501', message: 'This capsule is still locked until 2027-01-01' },
    });

    await expect(openCapsule('cap-locked')).rejects.toMatchObject({
      code: 'LOCKED',
    });
  });

  it('CAP-07 & CAP-08: openCapsule returns content once unlocked and remains readable', async () => {
    mockRpc.mockResolvedValueOnce({
      data: [
        {
          id: 'cap-ready',
          title: 'Dear future me',
          content: 'You made it through the winter.',
          created_at: '2026-01-01T00:00:00Z',
          unlock_at: '2026-12-01T00:00:00Z',
          opened_at: '2026-12-03T12:00:00Z',
          status: 'opened',
          server_now: '2026-12-03T12:00:00Z',
        },
      ],
      error: null,
    });

    const opened = await openCapsule('cap-ready');
    expect(opened.status).toBe('opened');
    expect(opened.content).toBe('You made it through the winter.');
  });

  it('CAP-03: createLockedCapsule rejects past dates before hitting backend', async () => {
    await expect(
      createLockedCapsule({
        title: 'Invalid',
        content: 'Past date',
        unlockAt: new Date(Date.now() - 60_000),
      })
    ).rejects.toBeInstanceOf(CapsuleServiceError);

    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('CAP-09: deleteCapsule removes capsule by ID', async () => {
    mockDeleteEq.mockResolvedValueOnce({ error: null });
    await deleteCapsule('cap-123');
    expect(mockFrom).toHaveBeenCalledWith('capsules');
    expect(mockDeleteEq).toHaveBeenCalledWith('id', 'cap-123');
  });

  it('persists and clears local capsule drafts cleanly', async () => {
    await saveCapsuleDraft({
      title: 'Draft title',
      content: 'Draft body',
      unlockAt: '2027-01-01T08:00:00.000Z',
    });

    const loaded = await loadCapsuleDraft();
    expect(loaded?.title).toBe('Draft title');
    expect(loaded?.content).toBe('Draft body');

    await clearCapsuleDraft();
    expect(await loadCapsuleDraft()).toBeNull();
  });
});
