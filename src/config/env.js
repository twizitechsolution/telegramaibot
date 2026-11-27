require('dotenv/config');

const REQUIRED_ENV_VARS = [
  'TELEGRAM_BOT_TOKEN',
  'GEMINI_API_KEY',
  'MYSQL_HOST',
  'MYSQL_USER',
  'MYSQL_DATABASE',
  'ADMIN_TELEGRAM_CHAT_ID',
  'WEBHOOK_SECRET_TOKEN',
];

/**
 * Validates required environment variables and returns typed configuration.
 * Throws immediately on startup if any critical variable is missing or invalid.
 */
function loadEnv() {
  const missing = REQUIRED_ENV_VARS.filter(
    (key) => !process.env[key] || String(process.env[key]).trim() === ''
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. ` +
        'Check your .env file against .env.example.'
    );
  }

  const rawPort = process.env.PORT || '3000';
  const port = Number.parseInt(rawPort, 10);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`Invalid PORT value "${rawPort}". Must be an integer between 1 and 65535.`);
  }

  const rawMysqlPort = process.env.MYSQL_PORT || '3306';
  const mysqlPort = Number.parseInt(rawMysqlPort, 10);
  if (!Number.isInteger(mysqlPort) || mysqlPort <= 0 || mysqlPort > 65535) {
    throw new Error(
      `Invalid MYSQL_PORT value "${rawMysqlPort}". Must be an integer between 1 and 65535.`
    );
  }

  return Object.freeze({
    PORT: port,
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN.trim(),
    GEMINI_API_KEY: process.env.GEMINI_API_KEY.trim(),
    MYSQL_HOST: process.env.MYSQL_HOST.trim(),
    MYSQL_PORT: mysqlPort,
    MYSQL_USER: process.env.MYSQL_USER.trim(),
    MYSQL_PASSWORD: process.env.MYSQL_PASSWORD ?? '',
    MYSQL_DATABASE: process.env.MYSQL_DATABASE.trim(),
    ADMIN_TELEGRAM_CHAT_ID: process.env.ADMIN_TELEGRAM_CHAT_ID.trim(),
    WEBHOOK_SECRET_TOKEN: process.env.WEBHOOK_SECRET_TOKEN.trim(),
    WEBHOOK_URL: process.env.WEBHOOK_URL ? process.env.WEBHOOK_URL.trim() : '',
    NODE_ENV: (process.env.NODE_ENV || 'production').trim(),
  });
}

module.exports = loadEnv();
