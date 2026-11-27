const env = require('../config/env');
const { registerWebhook } = require('../services/telegramService');

async function main() {
  const webhookUrl = process.argv[2] || env.WEBHOOK_URL;

  if (!webhookUrl) {
    console.error(
      'Error: No webhook URL provided.\n' +
        'Set WEBHOOK_URL in .env or pass it as an argument:\n' +
        '  npm run set-webhook -- https://your-domain.com/webhook/telegram'
    );
    process.exit(1);
  }

  if (!webhookUrl.startsWith('https://')) {
    console.error(`Error: Telegram requires an HTTPS webhook URL. Received: "${webhookUrl}"`);
    process.exit(1);
  }

  console.log(`Registering Telegram webhook: ${webhookUrl}`);
  await registerWebhook(webhookUrl, env.WEBHOOK_SECRET_TOKEN);
  console.log('Webhook registered successfully with secret_token verification.');
}

main().catch((err) => {
  console.error('Failed to register webhook:', err.message);
  process.exit(1);
});
