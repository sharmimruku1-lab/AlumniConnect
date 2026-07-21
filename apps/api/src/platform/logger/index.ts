import pino from 'pino';

/**
 * Structured JSON logger. Redacts anything that could leak a credential —
 * see architecture §16, and the security review that flagged PII-in-logs
 * as a gap to close explicitly.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      'password',
      'newPassword',
      'currentPassword',
      'passwordHash',
      'token',
      'code',
      'codeHash',
      'tokenHash',
    ],
    censor: '[redacted]',
  },
  transport:
    process.env.NODE_ENV === 'production'
      ? undefined
      : { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } },
});
