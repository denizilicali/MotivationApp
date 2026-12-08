import { Platform } from 'react-native';
import * as ExpoHaptics from 'expo-haptics';

/** Thin wrapper so haptics silently no-op on web (used for the browser preview). */
const isNative = Platform.OS !== 'web';

export const ImpactFeedbackStyle = ExpoHaptics.ImpactFeedbackStyle;
export const NotificationFeedbackType = ExpoHaptics.NotificationFeedbackType;

export async function impactAsync(style?: ExpoHaptics.ImpactFeedbackStyle): Promise<void> {
  if (isNative) await ExpoHaptics.impactAsync(style);
}

export async function notificationAsync(type?: ExpoHaptics.NotificationFeedbackType): Promise<void> {
  if (isNative) await ExpoHaptics.notificationAsync(type);
}

export async function selectionAsync(): Promise<void> {
  if (isNative) await ExpoHaptics.selectionAsync();
}
