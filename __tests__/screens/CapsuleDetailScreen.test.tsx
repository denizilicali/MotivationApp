import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import CapsuleDetailScreen from '../../app/capsule/[id]';
import * as AuthContextModule from '@/context/AuthContext';
import { PreferencesProvider } from '@/context/PreferencesContext';
import * as capsuleService from '@/services/capsuleService';

const mockReplace = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: mockReplace, back: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'cap-1' }),
}));

describe('CapsuleDetailScreen (CAP-05, CAP-07, CAP-08, CAP-09)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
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
        <CapsuleDetailScreen />
      </PreferencesProvider>
    );

  it('CAP-05: shows locked state without calling openCapsule when capsule is still locked', async () => {
    jest.spyOn(capsuleService, 'listUserCapsules').mockResolvedValue({
      serverNow: '2026-12-03T12:00:00.000Z',
      capsules: [
        {
          id: 'cap-1',
          title: 'Locked Letter',
          createdAt: '2026-12-01T00:00:00.000Z',
          unlockAt: '2027-06-01T00:00:00.000Z',
          openedAt: null,
          status: 'locked',
        },
      ],
    });
    const openSpy = jest.spyOn(capsuleService, 'openCapsule');

    const { getByText } = renderScreen();

    await waitFor(() => {
      expect(getByText('Locked Letter')).toBeTruthy();
      expect(getByText('Still resting in time')).toBeTruthy();
    });

    expect(openSpy).not.toHaveBeenCalled();
  });

  it('CAP-07 & CAP-08: opens a ready capsule when user taps Break Seal & Read', async () => {
    jest.spyOn(capsuleService, 'listUserCapsules').mockResolvedValue({
      serverNow: '2026-12-03T12:00:00.000Z',
      capsules: [
        {
          id: 'cap-1',
          title: 'Ready Letter',
          createdAt: '2026-01-01T00:00:00.000Z',
          unlockAt: '2026-12-01T00:00:00.000Z',
          openedAt: null,
          status: 'ready',
        },
      ],
    });

    const openSpy = jest.spyOn(capsuleService, 'openCapsule').mockResolvedValue({
      id: 'cap-1',
      title: 'Ready Letter',
      content: 'Proud of how far you have come.',
      createdAt: '2026-01-01T00:00:00.000Z',
      unlockAt: '2026-12-01T00:00:00.000Z',
      openedAt: '2026-12-03T12:00:00.000Z',
      status: 'opened',
    });

    const { getByTestId, getByText } = renderScreen();

    await waitFor(() => {
      expect(getByTestId('open-capsule-button')).toBeTruthy();
    });

    fireEvent.press(getByTestId('open-capsule-button'));

    await waitFor(() => {
      expect(openSpy).toHaveBeenCalledWith('cap-1');
      expect(getByTestId('opened-capsule-content')).toBeTruthy();
      expect(getByText('Proud of how far you have come.')).toBeTruthy();
    });
  });

  it('CAP-09: deletes capsule after explicit confirmation', async () => {
    jest.spyOn(capsuleService, 'listUserCapsules').mockResolvedValue({
      serverNow: '2026-12-03T12:00:00.000Z',
      capsules: [
        {
          id: 'cap-1',
          title: 'Deletable Letter',
          createdAt: '2026-01-01T00:00:00.000Z',
          unlockAt: '2027-12-01T00:00:00.000Z',
          openedAt: null,
          status: 'locked',
        },
      ],
    });
    const deleteSpy = jest.spyOn(capsuleService, 'deleteCapsule').mockResolvedValue();

    const { getByTestId, getByText } = renderScreen();

    await waitFor(() => {
      expect(getByTestId('capsule-delete-trigger')).toBeTruthy();
    });

    fireEvent.press(getByTestId('capsule-delete-trigger'));
    expect(getByText('Delete this capsule?')).toBeTruthy();

    fireEvent.press(getByText('Delete Permanently'));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith('cap-1');
      expect(mockReplace).toHaveBeenCalledWith('/(tabs)/capsules');
    });
  });
});
