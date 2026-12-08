import {
  FREE_CAPSULE_LIMIT,
  FREE_FAVORITES_LIMIT,
  canSaveFavorite,
  canCreateCapsule,
  hasPremiumEntitlement,
} from '@/services/purchaseService';

describe('purchaseService', () => {
  it('detects the premium entitlement', () => {
    expect(hasPremiumEntitlement(null)).toBe(false);
    expect(hasPremiumEntitlement({ entitlements: { active: {} } } as never)).toBe(false);
    expect(
      hasPremiumEntitlement({ entitlements: { active: { premium: { isActive: true } } } } as never)
    ).toBe(true);
    expect(
      hasPremiumEntitlement({ entitlements: { active: { other: {} } } } as never)
    ).toBe(false);
  });

  it('limits free users to the free capsule cap and never limits premium', () => {
    expect(canCreateCapsule(false, 0)).toBe(true);
    expect(canCreateCapsule(false, FREE_CAPSULE_LIMIT - 1)).toBe(true);
    expect(canCreateCapsule(false, FREE_CAPSULE_LIMIT)).toBe(false);
    expect(canCreateCapsule(true, 999)).toBe(true);
  });

  it('limits free saved messages but always allows removing and premium', () => {
    expect(canSaveFavorite(false, FREE_FAVORITES_LIMIT - 1, false)).toBe(true);
    expect(canSaveFavorite(false, FREE_FAVORITES_LIMIT, false)).toBe(false);
    expect(canSaveFavorite(false, FREE_FAVORITES_LIMIT, true)).toBe(true);
    expect(canSaveFavorite(true, 500, false)).toBe(true);
  });
});
