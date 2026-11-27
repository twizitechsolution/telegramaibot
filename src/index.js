const crypto = require('crypto');
const express = require('express');
const env = require('./config/env');
const telegramService = require('./services/telegramService');
const mysqlService = require('./services/mysqlService');
const geminiService = require('./services/geminiService');

const app = express();
app.use(express.json({ limit: '1mb' }));

/**
 * Constant-time comparison for Telegram's X-Telegram-Bot-Api-Secret-Token header.
 * @param {string | undefined} headerToken
 */
function isValidWebhookSecret(headerToken) {
  if (!headerToken || typeof headerToken !== 'string') return false;
  const expected = Buffer.from(env.WEBHOOK_SECRET_TOKEN, 'utf8');
  const received = Buffer.from(headerToken, 'utf8');
  if (expected.length !== received.length) return false;
  return crypto.timingSafeEqual(expected, received);
}

/**
 * Formats lead details for admin alert messages.
 * @param {Record<string, any>} lead
 * @param {string} title
 * @param {string} [summary]
 * @param {string} [footer]
 */
function formatAdminAlert(lead, title, summary, footer) {
  const lines = [
    title,
    `• Name: ${lead.full_name || 'N/A'}`,
    `• Username: ${lead.username ? `@${lead.username}` : 'N/A'}`,
    `• User ID: ${lead.telegram_user_id}`,
    `• Interested In: ${lead.interested_in || 'Not specified'}`,
    `• Contact: ${lead.phone_or_contact || 'Not shared yet'}`,
    `• Status: ${lead.lead_status} (${lead.intent_type})`,
  ];

  if (summary) lines.push(`• Summary: ${summary}`);
  if (footer) lines.push('', footer);
  return lines.join('\n');
}

/**
 * Handles admin commands sent from ADMIN_TELEGRAM_CHAT_ID.
 * Currently supports: /resume <telegram_user_id>
 * @param {Record<string, any>} message
 * @returns {Promise<boolean>} true if handled as an admin command
 */
async function handleAdminCommand(message) {
  const senderChatId = String(message.chat?.id ?? '');
  const senderUserId = String(message.from?.id ?? '');
  const isAdmin =
    senderChatId === env.ADMIN_TELEGRAM_CHAT_ID || senderUserId === env.ADMIN_TELEGRAM_CHAT_ID;

  if (!isAdmin || !message.text) return false;

  const resumeMatch = message.text.trim().match(/^\/resume\s+(\d+)$/i);
  if (!resumeMatch) return false;

  const targetUserId = Number.parseInt(resumeMatch[1], 10);
  try {
    await mysqlService.setHumanTakeover(targetUserId, false);
    await telegramService.sendMessage(
      env.ADMIN_TELEGRAM_CHAT_ID,
      `✅ AI replies resumed for lead ${targetUserId}.`
    );
  } catch (err) {
    console.error(`[Admin] Failed to resume user ${targetUserId}:`, err.message);
    await telegramService.sendMessage(
      env.ADMIN_TELEGRAM_CHAT_ID,
      `❌ Could not resume lead ${targetUserId}: ${err.message}`
    );
  }
  return true;
}

/**
 * Switches a lead into human handoff mode and notifies the admin.
 * @param {Record<string, any>} lead
 * @param {number|string} chatId
 * @param {string} reason
 */
async function triggerHumanHandoff(lead, chatId, reason) {
  const updatedLead = await mysqlService.setHumanTakeover(lead.telegram_user_id, true);
  const confirmation =
    "Got it! I'm connecting you with a human specialist right now. They'll reply to you here shortly.";

  await mysqlService.saveMessage(lead.telegram_user_id, 'model', confirmation);
  await telegramService.sendMessage(chatId, confirmation);

  const alertText = formatAdminAlert(
    updatedLead,
    '🚨 HUMAN HANDOFF REQUESTED',
    reason,
    `AI is paused for this user. Reply directly or send:\n/resume ${lead.telegram_user_id}`
  );
  await telegramService.notifyAdmin(alertText);
}

/**
 * Processes an incoming user text message through MySQL + Gemini + Telegram.
 * @param {{ telegramUserId: number, username: string|null, fullName: string|null, chatId: number|string, text: string }} params
 */
async function handleUserTextMessage({ telegramUserId, username, fullName, chatId, text }) {
  const normalizedText = text.startsWith('/start')
    ? 'Hi! I just clicked on your Instagram ad and want to know more.'
    : text;

  const lead = await mysqlService.upsertLead({
    telegram_user_id: telegramUserId,
    username,
    full_name: fullName,
  });

  await mysqlService.saveMessage(telegramUserId, 'user', normalizedText);

  if (lead.human_takeover) {
    console.log(`[Bot] Human takeover active for ${telegramUserId}; skipping AI reply.`);
    return;
  }

  await telegramService.sendChatAction(chatId, 'typing');

  const history = await mysqlService.getRecentMessages(telegramUserId, 15);
  const aiResult = await geminiService.generateSalesReply({ lead, history });

  const nextStatus = aiResult.should_handoff ? 'handoff' : aiResult.lead_status;
  const nextIntent = aiResult.should_handoff ? 'human_handoff' : aiResult.intent_type;
  const nextInterestedIn = aiResult.interested_in || lead.interested_in;
  const nextContact = aiResult.phone_or_contact || lead.phone_or_contact;

  const updatedLead = await mysqlService.updateLead(telegramUserId, {
    intent_type: nextIntent,
    lead_status: nextStatus,
    human_takeover: aiResult.should_handoff,
    interested_in: nextInterestedIn,
    phone_or_contact: nextContact,
  });

  await mysqlService.saveMessage(telegramUserId, 'model', aiResult.reply);

  const replyOptions =
    aiResult.show_action_buttons && !aiResult.should_handoff
      ? { reply_markup: telegramService.buildSalesActionKeyboard() }
      : {};

  await telegramService.sendMessage(chatId, aiResult.reply, replyOptions);

  if (aiResult.should_handoff) {
    const alertText = formatAdminAlert(
      updatedLead,
      '🚨 HUMAN HANDOFF REQUESTED',
      aiResult.admin_summary || `User message: "${normalizedText}"`,
      `AI is paused for this user. Send:\n/resume ${telegramUserId}`
    );
    await telegramService.notifyAdmin(alertText);
    return;
  }

  const becameHot =
    (nextStatus === 'hot' || nextIntent === 'ready_to_buy') &&
    lead.lead_status !== 'hot' &&
    lead.intent_type !== 'ready_to_buy';
  const capturedNewContact = Boolean(aiResult.phone_or_contact && !lead.phone_or_contact);

  if (becameHot || capturedNewContact) {
    const alertText = formatAdminAlert(
      updatedLead,
      '🔥 HOT LEAD ALERT',
      aiResult.admin_summary || `Latest message: "${normalizedText}"`,
      `To take over manually, message user ${telegramUserId}.`
    );
    await telegramService.notifyAdmin(alertText);
  }
}

/**
 * Processes Telegram webhook updates asynchronously after 200 OK is returned.
 * @param {Record<string, any>} update
 */
async function processTelegramUpdate(update) {
  if (!update || typeof update !== 'object') return;

  if (update.callback_query) {
    const cq = update.callback_query;
    const from = cq.from;
    const chatId = cq.message?.chat?.id ?? from?.id;
    if (!from || !chatId) return;

    await telegramService.answerCallbackQuery(cq.id);

    const fullName = [from.first_name, from.last_name].filter(Boolean).join(' ') || null;
    const lead = await mysqlService.upsertLead({
      telegram_user_id: from.id,
      username: from.username || null,
      full_name: fullName,
    });

    if (cq.data === 'action_talk_human') {
      await mysqlService.saveMessage(from.id, 'user', '[Clicked: Talk to Human Agent]');
      await triggerHumanHandoff(lead, chatId, 'Lead clicked the "Talk to Human Agent" button.');
      return;
    }

    if (cq.data === 'action_buy_started') {
      await handleUserTextMessage({
        telegramUserId: from.id,
        username: from.username || null,
        fullName,
        chatId,
        text: 'I am ready to buy and get started!',
      });
    }
    return;
  }

  if (update.message) {
    const msg = update.message;
    if (msg.from?.is_bot) return;

    const handledByAdmin = await handleAdminCommand(msg);
    if (handledByAdmin) return;

    const chatId = msg.chat?.id;
    const from = msg.from;
    if (!chatId || !from) return;

    if (!msg.text || !msg.text.trim()) {
      await telegramService.sendMessage(
        chatId,
        'Thanks for reaching out! Please send your message as text so I can help you right away.'
      );
      return;
    }

    const fullName = [from.first_name, from.last_name].filter(Boolean).join(' ') || null;
    await handleUserTextMessage({
      telegramUserId: from.id,
      username: from.username || null,
      fullName,
      chatId,
      text: msg.text.trim(),
    });
  }
}

// Health check endpoint
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'telegram-ai-sales-bot',
    timestamp: new Date().toISOString(),
  });
});

// Telegram webhook endpoint
app.post('/webhook/telegram', (req, res) => {
  const secretHeader = req.get('X-Telegram-Bot-Api-Secret-Token');
  if (!isValidWebhookSecret(secretHeader)) {
    return res.status(401).json({ ok: false, error: 'Unauthorized webhook request' });
  }

  // Respond 200 OK immediately so Telegram never retries duplicate updates
  res.status(200).json({ ok: true });

  processTelegramUpdate(req.body).catch((err) => {
    console.error('[Webhook] Error processing update:', err);
  });
});

const server = app.listen(env.PORT, () => {
  console.log(`[Server] Telegram AI Sales Bot running on port ${env.PORT} (${env.NODE_ENV})`);
});

// Graceful shutdown for PM2 / Ubuntu VPS
async function shutdown(signal) {
  console.log(`[Server] Received ${signal}. Closing HTTP server and MySQL pool...`);
  server.close(async () => {
    try {
      await mysqlService.closePool();
      console.log('[Server] HTTP server and MySQL pool closed.');
      process.exit(0);
    } catch (err) {
      console.error('[Server] Error closing MySQL pool:', err.message);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
