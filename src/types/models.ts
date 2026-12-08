export type SupportedLanguage = 'en' | 'de' | 'es';

export type QuoteCategory =
  | 'clarity'
  | 'patience'
  | 'courage'
  | 'presence'
  | 'growth'
  | 'gratitude';

export interface Quote {
  id: string;
  text: string;
  author: string | null;
  language: SupportedLanguage;
  category: QuoteCategory;
  active: boolean;
  sortOrder: number;
}

export type CapsuleStatus = 'draft' | 'locked' | 'ready' | 'opened';

export interface CapsuleSummary {
  id: string;
  title: string;
  createdAt: string; // ISO-8601 UTC
  unlockAt: string; // ISO-8601 UTC
  openedAt: string | null; // ISO-8601 UTC
  status: Exclude<CapsuleStatus, 'draft'>;
}

export interface OpenedCapsule extends CapsuleSummary {
  content: string;
  status: 'opened';
}

export interface CapsuleDraft {
  title: string;
  content: string;
  unlockAt: string; // ISO-8601 UTC
  updatedAt: string;
}

export interface UserPreferences {
  language: SupportedLanguage;
  timezone: string;
  notificationTime: string; // HH:mm in user's local time
  notificationEnabled: boolean;
  onboardingCompleted: boolean;
}

export interface AuthUser {
  id: string;
  email: string | null;
  provider: 'apple' | 'google' | 'unknown';
}

export type MediaKind = 'image' | 'video';

/** A photo/video picked on-device but not yet uploaded. */
export interface PendingMedia {
  uri: string;
  kind: MediaKind;
  mimeType: string;
  sizeBytes: number;
  fileName: string;
}

/** An attachment of an unlocked capsule, with a short-lived signed URL. */
export interface CapsuleMedia {
  id: string;
  kind: MediaKind;
  mimeType: string;
  sizeBytes: number;
  url: string;
}
