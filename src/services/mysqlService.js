const mysql = require('mysql2/promise');
const env = require('../config/env');

const pool = mysql.createPool({
  host: env.MYSQL_HOST,
  port: env.MYSQL_PORT,
  user: env.MYSQL_USER,
  password: env.MYSQL_PASSWORD,
  database: env.MYSQL_DATABASE,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  charset: 'utf8mb4',
});

/**
 * Normalizes a MySQL lead row (converts TINYINT(1) human_takeover to boolean).
 * @param {Record<string, any> | undefined} row
 */
function normalizeLead(row) {
  if (!row) return null;
  return {
    ...row,
    human_takeover: Boolean(row.human_takeover),
  };
}

/**
 * Fetches an existing lead by Telegram user ID, or returns null if not found.
 * @param {number} telegramUserId
 */
async function getLeadByUserId(telegramUserId) {
  const [rows] = await pool.execute(
    'SELECT * FROM leads WHERE telegram_user_id = ? LIMIT 1',
    [telegramUserId]
  );
  return normalizeLead(rows[0]);
}

/**
 * Ensures a lead record exists for the Telegram user and updates profile/timestamp.
 * Preserves existing qualification fields if the lead already exists.
 * @param {{ telegram_user_id: number, username?: string|null, full_name?: string|null }} profile
 */
async function upsertLead({ telegram_user_id, username = null, full_name = null }) {
  await pool.execute(
    `INSERT INTO leads (telegram_user_id, username, full_name, intent_type, lead_status, human_takeover, last_interaction_at)
     VALUES (?, ?, ?, 'inquiry', 'new', 0, NOW(3))
     ON DUPLICATE KEY UPDATE
       username = COALESCE(VALUES(username), username),
       full_name = COALESCE(VALUES(full_name), full_name),
       last_interaction_at = NOW(3)`,
    [telegram_user_id, username, full_name]
  );

  return getLeadByUserId(telegram_user_id);
}

/**
 * Updates lead qualification & conversion fields.
 * @param {number} telegramUserId
 * @param {Record<string, unknown>} updates
 */
async function updateLead(telegramUserId, updates) {
  const allowedFields = [
    'username',
    'full_name',
    'phone_or_contact',
    'interested_in',
    'intent_type',
    'lead_status',
    'human_takeover',
  ];

  const setClauses = [];
  const values = [];

  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(updates, field) && updates[field] !== undefined) {
      setClauses.push(`${field} = ?`);
      if (field === 'human_takeover') {
        values.push(updates[field] ? 1 : 0);
      } else {
        values.push(updates[field]);
      }
    }
  }

  setClauses.push('last_interaction_at = NOW(3)');
  values.push(telegramUserId);

  await pool.execute(
    `UPDATE leads SET ${setClauses.join(', ')} WHERE telegram_user_id = ?`,
    values
  );

  return getLeadByUserId(telegramUserId);
}

/**
 * Toggles human takeover mode for a lead.
 * @param {number} telegramUserId
 * @param {boolean} enabled
 */
async function setHumanTakeover(telegramUserId, enabled) {
  const updates = enabled
    ? {
        human_takeover: true,
        intent_type: 'human_handoff',
        lead_status: 'handoff',
      }
    : {
        human_takeover: false,
        lead_status: 'qualifying',
        intent_type: 'inquiry',
      };

  return updateLead(telegramUserId, updates);
}

/**
 * Saves a single conversation turn to `chat_messages`.
 * @param {number} telegramUserId
 * @param {'user'|'model'} role
 * @param {string} content
 */
async function saveMessage(telegramUserId, role, content) {
  const [result] = await pool.execute(
    'INSERT INTO chat_messages (telegram_user_id, role, content) VALUES (?, ?, ?)',
    [telegramUserId, role, content]
  );

  return {
    id: result.insertId,
    telegram_user_id: telegramUserId,
    role,
    content,
  };
}

/**
 * Retrieves the most recent messages for a user in chronological order (oldest -> newest).
 * @param {number} telegramUserId
 * @param {number} [limit=15]
 */
async function getRecentMessages(telegramUserId, limit = 15) {
  const safeLimit = Math.max(1, Math.min(Number.parseInt(limit, 10) || 15, 100));
  const [rows] = await pool.query(
    `SELECT id, role, content, created_at
     FROM chat_messages
     WHERE telegram_user_id = ?
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
    [telegramUserId, safeLimit]
  );

  return rows.reverse();
}

/**
 * Gracefully closes the MySQL connection pool.
 */
async function closePool() {
  await pool.end();
}

module.exports = {
  getLeadByUserId,
  upsertLead,
  updateLead,
  setHumanTakeover,
  saveMessage,
  getRecentMessages,
  closePool,
};
