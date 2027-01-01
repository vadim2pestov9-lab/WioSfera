import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { config, paths } from './config.js';

fs.mkdirSync(config.dataDir, { recursive: true });
fs.mkdirSync(paths.uploads, { recursive: true });

export const db = new DatabaseSync(paths.db);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA busy_timeout = 5000;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL UNIQUE,
  username TEXT UNIQUE COLLATE NOCASE,
  nickname TEXT NOT NULL,
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  birthday TEXT,
  channel_username TEXT,
  bio TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  avatar_url TEXT,
  region TEXT NOT NULL DEFAULT 'Россия',
  city TEXT NOT NULL DEFAULT 'Москва',
  latitude REAL NOT NULL DEFAULT 55.7558,
  longitude REAL NOT NULL DEFAULT 37.6173,
  is_creator INTEGER NOT NULL DEFAULT 0,
  is_owner INTEGER NOT NULL DEFAULT 0,
  is_admin INTEGER NOT NULL DEFAULT 0,
  is_verified INTEGER NOT NULL DEFAULT 0,
  can_verify INTEGER NOT NULL DEFAULT 0,
  can_moderate INTEGER NOT NULL DEFAULT 0,
  can_impersonate INTEGER NOT NULL DEFAULT 0,
  email TEXT UNIQUE COLLATE NOCASE,
  email_verified INTEGER NOT NULL DEFAULT 0,
  diamonds INTEGER NOT NULL DEFAULT 0,
  spent_diamonds INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  is_banned INTEGER NOT NULL DEFAULT 0,
  ban_reason TEXT NOT NULL DEFAULT '',
  banned_at TEXT,
  is_ai INTEGER NOT NULL DEFAULT 0,
  settings_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS chats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK(type IN ('direct', 'group', 'channel')),
  title TEXT,
  username TEXT UNIQUE COLLATE NOCASE,
  description TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  owner_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  direct_key TEXT UNIQUE,
  system_key TEXT UNIQUE,
  pinned_message_id INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chats_type ON chats(type);

CREATE TABLE IF NOT EXISTS chat_members (
  chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('owner', 'admin', 'member', 'subscriber')),
  joined_at TEXT NOT NULL,
  last_read_message_id INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (chat_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_members_user ON chat_members(user_id);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  sender_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  text TEXT NOT NULL DEFAULT '',
  attachment_url TEXT,
  attachment_name TEXT,
  attachment_mime TEXT,
  reply_to_id INTEGER REFERENCES messages(id) ON DELETE SET NULL,
  quick_replies TEXT,
  forwarded_from_name TEXT,
  forwarded_from_user_id INTEGER,
  gift_key TEXT,
  gift_cost INTEGER,
  edited_at TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id, id DESC);

CREATE TABLE IF NOT EXISTS uploaded_files (
  url TEXT PRIMARY KEY,
  original_name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, chat_id)
);

CREATE TABLE IF NOT EXISTS news_slides (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  creator_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  accent TEXT NOT NULL DEFAULT '#2aabee',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS news_likes (
  slide_id INTEGER NOT NULL REFERENCES news_slides(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (slide_id, user_id)
);

CREATE TABLE IF NOT EXISTS email_codes (
  email TEXT NOT NULL COLLATE NOCASE,
  code TEXT NOT NULL,
  purpose TEXT NOT NULL,
  user_id INTEGER,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  PRIMARY KEY (email, purpose)
);

CREATE TABLE IF NOT EXISTS mail_outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  text TEXT NOT NULL,
  delivery TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  accent TEXT NOT NULL DEFAULT '#2aabee',
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_stories_user ON stories(user_id, expires_at);

CREATE TABLE IF NOT EXISTS story_views (
  story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (story_id, user_id)
);

CREATE TABLE IF NOT EXISTS gifts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  gift_key TEXT NOT NULL,
  cost INTEGER NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  chat_id INTEGER REFERENCES chats(id) ON DELETE SET NULL,
  message_id INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gifts_to ON gifts(to_user_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_gifts_from ON gifts(from_user_id, id DESC);

CREATE TABLE IF NOT EXISTS message_reactions (
  message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  cost INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  PRIMARY KEY (message_id, user_id, emoji)
);
CREATE INDEX IF NOT EXISTS idx_reactions_msg ON message_reactions(message_id);

CREATE TABLE IF NOT EXISTS action_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER,
  actor_nickname TEXT NOT NULL DEFAULT '',
  actor_username TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  details_json TEXT,
  ip TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_logs_created ON action_logs(id DESC);
CREATE INDEX IF NOT EXISTS idx_logs_action ON action_logs(action);

CREATE TABLE IF NOT EXISTS account_links (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  linked_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, linked_user_id)
);

CREATE TABLE IF NOT EXISTS channel_bans (
  chat_id INTEGER NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  PRIMARY KEY (chat_id, user_id)
);
`);

// Мягкая миграция для существующих баз v1/v2
{
  const cols = new Set(db.prepare('PRAGMA table_info(users)').all().map((c) => c.name));
  for (const [name, ddl] of [
    ['is_owner', 'INTEGER NOT NULL DEFAULT 0'],
    ['is_admin', 'INTEGER NOT NULL DEFAULT 0'],
    ['is_verified', 'INTEGER NOT NULL DEFAULT 0'],
    ['can_verify', 'INTEGER NOT NULL DEFAULT 0'],
    ['can_moderate', 'INTEGER NOT NULL DEFAULT 0'],
    ['can_impersonate', 'INTEGER NOT NULL DEFAULT 0'],
    ['email', 'TEXT UNIQUE COLLATE NOCASE'],
    ['email_verified', 'INTEGER NOT NULL DEFAULT 0'],
    ['diamonds', 'INTEGER NOT NULL DEFAULT 0'],
    ['spent_diamonds', 'INTEGER NOT NULL DEFAULT 0'],
    ['level', 'INTEGER NOT NULL DEFAULT 1'],
    ['is_banned', 'INTEGER NOT NULL DEFAULT 0'],
    ['ban_reason', "TEXT NOT NULL DEFAULT ''"],
    ['banned_at', 'TEXT'],
    ['first_name', "TEXT NOT NULL DEFAULT ''"],
    ['last_name', "TEXT NOT NULL DEFAULT ''"],
    ['birthday', 'TEXT'],
    ['channel_username', 'TEXT'],
  ]) {
    if (!cols.has(name)) db.exec(`ALTER TABLE users ADD COLUMN ${name} ${ddl};`);
  }
  for (const [table, additions] of [
    ['chats', [['pinned_message_id', 'INTEGER']]],
    ['messages', [
      ['forwarded_from_name', 'TEXT'],
      ['forwarded_from_user_id', 'INTEGER'],
      ['gift_key', 'TEXT'],
      ['gift_cost', 'INTEGER'],
    ]],
  ]) {
    const tcols = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
    for (const [name, ddl] of additions) {
      if (!tcols.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${ddl};`);
    }
  }
}

export function now() {
  return new Date().toISOString();
}

// Служебный ИИ-аккаунт с id = 0: пользовательские аккаунты нумеруются с 1.
db.prepare(`
  INSERT OR IGNORE INTO users
    (id, phone, username, nickname, bio, password_hash, avatar_url, region, city, latitude, longitude,
     is_creator, is_ai, settings_json, created_at, last_seen_at)
  VALUES (0, '+70000000000', 'telega_ai', 'Поддержка WioSfera ✨',
    'ИИ-помощник: погода, ответы на вопросы и помощь по WioSfera',
    'scrypt$disabled$disabled', NULL, 'Россия', 'Москва', 55.7558, 37.6173,
    0, 1, '{}', ?, ?)
`).run(now(), now());

export function getChatMember(chatId, userId) {
  return db.prepare('SELECT * FROM chat_members WHERE chat_id = ? AND user_id = ?').get(chatId, userId);
}

// Владелец и глобальные админы имеют права администратора в любом чате
export function isChatAdmin(member, user = null) {
  return (!!member && (member.role === 'owner' || member.role === 'admin'))
    || !!user?.is_owner || !!user?.is_admin;
}

export function isPrivileged(user) {
  return !!user && !!(user.is_owner || user.is_admin);
}

export function publicUser(row, self = false, viewer = null) {
  if (!row) return null;
  const s = safeSettings(row.settings_json);
  const isSelf = !!self || (!!viewer && viewer.id === row.id);
  const showPhone = isSelf || s.show_phone !== false;
  const showLastSeen = isSelf || s.show_last_seen !== false;
  const showAvatar = isSelf || s.show_avatar !== false;
  const showBirthday = isSelf || s.show_birthday !== false;
  return {
    id: row.id,
    phone: row.is_ai ? null : (showPhone ? row.phone : null),
    username: row.username,
    nickname: row.nickname,
    first_name: row.first_name || '',
    last_name: row.last_name || '',
    birthday: showBirthday ? (row.birthday || null) : null,
    channel_username: row.channel_username || null,
    bio: row.bio,
    avatar_url: showAvatar ? row.avatar_url : null,
    region: row.region,
    city: row.city,
    is_creator: !!row.is_creator,
    is_owner: !!row.is_owner,
    is_admin: !!row.is_admin,
    is_verified: !!row.is_verified,
    can_verify: !!row.can_verify,
    can_moderate: !!row.can_moderate,
    can_impersonate: !!row.can_impersonate,
    email: isSelf ? row.email : null,
    email_verified: !!row.email_verified,
    diamonds: row.diamonds, // -1 = безлимит (владелец)
    unlimited_diamonds: !!row.is_owner,
    spent_diamonds: row.spent_diamonds,
    level: row.level,
    is_banned: !!row.is_banned,
    ban_reason: isSelf ? row.ban_reason : undefined,
    is_ai: !!row.is_ai,
    settings: isSelf ? s : undefined,
    created_at: row.created_at,
    last_seen_at: showLastSeen ? row.last_seen_at : null,
  };
}

export function safeSettings(json) {
  try { return JSON.parse(json || '{}'); } catch { return {}; }
}

// Один @username на весь сервер: и у людей, и у каналов
export function usernameTakenGlobal(username, excludeUserId = null) {
  const u = db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE').get(username);
  if (u && u.id !== excludeUserId) return true;
  const c = db.prepare('SELECT id FROM chats WHERE username = ? COLLATE NOCASE').get(username);
  return !!c;
}

export function addMember(chatId, userId, role) {
  db.prepare(`
    INSERT OR IGNORE INTO chat_members (chat_id, user_id, role, joined_at)
    VALUES (?, ?, ?, ?)
  `).run(chatId, userId, role, now());
}

export function createSystemMessage(chatId, text, extra = {}) {
  const ts = now();
  const info = db.prepare(`
    INSERT INTO messages (chat_id, sender_id, text, quick_replies, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(chatId, extra.sender_id ?? null, text, extra.quick_replies ? JSON.stringify(extra.quick_replies) : null, ts);
  return db.prepare('SELECT * FROM messages WHERE id = ?').get(info.lastInsertRowid);
}

// Обязательные чаты каждого аккаунта: ИИ-поддержка и Избранное (сообщения себе)
export function ensureMandatoryChats(user) {
  const ts = now();
  const supportKey = `support:${user.id}`;
  let support = db.prepare('SELECT * FROM chats WHERE system_key = ?').get(supportKey);
  if (!support) {
    const info = db.prepare(`
      INSERT INTO chats (type, title, description, owner_id, system_key, created_at, updated_at)
      VALUES ('direct', 'Поддержка WioSfera (ИИ)', 'Обязательный чат с ИИ-помощником: погода и ответы на вопросы', 0, ?, ?, ?)
    `).run(supportKey, ts, ts);
    support = db.prepare('SELECT * FROM chats WHERE id = ?').get(info.lastInsertRowid);
    addMember(support.id, 0, 'owner');
    addMember(support.id, user.id, 'member');
    createSystemMessage(support.id,
      `Добро пожаловать в WioSfera, ${user.nickname}! Я ИИ-поддержка 👋\nСпросите про погоду, создание каналов, групп, @username или просто напишите «помощь».`,
      { sender_id: 0, quick_replies: ['Какая температура у меня?', 'Как создать канал?', 'Правила @username', 'Что умеешь?'] });
  } else if (!getChatMember(support.id, user.id)) {
    addMember(support.id, user.id, 'member');
  }

  const savedKey = `saved:${user.id}`;
  let saved = db.prepare('SELECT * FROM chats WHERE system_key = ?').get(savedKey);
  if (!saved) {
    const info = db.prepare(`
      INSERT INTO chats (type, title, description, owner_id, system_key, created_at, updated_at)
      VALUES ('direct', 'Избранное', 'Ваши личные заметки и сохранённые сообщения', ?, ?, ?, ?)
    `).run(user.id, savedKey, ts, ts);
    saved = db.prepare('SELECT * FROM chats WHERE id = ?').get(info.lastInsertRowid);
    addMember(saved.id, user.id, 'owner');
    createSystemMessage(saved.id, 'Сохраняйте сюда важные сообщения, заметки и ссылки — только вы видите этот чат.');
  }

  // Официальные чаты создателя (добавляются автоматически всем аккаунтам)
  for (const key of ['official:news', 'official:chat']) {
    const official = db.prepare('SELECT * FROM chats WHERE system_key = ?').get(key);
    if (official) addMember(official.id, user.id, key === 'official:news' ? 'subscriber' : 'member');
  }
  return { support, saved };
}
