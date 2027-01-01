// Создание главного аккаунта владельца с абсолютными правами и официального контента.
// Данные можно переопределить переменными окружения OWNER_PHONE / OWNER_PASSWORD / OWNER_USERNAME.

import { db, ensureMandatoryChats, now, addMember } from './db.js';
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
    text: 'Ваш собственный мессенджер для России: чаты, группы, каналы, истории, подарки и ИИ-помощник с погодой по региону. Публикует новости только создатель ✨',
    accent: '#e84855',
  },
  {
    title: '💎 Алмазы, подарки и уровни',
    text: 'Дарите сувениры и алмазы из своего баланса, ставьте реакции и поднимайте уровень аккаунта. У @admin алмазов неограниченно — он может одарить всех!',
    accent: '#8b5cf6',
  },
  {
    title: '📖 Истории на 24 часа',
    text: 'Делитесь мгновениями: текст, фото и цвет фона. Смотрите истории друзей в ленте слева и узнавайте, кто их посмотрел.',
    accent: '#2aabee',
  },
  {
    title: '🔐 Безопасность и восстановление',
    text: 'Меняйте пароль и номер телефона в настройках, привяжите почту — и сможете восстановить доступ по 6-значному коду. Все действия владельца сохраняются в журнале.',
    accent: '#1f8a70',
  },
];

const OFFICIAL_POSTS = [
  '🎄 Добро пожаловать в официальный канал WioSfera! Здесь только новости, обновления и объявления от создателя.',
  '❄️ Совет: откройте чат «Поддержка WioSfera (ИИ)» — он всегда под рукой, знает погоду вашего региона и поможет с любым вопросом по приложению.',
  '💎 Алмазы пока нельзя купить или заработать: ими можно дарить только из своего баланса. Владелец @admin имеет неограниченный запас и может дарить алмазы всем пользователям.',
  '📌 В личном чате можно закрепить своё сообщение, а в любом чате — ставить реакции, отвечать, пересылать, копировать, редактировать и удалять свои сообщения.',
  '🔐 Привяжите почту в разделе «Безопасность аккаунта», чтобы не потерять доступ: код восстановления придёт на почту (при настроенном SMTP — на реальную, иначе в локальный ящик владельца).',
];

function seedOfficialContent(owner) {
  const ts = now();
  if (!db.prepare('SELECT 1 FROM news_slides LIMIT 1').get()) {
    const insert = db.prepare(`
      INSERT INTO news_slides (creator_id, title, text, image_url, accent, created_at)
      VALUES (?, ?, ?, NULL, ?, ?)
    `);
    STARTER_SLIDES.forEach((s, i) => {
      insert.run(owner.id, s.title, s.text, s.accent, new Date(Date.now() + i * 1000).toISOString());
    });
  }

  // Официальный канал новостей, куда автоматически подписываются все аккаунты
  let channel = db.prepare("SELECT * FROM chats WHERE system_key = 'official:news'").get();
  if (!channel) {
    const info = db.prepare(`
      INSERT INTO chats (type, title, username, description, owner_id, system_key, created_at, updated_at)
      VALUES ('channel', 'WioSfera ❄️ Официально', 'telega_news',
        'Новости, обновления и объявления создателя WioSfera', ?, 'official:news', ?, ?)
    `).run(owner.id, ts, ts);
    channel = db.prepare('SELECT * FROM chats WHERE id = ?').get(info.lastInsertRowid);
    addMember(channel.id, owner.id, 'owner');
    const msg = db.prepare(`
      INSERT INTO messages (chat_id, sender_id, text, created_at) VALUES (?, ?, ?, ?)
    `);
    OFFICIAL_POSTS.forEach((text, i) => msg.run(channel.id, owner.id, text,
      new Date(Date.now() - (OFFICIAL_POSTS.length - i) * 60_000).toISOString()));
  }

  // Официальный новогодний чат для общения
  let group = db.prepare("SELECT * FROM chats WHERE system_key = 'official:chat'").get();
  if (!group) {
    const info = db.prepare(`
      INSERT INTO chats (type, title, description, owner_id, system_key, created_at, updated_at)
      VALUES ('group', '🎄 Новогодний чат WioSfera',
        'Общий чат для пользователей WioSfera. Общайтесь, дарите алмазы и знакомьтесь!', ?, 'official:chat', ?, ?)
    `).run(owner.id, ts, ts);
    group = db.prepare('SELECT * FROM chats WHERE id = ?').get(info.lastInsertRowid);
    addMember(group.id, owner.id, 'owner');
    db.prepare('INSERT INTO messages (chat_id, sender_id, text, created_at) VALUES (?, ?, ?, ?)').run(
      group.id, owner.id,
      '🎄 С Новым годом! Здесь можно свободно общаться, отправлять фото, музыку и файлы, ставить реакции и дарить подарки. Будьте дружелюбны!',
      ts,
    );
  }

  for (const user of db.prepare('SELECT * FROM users WHERE is_ai = 0').all()) {
    addMember(channel.id, user.id, 'subscriber');
    addMember(group.id, user.id, 'member');
  }
}

export function ensureOwnerAccount() {
  const { phone, username, password, nickname } = OWNER_DEFAULTS;
  let owner = db.prepare('SELECT * FROM users WHERE phone = ? OR is_owner = 1 LIMIT 1').get(phone);
  const ts = now();

  if (!owner) {
    db.prepare('UPDATE users SET username = NULL WHERE username = ?').run(username);
    const [region, city, latitude, longitude] = regionFromPhone(phone);
    const info = db.prepare(`
      INSERT INTO users (phone, username, nickname, bio, password_hash, avatar_url,
        region, city, latitude, longitude, is_creator, is_owner, is_admin, is_verified, can_verify,
        can_moderate, can_impersonate, diamonds, settings_json, created_at, last_seen_at)
      VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, 1, 1, 1, 1, 1, 1, 1, -1, '{}', ?, ?)
    `).run(phone, username, nickname, 'Создатель и владелец WioSfera ❄️ | абсолютные права', hashPassword(password),
      region, city, latitude, longitude, ts, ts);
    owner = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  } else {
    db.prepare(`
      UPDATE users SET is_owner = 1, is_creator = 1, is_admin = 1, is_verified = 1,
        can_verify = 1, can_moderate = 1, can_impersonate = 1, diamonds = -1,
        username = COALESCE(username, ?) WHERE id = ?
    `).run(username, owner.id);
    owner = db.prepare('SELECT * FROM users WHERE id = ?').get(owner.id);
  }

  ensureMandatoryChats(owner);
  seedOfficialContent(owner);
  return owner;
}
