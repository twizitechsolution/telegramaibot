const env = require('../config/env');

const TELEGRAM_API_BASE = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}`;

/**
 * Calls a Telegram Bot API method with JSON payload.
 * @param {string} method
 * @param {Record<string, unknown>} payload
 * @returns {Promise<any>}
 */
async function callTelegramApi(method, payload = {}) {
  const response = await fetch(`${TELEGRAM_API_BASE}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok || !data.ok) {
    const errMsg = data.description || `HTTP ${response.status}`;
    throw new Error(`Telegram API error (${method}): ${errMsg}`);
  }

  return data.result;
}

/**
 * Sends a text message to a Telegram chat.
 * Splits messages longer than Telegram's 4096-character limit automatically.
 * @param {string|number} chatId
 * @param {string} text
 * @param {Record<string, unknown>} [options]
 */
async function sendMessage(chatId, text, options = {}) {
  const MAX_LEN = 4000;
  const safeText = String(text || '').trim();
  if (!safeText) return null;

  if (safeText.length <= MAX_LEN) {
    return callTelegramApi('sendMessage', {
      chat_id: chatId,
      text: safeText,
      ...options,
    });
  }

  const chunks = [];
  for (let i = 0; i < safeText.length; i += MAX_LEN) {
    chunks.push(safeText.slice(i, i + MAX_LEN));
  }

  let lastResult = null;
  for (let i = 0; i < chunks.length; i += 1) {
    const isLast = i === chunks.length - 1;
    lastResult = await callTelegramApi('sendMessage', {
      chat_id: chatId,
      text: chunks[i],
      ...(isLast ? options : {}),
    });
  }
  return lastResult;
}

/**
 * Sends a chat action (e.g., "typing") so the bot feels responsive and human-like.
 * @param {string|number} chatId
 * @param {'typing'|'upload_photo'|'upload_document'} [action='typing']
 */
async function sendChatAction(chatId, action = 'typing') {
  try {
    await callTelegramApi('sendChatAction', {
      chat_id: chatId,
      action,
    });
  } catch (err) {
    console.warn(`[Telegram] Failed to sendChatAction to ${chatId}:`, err.message);
  }
}

/**
 * Acknowledges a Telegram inline keyboard callback query to clear the loading spinner.
 * @param {string} callbackQueryId
 * @param {string} [text]
 */
async function answerCallbackQuery(callbackQueryId, text = '') {
  return callTelegramApi('answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    ...(text ? { text } : {}),
  });
}

/**
 * Inline keyboard for sales conversion & human handoff actions.
 */
function buildSalesActionKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: '🚀 Buy / Get Started', callback_data: 'action_buy_started' },
        { text: '👤 Talk to Human Agent', callback_data: 'action_talk_human' },
      ],
    ],
  };
}

/**
 * Inline keyboard offering only human agent handoff.
 */
function buildHandoffKeyboard() {
  return {
    inline_keyboard: [[{ text: '👤 Talk to Human Agent', callback_data: 'action_talk_human' }]],
  };
}

/**
 * Sends a notification message to the configured human admin chat ID.
 * @param {string} text
 */
async function notifyAdmin(text) {
  try {
    return await sendMessage(env.ADMIN_TELEGRAM_CHAT_ID, text);
  } catch (err) {
    console.error('[Telegram] Failed to notify admin:', err.message);
    return null;
  }
}

/**
 * Registers the Telegram webhook URL with secret_token verification.
 * @param {string} webhookUrl
 * @param {string} secretToken
 */
async function registerWebhook(webhookUrl, secretToken) {
  return callTelegramApi('setWebhook', {
    url: webhookUrl,
    secret_token: secretToken,
    allowed_updates: ['message', 'callback_query'],
    drop_pending_updates: false,
  });
}

module.exports = {
  sendMessage,
  sendChatAction,
  answerCallbackQuery,
  buildSalesActionKeyboard,
  buildHandoffKeyboard,
  notifyAdmin,
  registerWebhook,
};
