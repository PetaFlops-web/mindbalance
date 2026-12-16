process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'silent';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://mindbalance@127.0.0.1:5438/mindbalance_test?schema=public';
process.env.FIELD_ENCRYPTION_KEY ??= 'MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
process.env.ENABLE_CORS = 'false';
process.env.POLICY_VERSION = '1.0.0';
process.env.RATE_LIMIT_GLOBAL_MAX = '120';
process.env.RATE_LIMIT_LOGIN_MAX = '10';
process.env.EMAIL_REMINDER_ENABLED = 'false';
process.env.GEMINI_API_KEY = '';
