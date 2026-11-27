# Telegram AI Sales & Lead Conversion Bot

A production-ready, 24/7 AI sales representative for Telegram built with **Node.js**, **Express**, **@google/genai** (`gemini-4-hydrogen`), and **MySQL**. Designed to convert Instagram ad leads with natural multilingual conversations (English, Hindi, Hinglish), persistent memory, hot-lead admin alerts, and seamless human handoff.

---

## Project Structure

```text
├── src/
│   ├── config/
│   │   └── env.js                # Environment variable validation
│   ├── data/
│   │   └── catalog.js            # Company, products, pricing, FAQs & objection guidelines
│   ├── services/
│   │   ├── geminiService.js      # @google/genai (gemini-4-hydrogen) + structured lead extraction
│   │   ├── mysqlService.js       # MySQL connection pool & leads/chat_messages persistence
│   │   └── telegramService.js    # Telegram Bot API helpers, typing, inline keyboards
│   ├── utils/
│   │   └── webhookSetup.js       # CLI script to register Telegram webhook
│   └── index.js                  # Express server, health check & webhook handler
├── mysql/
│   └── schema.sql                # MySQL schema & indexes
├── ecosystem.config.js           # PM2 24/7 production config
├── .env.example
└── package.json
```

---

## 1. Prerequisites

- **Node.js** `>= 20.0.0`
- **MySQL** `>= 8.0` (or MariaDB `>= 10.5`)
- **Telegram Bot Token** from [@BotFather](https://t.me/BotFather)
- **Admin Telegram Chat ID** (get yours from [@userinfobot](https://t.me/userinfobot))
- **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/)

---

## 2. MySQL Database Setup

1. Run the schema file to create the `telegram_sales_bot` database, `leads`, and `chat_messages` tables:
   ```bash
   mysql -u root -p < mysql/schema.sql
   ```
2. Create a dedicated MySQL user (recommended for production):
   ```sql
   CREATE USER 'telegram_bot'@'localhost' IDENTIFIED BY 'your_strong_mysql_password';
   GRANT ALL PRIVILEGES ON telegram_sales_bot.* TO 'telegram_bot'@'localhost';
   FLUSH PRIVILEGES;
   ```

---

## 3. Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit .env with your Telegram, Gemini, and MySQL credentials

# 3. Customize your products, pricing, and FAQs
# Edit src/data/catalog.js

# 4. Start the server
npm start
```

Verify health check:
```bash
curl http://localhost:3000/
```

---

## 4. Register Telegram Webhook

Telegram requires an **HTTPS** URL. For local testing, expose port `3000` with ngrok or Cloudflare Tunnel; in production, use Nginx + Let's Encrypt SSL.

```bash
# Using WEBHOOK_URL from .env:
npm run set-webhook

# Or pass the URL directly:
npm run set-webhook -- https://bot.yourdomain.com/webhook/telegram
```

---

## 5. Ubuntu VPS Deployment (MySQL + PM2 + Nginx + SSL)

```bash
# 1. Install Node.js 20+, MySQL, Nginx, Certbot, and PM2
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs mysql-server nginx certbot python3-certbot-nginx
sudo npm install -g pm2

# 2. Secure MySQL & import schema
sudo mysql_secure_installation
sudo mysql < mysql/schema.sql

# 3. Clone/upload project & install dependencies
cd /var/www/telegram-ai-sales-bot
npm install --omit=dev
cp .env.example .env
nano .env   # Fill in production secrets

# 4. Start with PM2 and enable auto-start on reboot
mkdir -p logs
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

### Nginx Reverse Proxy (`/etc/nginx/sites-available/telegram-bot`)

```nginx
server {
    listen 80;
    server_name bot.yourdomain.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable the site, obtain SSL, and register the webhook:

```bash
sudo ln -s /etc/nginx/sites-available/telegram-bot /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d bot.yourdomain.com
npm run set-webhook -- https://bot.yourdomain.com/webhook/telegram
```

---

## 6. Human Handoff & Admin Commands

- Whenever a lead clicks **Talk to Human Agent**, asks for a human/refund/custom deal, or becomes `hot` / `ready_to_buy`, an alert is sent to `ADMIN_TELEGRAM_CHAT_ID`.
- During **Human Takeover**, automated AI replies are paused for that user.
- To re-enable AI replies for a user, the admin sends:
  ```text
  /resume <telegram_user_id>
  ```
