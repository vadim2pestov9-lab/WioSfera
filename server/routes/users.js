import crypto from 'node:crypto';
import { Router } from 'express';
import { db, publicUser, safeSettings, usernameTakenGlobal } from '../db.js';
import { createSession, hashPassword, revokeUserSessions, requireAuth, verifyPassword } from '../auth.js';
import { EMAIL_RE } from './auth.js';
import { normalizeBio, normalizeNickname, normalizeUsername, toIntId, validatePassword, ValidationError } from '../validation.js';
import { formatPhone, normalizePhone, regionByName, regionFromPhone, RUSSIAN_REGIONS } from '../regions.js';
import { makeUploader, saveUploadedFile } from '../upload.js';
import { consumeCode, issueCode, mailConfigured } from '../mailer.js';
import { serializeGift } from '../serializers.js';
import { broadcastAll } from '../realtime.js';
import { logAction } from '../audit.js';

export const usersRouter = Router();
usersRouter.use(requireAuth);

const avatarUpload = makeUploader({ imagesOnly: true, maxBytes: 5 * 1024 * 1024 });
const ALLOWED_SETTINGS = [
  'theme', 'snow', 'sound', 'news_notify', 'autoplay_news',
  'language', 'show_phone', 'show_last_seen', 'show_avatar', 'show_birthday',
  'allow_forward', 'allow_calls', 'allow_voice', 'allow_invites', 'show_gifts',
];

function userForViewer(row, viewer) {
  return publicUser(row, viewer.id === row.id, viewer);
}

function broadcastUser(row) {
  broadcastAll({ type: 'user:updated', user: publicUser(row, false) });
}

function normalizeEmailInput(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 160) {
    throw new ValidationError('Укажите корректный адрес электронной почты');
  }
  return email;
}

function validBirthday(b) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b)) return false;
  const [y, m, d] = b.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return y >= 1900 && y <= new Date().getFullYear() && dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function parseDeviceName(ua) {
  const s = String(ua || '');
  if (!s) return 'Неизвестное устройство';
  const os = /Windows/i.test(s) ? 'Windows' : /Android/i.test(s) ? 'Android'
    : /iPhone|iPad|iOS/i.test(s) ? 'iOS' : /Mac OS X/i.test(s) ? 'macOS'
      : /Linux/i.test(s) ? 'Linux' : 'Другая ОС';
  const browser = /Edg\//i.test(s) ? 'Edge' : /Chrome\//i.test(s) ? 'Chrome'
    : /Firefox\//i.test(s) ? 'Firefox' : /Safari\//i.test(s) ? 'Safari'
      : /Telega/i.test(s) ? 'Приложение Telega' : 'Браузер';
  return `${browser} · ${os}`;
}

usersRouter.get('/regions', (_req, res) => {
  res.json({ regions: RUSSIAN_REGIONS.map(([region, city, lat, lon]) => ({ region, city, latitude: lat, longitude: lon })) });
});

usersRouter.get('/me', (req, res) => {
  res.json({ user: publicUser(req.user, true, req.user) });
});

usersRouter.patch('/me', (req, res, next) => {
  try {
    const fields = [];
    const values = [];

    for (const key of ['first_name', 'last_name']) {
      if (Object.hasOwn(req.body, key)) {
        const val = String(req.body[key] || '').trim().slice(0, 64);
        fields.push(`${key} = ?`); values.push(val);
      }
    }
    if (Object.hasOwn(req.body, 'birthday')) {
      const b = String(req.body.birthday || '').trim().slice(0, 32);
      if (b && !validBirthday(b)) throw new ValidationError('Укажите корректную дату рождения в формате ГГГГ-ММ-ДД');
      fields.push('birthday = ?'); values.push(b || null);
    }
    if (Object.hasOwn(req.body, 'channel_username')) {
      const raw = String(req.body.channel_username || '').trim().replace(/^@/, '');
      if (!raw) {
        fields.push('channel_username = NULL');
      } else {
        const ch = db.prepare("SELECT * FROM chats WHERE type = 'channel' AND username = ? COLLATE NOCASE").get(raw);
        if (!ch) throw new ValidationError('Канал с таким @username не найден');
        const member = db.prepare('SELECT role FROM chat_members WHERE chat_id = ? AND user_id = ?').get(ch.id, req.user.id);
        if (!req.user.is_owner && member?.role !== 'owner' && member?.role !== 'admin') {
          throw new ValidationError('Указать можно только свой канал, где вы владелец или администратор', 403);
        }
        fields.push('channel_username = ?'); values.push(ch.username);
      }
    }
    if (Object.hasOwn(req.body, 'nickname')) {
      fields.push('nickname = ?'); values.push(normalizeNickname(req.body.nickname));
    }
    if (Object.hasOwn(req.body, 'bio')) {
      fields.push('bio = ?'); values.push(normalizeBio(req.body.bio));
    }
    if (Object.hasOwn(req.body, 'username')) {
      const raw = req.body.username;
      let username = null;
      if (raw !== null && raw !== undefined && String(raw).trim() !== '') {
        username = normalizeUsername(String(raw), { owner: !!req.user.is_owner });
        if (usernameTakenGlobal(username, req.user.id)) throw new ValidationError(`@${username} уже занят профилем или каналом`, 409);
      }
      fields.push('username = ?'); values.push(username);
    }
    if (Object.hasOwn(req.body, 'region')) {
      const chosen = regionByName(String(req.body.region));
      if (!chosen) throw new ValidationError('Выберите регион из списка российских регионов');
      fields.push('region = ?, city = ?, latitude = ?, longitude = ?');
      values.push(...chosen);
    }
    if (Object.hasOwn(req.body, 'settings') && req.body.settings && typeof req.body.settings === 'object') {
      const current = safeSettings(req.user.settings_json);
      for (const key of ALLOWED_SETTINGS) {
        if (Object.hasOwn(req.body.settings, key)) {
          if (key === 'language' && !['ru', 'en', 'de'].includes(req.body.settings.language)) continue;
          current[key] = req.body.settings[key];
        }
      }
      fields.push('settings_json = ?');
      values.push(JSON.stringify(current));
    }

    if (!fields.length) throw new ValidationError('Нечего обновлять');
    values.push(req.user.id);
    db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    broadcastUser(row);
    res.json({ user: publicUser(row, true, row) });
  } catch (err) { next(err); }
});

// Подключённые устройства (сессии)
usersRouter.get('/me/devices', (req, res) => {
  const rows = db.prepare('SELECT * FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY created_at DESC')
    .all(req.user.id, new Date().toISOString());
  const tokenHash = crypto.createHash('sha256').update(req.token).digest('hex');
  res.json({ devices: rows.map((r) => ({
    id: r.token_hash.slice(0, 12),
    name: parseDeviceName(r.user_agent),
    created_at: r.created_at,
    expires_at: r.expires_at,
    current: r.token_hash === tokenHash,
  })) });
});

usersRouter.delete('/me/devices/:id', (req, res, next) => {
  try {
    const prefix = String(req.params.id || '').replace(/[^a-f0-9]/gi, '').slice(0, 12);
    if (prefix.length < 8) throw new ValidationError('Устройство не найдено', 404);
    const row = db.prepare('SELECT token_hash FROM sessions WHERE user_id = ? AND token_hash LIKE ?')
      .get(req.user.id, prefix + '%');
    if (!row) throw new ValidationError('Устройство не найдено', 404);
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(row.token_hash);
    logAction(req.user, 'user:device_revoke', { req, target_type: 'device', target_id: prefix });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// Быстрое переключение между своими аккаунтами
usersRouter.get('/me/linked', (req, res) => {
  const rows = db.prepare(`
    SELECT u.* FROM account_links l JOIN users u ON u.id = l.linked_user_id
    WHERE l.user_id = ? AND u.is_banned = 0 ORDER BY u.id
  `).all(req.user.id);
  res.json({ accounts: rows.map((u) => publicUser(u, false, req.user)) });
});

usersRouter.post('/me/link', (req, res, next) => {
  try {
    const phone = normalizePhone(req.body.phone);
    if (!phone) throw new ValidationError('Укажите российский номер телефона');
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const target = db.prepare('SELECT * FROM users WHERE phone = ? AND is_ai = 0').get(phone);
    if (!target || !verifyPassword(password, target.password_hash)) {
      throw new ValidationError('Неверный номер или пароль аккаунта', 401);
    }
    if (target.id === req.user.id) throw new ValidationError('Это ваш текущий аккаунт');
    if (target.is_banned) throw new ValidationError('Этот аккаунт заблокирован', 403);
    db.prepare('INSERT OR IGNORE INTO account_links (user_id, linked_user_id, created_at) VALUES (?, ?, ?)')
      .run(req.user.id, target.id, new Date().toISOString());
    db.prepare('INSERT OR IGNORE INTO account_links (user_id, linked_user_id, created_at) VALUES (?, ?, ?)')
      .run(target.id, req.user.id, new Date().toISOString());
    logAction(req.user, 'user:link_account', { req, target_type: 'user', target_id: target.id });
    res.json({ ok: true, account: publicUser(target, false, req.user) });
  } catch (err) { next(err); }
});

usersRouter.post('/me/switch', (req, res, next) => {
  try {
    const id = toIntId(req.body.user_id, 'id аккаунта');
    const link = db.prepare('SELECT 1 FROM account_links WHERE user_id = ? AND linked_user_id = ?')
      .get(req.user.id, id);
    if (!link) throw new ValidationError('Этот аккаунт не связан с вашим', 403);
    const target = db.prepare('SELECT * FROM users WHERE id = ? AND is_banned = 0').get(id);
    if (!target) throw new ValidationError('Аккаунт не найден или заблокирован', 404);
    const token = createSession(target.id, req.headers['user-agent']);
    logAction(req.user, 'user:switch_account', { req, target_type: 'user', target_id: target.id });
    res.json({ token, user: publicUser(target, true, target) });
  } catch (err) { next(err); }
});

// Смена пароля
usersRouter.post('/me/password', (req, res, next) => {
  try {
    const current = typeof req.body.current_password === 'string' ? req.body.current_password : '';
    if (!verifyPassword(current, req.user.password_hash)) {
      throw new ValidationError('Текущий пароль указан неверно', 403);
    }
    const newPassword = validatePassword(req.body.new_password);
    if (newPassword === current) throw new ValidationError('Новый пароль должен отличаться от текущего');
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), req.user.id);
    revokeUserSessions(req.user.id, req.token);
    logAction(req.user, 'user:change_password', { req, target_type: 'user', target_id: req.user.id });
    res.json({ ok: true, message: 'Пароль изменён' });
  } catch (err) { next(err); }
});

// Смена номера телефона
usersRouter.post('/me/phone', (req, res, next) => {
  try {
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!verifyPassword(password, req.user.password_hash)) {
      throw new ValidationError('Пароль указан неверно', 403);
    }
    const phone = normalizePhone(req.body.new_phone);
    if (!phone) throw new ValidationError('Укажите российский номер телефона (+7 ...)');
    if (phone === req.user.phone) throw new ValidationError('Это уже ваш номер телефона');
    if (db.prepare('SELECT 1 FROM users WHERE phone = ? AND id != ?').get(phone, req.user.id)) {
      throw new ValidationError('Этот номер уже привязан к другому аккаунту', 409);
    }
    const [region, city, latitude, longitude] = regionFromPhone(phone);
    db.prepare('UPDATE users SET phone = ?, region = ?, city = ?, latitude = ?, longitude = ? WHERE id = ?')
      .run(phone, region, city, latitude, longitude, req.user.id);
    revokeUserSessions(req.user.id, req.token);
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    broadcastUser(row);
    logAction(req.user, 'user:change_phone', { req, target_type: 'user', target_id: req.user.id, details: { old_phone: req.user.phone, new_phone: phone } });
    res.json({ user: publicUser(row, true, row), region, city, message: 'Номер телефона изменён, регион обновлён по коду оператора' });
  } catch (err) { next(err); }
});

// Привязка почты
usersRouter.post('/me/email/request', (req, res, next) => {
  try {
    const email = normalizeEmailInput(req.body.email);
    if (email === req.user.email && req.user.email_verified) {
      throw new ValidationError('Эта почта уже привязана к вашему аккаунту');
    }
    const taken = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(email, req.user.id);
    if (taken) throw new ValidationError('Эта почта уже привязана к другому аккаунту', 409);
    issueCode(email, 'bind', req.user.id).then(({ code, delivery, demo }) => {
      res.json({
        ok: true, delivery, smtp: mailConfigured(), demo_code: demo ? code : undefined,
        message: mailConfigured() ? `Код отправлен на ${email}` : 'SMTP не настроен: код доступен в демо-режиме и в ящике владельца',
      });
    }).catch(next);
  } catch (err) { next(err); }
});

usersRouter.post('/me/email/verify', (req, res, next) => {
  try {
    const email = normalizeEmailInput(req.body.email);
    const taken = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(email, req.user.id);
    if (taken) throw new ValidationError('Эта почта уже привязана к другому аккаунту', 409);
    consumeCode(email, req.body.code, 'bind');
    db.prepare('UPDATE users SET email = ?, email_verified = 1 WHERE id = ?').run(email, req.user.id);
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    logAction(req.user, 'user:bind_email', { req, target_type: 'user', target_id: req.user.id, details: { email } });
    res.json({ user: publicUser(row, true, row), message: 'Почта привязана — теперь можно восстановить пароль' });
  } catch (err) { next(err); }
});

usersRouter.delete('/me/email', (req, res, next) => {
  try {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!verifyPassword(password, req.user.password_hash)) {
      throw new ValidationError('Пароль указан неверно', 403);
    }
    db.prepare('UPDATE users SET email = NULL, email_verified = 0 WHERE id = ?').run(req.user.id);
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json({ user: publicUser(row, true, row), ok: true });
  } catch (err) { next(err); }
});

usersRouter.post('/me/avatar', avatarUpload.single('avatar'), async (req, res, next) => {
  try {
    const saved = await saveUploadedFile(req.file);
    db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(saved.url, req.user.id);
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    broadcastUser(row);
    res.json({ user: publicUser(row, true, row) });
  } catch (err) { next(err); }
});

usersRouter.delete('/me/avatar', (req, res) => {
  db.prepare('UPDATE users SET avatar_url = NULL WHERE id = ?').run(req.user.id);
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  broadcastUser(row);
  res.json({ user: publicUser(row, true, row) });
});

// Поиск по ID, @username, имени и телефону
usersRouter.get('/search', (req, res) => {
  const raw = String(req.query.q || '').trim().replace(/^@/, '').slice(0, 64);
  if (raw.length < 1) return res.json({ users: [] });
  let rows = [];

  if (/^\d+$/.test(raw)) {
    const id = Number(raw);
    const byId = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').all(id);
    const phone = normalizePhone(raw);
    const byPhone = phone
      ? db.prepare('SELECT * FROM users WHERE phone = ? AND is_ai = 0').all(phone)
        .filter((u) => safeSettings(u.settings_json).show_phone === true)
      : [];
    rows = [...byId, ...byPhone.filter((u) => !byId.some((b) => b.id === u.id))];
  } else {
    const like = `%${raw}%`;
    rows = db.prepare(`
      SELECT * FROM users
      WHERE is_ai = 0 AND (username LIKE ? COLLATE NOCASE OR nickname LIKE ? COLLATE NOCASE
        OR first_name LIKE ? COLLATE NOCASE OR last_name LIKE ? COLLATE NOCASE)
      ORDER BY CASE WHEN username = ? COLLATE NOCASE THEN 0 WHEN username LIKE ? COLLATE NOCASE THEN 1 ELSE 2 END,
               id ASC
      LIMIT 40
    `).all(like, like, like, like, raw, `${raw}%`);
  }
  res.json({ users: rows.map((u) => userForViewer(u, req.user)) });
});

// Все подарки, полученные конкретным пользователем (для вкладки «Подарки» в его профиле)
usersRouter.get('/:id/gifts', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id пользователя');
    const user = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').get(id);
    if (!user) throw new ValidationError('Пользователь не найден', 404);
    if (id !== req.user.id && safeSettings(user.settings_json).show_gifts === false) {
      return res.json({ gifts: [], hidden: true });
    }
    const rows = db.prepare('SELECT * FROM gifts WHERE to_user_id = ? ORDER BY id DESC LIMIT 200').all(id);
    res.json({ gifts: rows.map((r) => serializeGift(r, req.user)) });
  } catch (err) { next(err); }
});

usersRouter.get('/by-id/:id', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'ID пользователя');
    const row = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').get(id);
    if (!row) throw new ValidationError('Пользователь с таким ID не найден', 404);
    res.json({ user: userForViewer(row, req.user), phone_formatted: row.phone && safeSettings(row.settings_json).show_phone === true ? formatPhone(row.phone) : null });
  } catch (err) { next(err); }
});

usersRouter.get('/:id', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id пользователя');
    const row = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').get(id);
    if (!row) throw new ValidationError('Пользователь не найден', 404);
    res.json({ user: userForViewer(row, req.user) });
  } catch (err) { next(err); }
});
