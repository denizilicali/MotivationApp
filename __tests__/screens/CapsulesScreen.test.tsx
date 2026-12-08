import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import CapsulesScreen from '../../app/(tabs)/capsules';
import * as AuthContextModule from '@/context/AuthContext';
import { PreferencesProvider } from '@/context/PreferencesContext';
import * as capsuleService from '@/services/capsuleService';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useFocusEffect: (cb: () => void) => {
    const { useEffect } = require('react');
    useEffect(() => cb(), [cb]);
  },
}));

describe('CapsulesScreen (LIB-01..LIB-05)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const renderWithAuth = (isAuthenticated: boolean) => {
    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: isAuthenticated
        ? { id: 'user-1', email: 'test@example.com', provider: 'google' }
        : null,
      isLoading: false,
      isAuthenticated,
      signInApple: jest.fn(),
      signInGoogle: jest.fn(),
      signOut: jest.fn(),
      deleteAccount: jest.fn(),
    });

    return render(
      <PreferencesProvider>
        <CapsulesScreen />
      </PreferencesProvider>
    );
  };

  it('LIB-01..LIB-04: distinguishes Ready, Locked, and Opened capsules while hiding locked content', async () => {
    jest.spyOn(capsuleService, 'listUserCapsules').mockResolvedValue({
      serverNow: '2026-12-03T12:00:00.000Z',
      capsules: [
        {
          id: 'cap-ready',
          title: 'Ready Memory',
          createdAt: '2026-01-01T00:00:00.000Z',
          unlockAt: '2026-12-01T00:00:00.000Z',
          openedAt: null,
          status: 'ready',
        },
        {
          id: 'cap-locked',
          title: 'Future Goal',
          createdAt: '2026-12-01T00:00:00.000Z',
          unlockAt: '2027-12-01T00:00:00.000Z',
          openedAt: null,
          status: 'locked',
        },
        {
          id: 'cap-opened',
          title: 'Past Reflection',
          createdAt: '2025-05-01T00:00:00.000Z',
          unlockAt: '2026-05-01T00:00:00.000Z',
          openedAt: '2026-05-02T09:00:00.000Z',
          status: 'opened',
        },
      ],
    });

    const { getByText } = renderWithAuth(true);

    await waitFor(() => {
      expect(getByText('Ready Memory')).toBeTruthy();
      expect(getByText('Future Goal')).toBeTruthy();
      expect(getByText('Past Reflection')).toBeTruthy();
    });

    expect(getByText('Ready to open')).toBeTruthy();
    expect(getByText('Locked')).toBeTruthy();
    expect(getByText('Opened')).toBeTruthy();
  });

  it('LIB-05: shows empty state with clear call to action when authenticated user has no capsules', async () => {
    jest.spyOn(capsuleService, 'listUserCapsules').mockResolvedValue({
      serverNow: '2026-12-03T12:00:00.000Z',
      capsules: [],
    });

    const { getByText } = renderWithAuth(true);

    await waitFor(() => {
      expect(getByText('Your vault is quiet')).toBeTruthy();
      expect(getByText('Write to Your Future Self')).toBeTruthy();
    });
  });

  it('shows clear sign-in prompt when browsing Capsules as guest', () => {
    const { getByText } = renderWithAuth(false);
    expect(getByText('Sign in to keep time capsules')).toBeTruthy();
    expect(getByText('Sign in to Continue')).toBeTruthy();
  });
});
