-- MySQL Schema for Telegram AI Sales & Lead Conversion Bot
-- Run this in your MySQL client: mysql -u root -p < mysql/schema.sql

CREATE DATABASE IF NOT EXISTS telegram_sales_bot
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE telegram_sales_bot;

CREATE TABLE IF NOT EXISTS leads (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  telegram_user_id BIGINT NOT NULL,
  username VARCHAR(255) NULL,
  full_name VARCHAR(255) NULL,
  phone_or_contact VARCHAR(255) NULL,
  interested_in VARCHAR(255) NULL,
  intent_type ENUM('inquiry', 'ready_to_buy', 'support', 'human_handoff') NOT NULL DEFAULT 'inquiry',
  lead_status ENUM('new', 'qualifying', 'hot', 'converted', 'handoff') NOT NULL DEFAULT 'new',
  human_takeover TINYINT(1) NOT NULL DEFAULT 0,
  last_interaction_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_leads_telegram_user_id (telegram_user_id),
  KEY idx_leads_lead_status (lead_status),
  KEY idx_leads_last_interaction_at (last_interaction_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chat_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  telegram_user_id BIGINT NOT NULL,
  role ENUM('user', 'model') NOT NULL,
  content TEXT NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_chat_messages_user_created (telegram_user_id, created_at DESC),
  CONSTRAINT fk_chat_messages_lead
    FOREIGN KEY (telegram_user_id)
    REFERENCES leads (telegram_user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
