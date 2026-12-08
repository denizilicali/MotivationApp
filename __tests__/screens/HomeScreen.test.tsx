import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';
import HomeScreen from '../../app/(tabs)/index';
import { AuthProvider } from '@/context/AuthContext';
import { PreferencesProvider } from '@/context/PreferencesContext';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useFocusEffect: (cb: () => void) => {
    const { useEffect } = require('react');
    useEffect(() => cb(), [cb]);
  },
}));

describe('HomeScreen (MOT-01, MOT-04, MOT-05, AUTH-01)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const renderScreen = () =>
    render(
      <AuthProvider>
        <PreferencesProvider>
          <HomeScreen />
        </PreferencesProvider>
      </AuthProvider>
    );

  it('renders today’s motivational message in guest mode and supports favorite & share', async () => {
    const shareSpy = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.sharedAction });

    const { getByTestId, getByText } = renderScreen();

    const quoteEl = getByTestId('daily-quote-text');
    expect(quoteEl.props.children).toBeTruthy();

    // Toggle favorite
    fireEvent.press(getByTestId('favorite-quote-button'));
    await waitFor(() => {
      expect(getByText('Saved')).toBeTruthy();
    });

    // Share quote
    fireEvent.press(getByTestId('share-quote-button'));
    await waitFor(() => {
      expect(shareSpy).toHaveBeenCalled();
    });

    // Primary CTA routes to create capsule
    fireEvent.press(getByTestId('home-create-capsule-button'));
    expect(mockPush).toHaveBeenCalledWith('/capsule/create');
  });
});
