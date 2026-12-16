import pino, { type DestinationStream } from 'pino';
import { pinoHttp } from 'pino-http';
import { env } from '../config/env.js';

export const REDACT_PATHS = [
  'password',
  '*.password',
  'pass',
  '*.pass',
  'smtpPass',
  '*.smtpPass',
  'SMTP_PASS',
  'token',
  '*.token',
  'tokenHash',
  '*.tokenHash',
  'hard',
  '*.hard',
  'good',
  '*.good',
  'hardEnc',
  '*.hardEnc',
  'goodEnc',
  '*.goodEnc',
  'otherContext',
  '*.otherContext',
  'otherContextEnc',
  '*.otherContextEnc',
  'note',
  '*.note',
  'noteEnc',
  '*.noteEnc',
  'email',
  '*.email',
  'GEMINI_API_KEY',
  'FIELD_ENCRYPTION_KEY',
  'req.headers.cookie',
  'req.headers.authorization',
  'req.body',
  'res.headers["set-cookie"]',
];

export function createLogger(destination?: DestinationStream) {
  const options = {
    level: env.LOG_LEVEL,
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
    },
  };
  return destination ? pino(options, destination) : pino(options);
}

export const logger = createLogger();

export const httpLogger = pinoHttp({
  logger,
  genReqId: (req) => (req as { requestId?: string }).requestId ?? '',
  serializers: {
    req: (req) => ({
      id: req.id,
      method: req.method,
      url: req.url,
    }),
    res: (res) => ({
      statusCode: res.statusCode,
    }),
  },
});
