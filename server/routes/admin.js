import { Router } from 'express';
import { db, publicUser, usernameTakenGlobal } from '../db.js';
import { hashPassword, requireAuth, revokeUserSessions } from '../auth.js';
import { normalizeUsername, toIntId, validatePassword, ValidationError } from '../validation.js';
import { listOutbox } from '../mailer.js';
import { logAction, listLogs } from '../audit.js';
import { createSession } from '../auth.js';
import { broadcastAll, disconnectUser } from '../realtime.js';

export const adminRouter = Router();
adminRouter.use(requireAuth);

function ownerOnly(req, _res, next) {
  if (!req.user.is_owner) return next(new ValidationError('Только владелец Telega имеет доступ к этому разделу', 403));
  next();
}

function canVerify(req, _res, next) {
  if (!req.user.is_owner && !req.user.can_verify) {
    return next(new ValidationError('Нет прав выдавать галочку верификации', 403));
  }
  next();
}

function moderatorOnly(req, _res, next) {
  if (!req.user.is_owner && !req.user.can_moderate) {
    return next(new ValidationError('Нет прав блокировать и удалять аккаунты', 403));
  }
  next();
}

adminRouter.get('/stats', anyAdmin, (_req, res) => {
  const count = (table) => db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c;
  res.json({
    users: count('users') - 1, // без ИИ-аккаунта id=0
    chats: count('chats'),
    messages: count('messages'),
    news: count('news_slides'),
    verified: db.prepare('SELECT COUNT(*) AS c FROM users WHERE is_verified = 1 AND is_ai = 0').get().c,
    mails: count('mail_outbox'),
  });
});

function anyAdmin(req, _res, next) {
  if (!req.user.is_owner && !(req.user.can_verify || req.user.can_moderate || req.user.can_impersonate)) {
    return next(new ValidationError('Нет административных прав', 403));
  }
  next();
}

adminRouter.get('/users', anyAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM users WHERE is_ai = 0 ORDER BY id ASC LIMIT 500').all();
  res.json({ users: rows.map((u) => ({ ...publicUser(u, true), phone: u.phone })) });
});

adminRouter.patch('/users/:id', canVerify, (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id пользователя');
    const target = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').get(id);
    if (!target) throw new ValidationError('Пользователь не найден', 404);
    const fields = [];
    const values = [];

    if (Object.hasOwn(req.body, 'username')) {
      const raw = req.body.username;
      let username = null;
      if (raw !== null && raw !== undefined && String(raw).trim() !== '') {
        username = normalizeUsername(String(raw), { owner: true });
        if (usernameTakenGlobal(username, id)) throw new ValidationError(`@${username} уже занят профилем или каналом`, 409);
      }
      fields.push('username = ?'); values.push(username);
    }

    for (const key of ['is_verified', 'can_verify', 'can_moderate', 'can_impersonate']) {
      if (Object.hasOwn(req.body, key)) {
        if (!req.user.is_owner && id === req.user.id) {
          throw new ValidationError('Нельзя выдавать права самому себе без прав владельца', 403);
        }
        fields.push(`${key} = ?`);
        values.push(req.body[key] ? 1 : 0);
      }
    }
    // Роли может менять только владелец
    if (Object.hasOwn(req.body, 'is_admin') || Object.hasOwn(req.body, 'is_creator') || Object.hasOwn(req.body, 'is_owner')) {
      if (!req.user.is_owner) throw new ValidationError('Роли может назначать только владелец', 403);
      for (const key of ['is_admin', 'is_creator', 'is_owner']) {
        if (Object.hasOwn(req.body, key)) {
          if (key === 'is_owner' && id === req.user.id) continue; // владелец не может снять себя
          fields.push(`${key} = ?`);
          values.push(req.body[key] ? 1 : 0);
        }
      }
    }
    if (!fields.length) throw new ValidationError('Нечего обновлять');
    values.push(id);
    db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...values);
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    const user = publicUser(row, false);
    broadcastAll({ type: 'user:updated', user });
    logAction(req.user, 'admin:update_user', { req, target_type: 'user', target_id: id, details: req.body });
    res.json({ user: publicUser(row, true), phone: row.phone });
  } catch (err) { next(err); }
});

adminRouter.post('/users/:id/reset-password', ownerOnly, (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id пользователя');
    const target = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').get(id);
    if (!target) throw new ValidationError('Пользователь не найден', 404);
    const password = validatePassword(req.body.new_password);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), id);
    revokeUserSessions(id);
    disconnectUser(id);
    logAction(req.user, 'admin:reset_password', { req, target_type: 'user', target_id: id });
    res.json({ ok: true, message: 'Пароль пользователя сброшен' });
  } catch (err) { next(err); }
});

adminRouter.post('/users/:id/diamonds', ownerOnly, (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id пользователя');
    const amount = Number(req.body.amount);
    if (!Number.isSafeInteger(amount) || amount < -100000 || amount > 100000) {
      throw new ValidationError('Укажите количество алмазов от -100000 до 100000');
    }
    const target = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').get(id);
    if (!target) throw new ValidationError('Пользователь не найден', 404);
    db.prepare('UPDATE users SET diamonds = MAX(0, diamonds + ?) WHERE id = ?').run(amount, id);
    const row = db.prepare('SELECT diamonds, spent_diamonds, level FROM users WHERE id = ?').get(id);
    logAction(req.user, 'admin:diamonds', { req, target_type: 'user', target_id: id, details: { amount } });
    res.json({ ok: true, balance: row });
  } catch (err) { next(err); }
});

adminRouter.post('/users/:id/ban', moderatorOnly, (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id пользователя');
    const target = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').get(id);
    if (!target) throw new ValidationError('Пользователь не найден', 404);
    if (id === req.user.id || target.is_owner) throw new ValidationError('Владельца нельзя заблокировать', 403);
    const reason = String(req.body.reason || '').trim().slice(0, 240);
    db.prepare('UPDATE users SET is_banned = 1, ban_reason = ?, banned_at = ? WHERE id = ?')
      .run(reason, new Date().toISOString(), id);
    revokeUserSessions(id);
    disconnectUser(id);
    broadcastAll({ type: 'user:banned', user_id: id });
    logAction(req.user, 'admin:ban', { req, target_type: 'user', target_id: id, details: { reason, nickname: target.nickname, phone: target.phone } });
    res.json({ ok: true, message: `Пользователь ID ${id} заблокирован` });
  } catch (err) { next(err); }
});

adminRouter.post('/users/:id/unban', moderatorOnly, (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id пользователя');
    const target = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').get(id);
    if (!target) throw new ValidationError('Пользователь не найден', 404);
    db.prepare("UPDATE users SET is_banned = 0, ban_reason = '', banned_at = NULL WHERE id = ?").run(id);
    broadcastAll({ type: 'user:updated', user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)) });
    logAction(req.user, 'admin:unban', { req, target_type: 'user', target_id: id, details: { nickname: target.nickname, phone: target.phone } });
    res.json({ ok: true, message: `Пользователь ID ${id} разблокирован` });
  } catch (err) { next(err); }
});

adminRouter.delete('/users/:id', moderatorOnly, (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id пользователя');
    const target = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').get(id);
    if (!target) throw new ValidationError('Пользователь не найден', 404);
    if (id === req.user.id || target.is_owner) throw new ValidationError('Нельзя удалить профиль владельца', 403);
    if (target.is_creator && !db.prepare('SELECT 1 FROM users WHERE is_creator = 1 AND id != ?').get(id)) {
      throw new ValidationError('Нельзя удалить единственного создателя новостей', 403);
    }
    revokeUserSessions(id);
    disconnectUser(id);
    // Удаляем личные сообщения пользователя, чтобы в чужих чатах не осталось пустых «призраков»
    db.prepare('DELETE FROM messages WHERE sender_id = ?').run(id);
    db.prepare('DELETE FROM chats WHERE system_key IN (?, ?)').run(`support:${id}`, `saved:${id}`);
    // direct_key хранится как «min:max»
    const directChats = db.prepare("SELECT id, direct_key FROM chats WHERE type = 'direct' AND direct_key IS NOT NULL").all();
    for (const c of directChats) {
      const parts = String(c.direct_key).split(':').map(Number);
      if (parts.includes(id)) db.prepare('DELETE FROM chats WHERE id = ?').run(c.id);
    }
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    broadcastAll({ type: 'user:deleted', user_id: id });
    logAction(req.user, 'admin:delete_user', { req, target_type: 'user', target_id: id, details: { nickname: target.nickname, phone: target.phone, username: target.username } });
    res.json({ ok: true, message: `Профиль ID ${id} удалён` });
  } catch (err) { next(err); }
});

// Вход в любой аккаунт без пароля и согласия пользователя (абсолютное право владельца / доверенного администратора)
adminRouter.post('/impersonate', (req, res, next) => {
  try {
    if (!req.user.is_owner && !req.user.can_impersonate) {
      throw new ValidationError('Нет права переключаться на аккаунты', 403);
    }
    const id = toIntId(req.body.user_id, 'id пользователя');
    if (id === 0) throw new ValidationError('Нельзя войти в сервисный аккаунт ИИ', 403);
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    if (!target) throw new ValidationError('Пользователь не найден', 404);
    if (target.is_owner && !req.user.is_owner) throw new ValidationError('Нельзя входить в аккаунт владельца', 403);
    if (!req.user.is_owner && (target.is_admin || target.is_owner)) {
      throw new ValidationError('Доверенный администратор не может входить в аккаунты других администраторов', 403);
    }
    const token = createSession(target.id, `${req.headers['user-agent'] || ''} [impersonated by ${req.user.id}]`);
    logAction(req.user, 'admin:impersonate', {
      req, target_type: 'user', target_id: target.id,
      details: { nickname: target.nickname, phone: target.phone, username: target.username, without_consent: true },
    });
    res.json({ token, user: publicUser(target, true), impersonated: true });
  } catch (err) { next(err); }
});

adminRouter.get('/logs', ownerOnly, (req, res) => {
  res.json({ logs: listLogs({ limit: req.query.limit, action: String(req.query.action || ''), actor: String(req.query.actor || '') }) });
});

adminRouter.get('/outbox', ownerOnly, (req, res) => {
  res.json({ mails: listOutbox(req.query.limit), smtp: !!process.env.SMTP_HOST });
});
