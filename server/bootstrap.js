// Создание главного аккаунта владельца с абсолютными правами и стартовых новостей.
// Данные можно переопределить переменными окружения OWNER_PHONE / OWNER_PASSWORD / OWNER_USERNAME.

import { db, ensureMandatoryChats, now } from './db.js';
import { hashPassword } from './auth.js';
import { normalizePhone, regionFromPhone } from './regions.js';

export const OWNER_DEFAULTS = {
  phone: normalizePhone(process.env.OWNER_PHONE || '79990862990'),
  username: String(process.env.OWNER_USERNAME || 'admin').trim().replace(/^@/, '').toLowerCase(),
  password: process.env.OWNER_PASSWORD || 'Vad29pes_',
  nickname: process.env.OWNER_NICKNAME || 'Владелец WioSfera',
};

const STARTER_SLIDES = [
  {
    title: 'С Новым 2027 годом, WioSfera! ❄️',
    text: 'Ваш мессенджер для России: чаты, группы, каналы, истории, подарки и алмазы. Публикует новости только создатель ✨',
    accent: '#e84855',
  },
  {
    title: '💎 Алмазы, подарки и уровни',
    text: 'Дарите сувениры и алмазы из своего баланса, ставьте реакции и поднимайте уровень. У @admin алмазов неограниченно — он может одарить всех!',
    accent: '#8b5cf6',
  },
  {
    title: '📖 Истории на 24 часа',
    text: 'Делитесь мгновениями: текст, фото и цвет фона. Смотрите истории друзей и узнавайте, кто их посмотрел.',
    accent: '#2aabee',
  },
  {
    title: '📢 Свой канал и приватность',
    text: 'Создайте до 3 каналов с уникальным @username, настройте администраторов и черный список. В настройках — полный контроль приватности и список устройств.',
    accent: '#1f8a70',
  },
];

function removeUnusedChats() {
  // Удаляем ранее созданные лишние чаты: ИИ-поддержка, официальный канал и новогодний чат
  db.prepare("DELETE FROM chats WHERE system_key LIKE 'support:%' OR system_key IN ('official:news', 'official:chat')").run();
  // @uwu освобождён и доступен ровно одному владельцу (пользователю или каналу)
  db.prepare("UPDATE users SET username = NULL WHERE username = 'uwu' AND is_owner = 0").run();
  db.prepare("UPDATE chats SET username = NULL WHERE username = 'uwu'").run();
}

export function ensureOwnerAccount() {
  const { phone, username, password, nickname } = OWNER_DEFAULTS;
  let owner = db.prepare('SELECT * FROM users WHERE phone = ? OR is_owner = 1 LIMIT 1').get(phone);
  const ts = now();

  if (!owner) {
    db.prepare('UPDATE users SET username = NULL WHERE username = ?').run(username);
    db.prepare('UPDATE chats SET username = NULL WHERE username = ?').run(username);
    const [region, city, latitude, longitude] = regionFromPhone(phone);
    const info = db.prepare(`
      INSERT INTO users (phone, username, nickname, first_name, last_name, birthday, bio, password_hash, avatar_url,
        region, city, latitude, longitude, is_creator, is_owner, is_admin, is_verified, can_verify,
        can_moderate, can_impersonate, diamonds, settings_json, created_at, last_seen_at)
      VALUES (?, ?, ?, 'Вадим', 'Пестов', '1990-01-01', ?, ?, NULL, ?, ?, ?, ?, 1, 1, 1, 1, 1, 1, 1, -1, '{}', ?, ?)
    `).run(phone, username, nickname, 'Создатель и владелец WioSfera ❄️ | абсолютные права', hashPassword(password),
      region, city, latitude, longitude, ts, ts);
    owner = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  } else {
    db.prepare(`
      UPDATE users SET is_owner = 1, is_creator = 1, is_admin = 1, is_verified = 1,
        can_verify = 1, can_moderate = 1, can_impersonate = 1, diamonds = -1,
        first_name = CASE WHEN first_name = '' THEN 'Вадим' ELSE first_name END,
        last_name = CASE WHEN last_name = '' THEN 'Пестов' ELSE last_name END,
        birthday = COALESCE(birthday, '1990-01-01'),
        username = COALESCE(username, ?) WHERE id = ?
    `).run(username, owner.id);
    owner = db.prepare('SELECT * FROM users WHERE id = ?').get(owner.id);
  }

  ensureMandatoryChats(owner);
  removeUnusedChats();

  if (!db.prepare('SELECT 1 FROM news_slides LIMIT 1').get()) {
    const insert = db.prepare(`
      INSERT INTO news_slides (creator_id, title, text, image_url, accent, created_at)
      VALUES (?, ?, ?, NULL, ?, ?)
    `);
    STARTER_SLIDES.forEach((s, i) => {
      insert.run(owner.id, s.title, s.text, s.accent, new Date(Date.now() + i * 1000).toISOString());
    });
  }
  return owner;
}
