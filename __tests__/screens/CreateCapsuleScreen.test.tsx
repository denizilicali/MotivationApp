import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import CreateCapsuleScreen from '../../app/capsule/create';
import * as AuthContextModule from '@/context/AuthContext';
import { PreferencesProvider } from '@/context/PreferencesContext';
import * as PurchasesContextModule from '@/context/PurchasesContext';
import * as capsuleService from '@/services/capsuleService';
import * as mediaService from '@/services/mediaService';

const mockPush = jest.fn();
const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn() }),
}));

const purchasesValue = (isPremium: boolean) => ({
  isPremium,
  isReady: true,
  isAvailable: true,
  packages: [],
  loadOfferings: jest.fn(),
  purchase: jest.fn(),
  restore: jest.fn(),
});

describe('CreateCapsuleScreen (CAP-01..CAP-04)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(PurchasesContextModule, 'usePurchases').mockReturnValue(purchasesValue(false));
    jest.spyOn(capsuleService, 'listUserCapsules').mockResolvedValue({ capsules: [], serverNow: '2026-12-03T12:00:00.000Z' });
    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { id: 'user-1', email: 'test@example.com', provider: 'apple' },
      isLoading: false,
      isAuthenticated: true,
      signInApple: jest.fn(),
      signInGoogle: jest.fn(),
      signOut: jest.fn(),
      deleteAccount: jest.fn(),
    });
  });

  const renderScreen = () =>
    render(
      <PreferencesProvider>
        <CreateCapsuleScreen />
      </PreferencesProvider>
    );

  it('validates required inputs, shows preview, and requires explicit confirmation before locking', async () => {
    const createSpy = jest.spyOn(capsuleService, 'createLockedCapsule').mockResolvedValue({
      id: 'new-cap-1',
      title: 'My 2027 Note',
      createdAt: '2026-12-03T12:00:00.000Z',
      unlockAt: '2027-01-03T12:00:00.000Z',
      openedAt: null,
      status: 'locked',
    });

    const { getByTestId, getByText } = renderScreen();

    // Trying to preview empty form displays validation errors
    fireEvent.press(getByTestId('capsule-preview-button'));
    expect(getByText('Please give your capsule a short title.')).toBeTruthy();

    // Fill title and message
    fireEvent.changeText(getByTestId('capsule-title-input'), 'My 2027 Note');
    fireEvent.changeText(
      getByTestId('capsule-message-input'),
      'Keep trusting the steady work you are doing.'
    );

    // Advance to Preview
    fireEvent.press(getByTestId('capsule-preview-button'));
    expect(getByText('My 2027 Note')).toBeTruthy();
    expect(getByText('Keep trusting the steady work you are doing.')).toBeTruthy();

    // Pressing Lock opens explicit confirmation modal — does NOT lock immediately (CAP-04)
    fireEvent.press(getByTestId('capsule-lock-button'));
    expect(createSpy).not.toHaveBeenCalled();
    await waitFor(() => expect(getByText('Seal this time capsule?')).toBeTruthy());

    // Confirm locking
    fireEvent.press(getByText('Yes, Seal Capsule'));
    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(mockReplace).toHaveBeenCalledWith('/(tabs)/capsules');
    });
  });

  it('sends free users at the capsule limit to the paywall instead of sealing', async () => {
    const sealed = (id: string) => ({
      id,
      title: 't',
      createdAt: '2026-12-01T12:00:00.000Z',
      unlockAt: '2027-06-01T12:00:00.000Z',
      openedAt: null,
      status: 'locked' as const,
    });
    jest.spyOn(capsuleService, 'listUserCapsules').mockResolvedValue({
      capsules: [sealed('a'), sealed('b'), sealed('c')],
      serverNow: '2026-12-03T12:00:00.000Z',
    });
    const createSpy = jest.spyOn(capsuleService, 'createLockedCapsule');

    const { getByTestId } = renderScreen();
    fireEvent.changeText(getByTestId('capsule-title-input'), 'Fourth');
    fireEvent.changeText(getByTestId('capsule-message-input'), 'One more letter.');
    fireEvent.press(getByTestId('capsule-preview-button'));
    fireEvent.press(getByTestId('capsule-lock-button'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/paywall?reason=limit'));
    expect(createSpy).not.toHaveBeenCalled();
  });

  it('sends free users to the paywall when they tap the attachment button', () => {
    const { getByTestId } = renderScreen();
    fireEvent.press(getByTestId('media-add-button'));
    expect(mockPush).toHaveBeenCalledWith('/paywall?reason=media');
  });

  it('lets premium users attach media and uploads it after sealing', async () => {
    jest.spyOn(PurchasesContextModule, 'usePurchases').mockReturnValue(purchasesValue(true));
    jest.spyOn(mediaService, 'pickMedia').mockResolvedValue([
      { uri: 'file:///p.jpg', kind: 'image', mimeType: 'image/jpeg', sizeBytes: 2000, fileName: 'p.jpg' },
    ]);
    const uploadSpy = jest
      .spyOn(mediaService, 'uploadCapsuleMedia')
      .mockResolvedValue({ uploaded: 1, failed: 0 });
    jest.spyOn(capsuleService, 'createLockedCapsule').mockResolvedValue({
      id: 'cap-media-1',
      title: 'T',
      createdAt: '2026-12-03T12:00:00.000Z',
      unlockAt: '2029-12-03T12:00:00.000Z',
      openedAt: null,
      status: 'locked',
    });

    const { getByTestId, getAllByTestId, getByText } = renderScreen();
    fireEvent.changeText(getByTestId('capsule-title-input'), 'With photo');
    fireEvent.changeText(getByTestId('capsule-message-input'), 'Look at this.');
    fireEvent.press(getByTestId('media-add-button'));
    await waitFor(() => expect(getAllByTestId('media-tile')).toHaveLength(1));

    fireEvent.press(getByTestId('capsule-preview-button'));
    expect(getByTestId('preview-media-count')).toBeTruthy();
    fireEvent.press(getByTestId('capsule-lock-button'));
    await waitFor(() => expect(getByText('Yes, Seal Capsule')).toBeTruthy());
    fireEvent.press(getByText('Yes, Seal Capsule'));

    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledWith('user-1', 'cap-media-1', expect.any(Array), expect.any(Function));
      expect(mockReplace).toHaveBeenCalledWith('/(tabs)/capsules');
    });
  });
});
