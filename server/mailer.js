// Почта для привязки email и восстановления пароля.
// Если задан SMTP_HOST (и нижепеременные), письма уходят настоящей почтой.
// Без SMTP работает локальный «почтовый ящик»: код сохраняется в outbox,
// показывается создателю в админ-панели и (по умолчанию) в ответе demо-режима.

import crypto from 'node:crypto';
import { db, now } from './db.js';
import { ValidationError } from './validation.js';

const CODE_TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;

export function mailConfigured() {
  return !!process.env.SMTP_HOST;
}

export function demoCodeAllowed() {
  return !mailConfigured() && process.env.MAIL_DEMO_CODE !== 'false';
}

export async function sendMail({ to, subject, text }) {
  let delivery = 'local';
  if (mailConfigured()) {
    try {
      const nodemailer = (await import('nodemailer')).default;
      const port = Number(process.env.SMTP_PORT || 465);
      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
        auth: process.env.SMTP_USER ? {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS || '',
        } : undefined,
        connectionTimeout: 8000,
        greetingTimeout: 8000,
      });
      await transport.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@telega.local',
        to, subject, text,
      });
      delivery = 'smtp';
    } catch (err) {
      console.error('[telega] SMTP ошибка, код сохранён в локальный ящик:', err.message);
      delivery = 'smtp-fallback';
    }
  }
  db.prepare('INSERT INTO mail_outbox (to_email, subject, text, delivery, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(to, subject, text, delivery, now());
  if (delivery !== 'smtp') {
    console.log(`\n[telega] 📮 Почта (${delivery}) для ${to}: ${subject}\n${text}\n`);
  }
  return delivery;
}

export async function issueCode(email, purpose, userId = null) {
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  const expires = new Date(Date.now() + CODE_TTL_MS).toISOString();
  db.prepare(`
    INSERT INTO email_codes (email, code, purpose, user_id, expires_at, attempts, created_at)
    VALUES (?, ?, ?, ?, ?, 0, ?)
    ON CONFLICT(email, purpose) DO UPDATE SET
      code = excluded.code, user_id = excluded.user_id,
      expires_at = excluded.expires_at, attempts = 0, created_at = excluded.created_at
  `).run(email.toLowerCase(), code, purpose, userId, expires, now());

  const titles = {
    bind: 'Подтверждение почты в Telega ❄️',
    reset: 'Восстановление пароля Telega ❄️',
  };
  const explanation = purpose === 'bind'
    ? 'подтверждения привязки почты к аккаунту Telega'
    : 'восстановления пароля Telega';
  const delivery = await sendMail({
    to: email,
    subject: titles[purpose] || 'Код из Telega',
    text: `Ваш код для ${explanation}: ${code}\n\nКод действует 10 минут. Никому его не сообщайте.\n\nTelega ❄️`,
  });
  return { code, delivery, demo: demoCodeAllowed(), expires };
}

export function consumeCode(email, rawCode, purpose) {
  const key = String(email || '').trim().toLowerCase();
  const code = String(rawCode || '').replace(/\D/g, '');
  const row = db.prepare('SELECT * FROM email_codes WHERE email = ? AND purpose = ?').get(key, purpose);
  if (!row) throw new ValidationError('Код не найден. Запросите новый код');
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM email_codes WHERE email = ? AND purpose = ?').run(key, purpose);
    throw new ValidationError('Код просрочен. Запросите новый');
  }
  if (row.attempts >= MAX_ATTEMPTS) {
    db.prepare('DELETE FROM email_codes WHERE email = ? AND purpose = ?').run(key, purpose);
    throw new ValidationError('Слишком много неверных попыток. Запросите новый код');
  }
  const a = Buffer.from(code);
  const b = Buffer.from(row.code);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    db.prepare('UPDATE email_codes SET attempts = attempts + 1 WHERE email = ? AND purpose = ?').run(key, purpose);
    throw new ValidationError('Неверный код');
  }
  db.prepare('DELETE FROM email_codes WHERE email = ? AND purpose = ?').run(key, purpose);
  return true;
}

export function listOutbox(limit = 50) {
  return db.prepare('SELECT * FROM mail_outbox ORDER BY id DESC LIMIT ?').all(Math.min(Math.max(Number(limit) || 50, 1), 200));
}
