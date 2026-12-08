/**
 * PII-safe structured logger.
 * Automatically redacts sensitive fields (tokens, capsule contents, emails, credentials)
 * before writing to console so private user data never appears in logs.
 */

const SENSITIVE_KEY_PATTERN =
  /(content|token|secret|password|authorization|cookie|email|body|message|capsule_content|jwt)/i;

export function sanitizeLogPayload(input: unknown): unknown {
  if (input === null || input === undefined) {
    return input;
  }

  if (typeof input === 'string') {
    // Redact JWTs or Expo push tokens embedded in strings
    return input
      .replace(/eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g, '[REDACTED_JWT]')
      .replace(/ExponentPushToken\[[^\]]+\]/g, '[REDACTED_PUSH_TOKEN]')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]');
  }

  if (Array.isArray(input)) {
    return input.map((item) => sanitizeLogPayload(item));
  }

  if (input instanceof Error) {
    return {
      name: input.name,
      message: sanitizeLogPayload(input.message),
    };
  }

  if (typeof input === 'object') {
    const output: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        output[key] = '[REDACTED]';
      } else {
        output[key] = sanitizeLogPayload(value);
      }
    }
    return output;
  }

  return input;
}

export const logger = {
  info(event: string, meta?: Record<string, unknown>) {
    if (__DEV__) {
      console.info(`[Keepsake] ${event}`, meta ? sanitizeLogPayload(meta) : '');
    }
  },
  warn(event: string, meta?: Record<string, unknown>) {
    console.warn(`[Keepsake] ${event}`, meta ? sanitizeLogPayload(meta) : '');
  },
  error(event: string, error?: unknown, meta?: Record<string, unknown>) {
    console.error(
      `[Keepsake] ${event}`,
      sanitizeLogPayload({ error, ...(meta ?? {}) })
    );
  },
};
