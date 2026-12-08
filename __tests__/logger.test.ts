import { sanitizeLogPayload } from '@/lib/logger';

describe('logger security redaction', () => {
  it('redacts capsule content, tokens, JWTs, and emails from log payloads', () => {
    const sanitized = sanitizeLogPayload({
      event: 'capsule_check',
      content: 'Very private message to my future self',
      access_token: 'secret-token-value',
      email: 'user@example.com',
      note: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature and ExponentPushToken[abc123]',
    }) as Record<string, unknown>;

    expect(sanitized.event).toBe('capsule_check');
    expect(sanitized.content).toBe('[REDACTED]');
    expect(sanitized.access_token).toBe('[REDACTED]');
    expect(sanitized.email).toBe('[REDACTED]');
    expect(sanitized.note).toBe('Bearer [REDACTED_JWT] and [REDACTED_PUSH_TOKEN]');
  });
});
