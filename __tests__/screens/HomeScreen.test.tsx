import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';
import HomeScreen from '../../app/(tabs)/index';
import { AuthProvider } from '@/context/AuthContext';
import { PreferencesProvider } from '@/context/PreferencesContext';
import * as PurchasesContextModule from '@/context/PurchasesContext';
import * as dailyQuoteHook from '@/hooks/useDailyQuote';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useFocusEffect: (cb: () => void) => {
    const { useEffect } = require('react');
    useEffect(() => cb(), [cb]);
  },
}));

describe('HomeScreen (MOT-01, MOT-04, MOT-05, AUTH-01)', () => {
  const purchasesValue = (isPremium: boolean) => ({
    isPremium,
    isReady: true,
    isAvailable: true,
    packages: [],
    loadOfferings: jest.fn(),
    purchase: jest.fn(),
    restore: jest.fn(),
  });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(PurchasesContextModule, 'usePurchases').mockReturnValue(purchasesValue(false));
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
      .mockResolvedValue({ action: Share.sharedAction, activityType: undefined });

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

  it('sends free users at the saved-message limit to the paywall', async () => {
    const realHook = dailyQuoteHook.useDailyQuote;
    jest.spyOn(dailyQuoteHook, 'useDailyQuote').mockImplementation(() => {
      const base = realHook();
      return { ...base, isFavorite: false, favoriteIds: Array.from({ length: 10 }, (_, i) => `q${i}`) };
    });

    const { getByTestId } = renderScreen();
    fireEvent.press(getByTestId('favorite-quote-button'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/paywall?reason=favorites'));
  });
});
