import { Router } from 'express';
import { addMember, createSystemMessage, db, ensureMandatoryChats, getChatMember, isChatAdmin, isPrivileged, now, usernameTakenGlobal } from '../db.js';
import { requireAuth } from '../auth.js';
import { normalizeBio, normalizeTitle, normalizeUsername, toIntId, ValidationError } from '../validation.js';
import { getChatListMembers, listChatsForUser, serializeChat, serializeMessage } from '../serializers.js';
import { makeUploader, saveUploadedFile } from '../upload.js';
import { sendToChat, sendToUser } from '../realtime.js';
import { safeSettings } from '../db.js';
import { logAction } from '../audit.js';

export const chatsRouter = Router();
chatsRouter.use(requireAuth);

const avatarUpload = makeUploader({ imagesOnly: true, maxBytes: 5 * 1024 * 1024 });

function mustBeMember(chatId, user) {
  const chat = db.prepare('SELECT * FROM chats WHERE id = ?').get(chatId);
  if (!chat) throw new ValidationError('Чат не найден', 404);
  const member = getChatMember(chatId, user.id);
  if (!member) {
    if (!isPrivileged(user)) throw new ValidationError('Вы не участник этого чата', 403);
    return { chat, member: { role: user.is_owner ? 'owner' : 'admin' } };
  }
  return { chat, member };
}

function mustBeAdmin(chatId, user) {
  const { chat, member } = mustBeMember(chatId, user);
  if (!isChatAdmin(member, user)) throw new ValidationError('Недостаточно прав', 403);
  return { chat, member };
}

function requireNotSystem(chat, what = 'изменить') {
  if (chat.system_key) throw new ValidationError(`Нельзя ${what} обязательный чат`, 403);
}

chatsRouter.get('/', (req, res) => {
  res.json({ chats: listChatsForUser(req.user.id) });
});

chatsRouter.post('/support', (req, res) => {
  const { support } = ensureMandatoryChats(req.user);
  res.json({ chat: serializeChat(support, req.user.id) });
});

chatsRouter.post('/saved', (req, res) => {
  const { saved } = ensureMandatoryChats(req.user);
  res.json({ chat: serializeChat(saved, req.user.id) });
});

chatsRouter.post('/direct', (req, res, next) => {
  try {
    const targetId = toIntId(req.body.user_id, 'id пользователя');
    if (targetId === req.user.id) throw new ValidationError('Для личных заметок используйте «Избранное»');
    const target = db.prepare('SELECT id FROM users WHERE id = ? AND is_ai = 0').get(targetId);
    if (!target) throw new ValidationError('Пользователь не найден', 404);

    const directKey = [req.user.id, targetId].sort((a, b) => a - b).join(':');
    let chat = db.prepare('SELECT * FROM chats WHERE direct_key = ?').get(directKey);
    if (!chat) {
      const ts = now();
      const info = db.prepare(`
        INSERT INTO chats (type, title, description, owner_id, direct_key, created_at, updated_at)
        VALUES ('direct', NULL, '', NULL, ?, ?, ?)
      `).run(directKey, ts, ts);
      chat = db.prepare('SELECT * FROM chats WHERE id = ?').get(info.lastInsertRowid);
      addMember(chat.id, req.user.id, 'member');
      addMember(chat.id, targetId, 'member');
      sendToUser(targetId, { type: 'chat:new', chat: serializeChat(chat, targetId) });
    }
    res.status(201).json({ chat: serializeChat(chat, req.user.id) });
  } catch (err) { next(err); }
});

chatsRouter.post('/group', (req, res, next) => {
  try {
    const title = normalizeTitle(req.body.title, 'Название группы');
    const description = normalizeBio(req.body.description);
    const ids = Array.isArray(req.body.member_ids)
      ? [...new Set(req.body.member_ids.map((x) => toIntId(x, 'id участника')))] : [];
    if (ids.length > 100) throw new ValidationError('Максимум 100 участников при создании');
    if (ids.includes(req.user.id)) throw new ValidationError('Вы уже будете создателем группы');
    const found = db.prepare(`SELECT id FROM users WHERE is_ai = 0 AND id IN (${ids.map(() => '?').join(',') || 'NULL'})`).all(...ids);
    if (found.length !== ids.length) throw new ValidationError('Некоторые пользователи не найдены', 404);

    const ts = now();
    const info = db.prepare(`
      INSERT INTO chats (type, title, description, owner_id, created_at, updated_at)
      VALUES ('group', ?, ?, ?, ?, ?)
    `).run(title, description, req.user.id, ts, ts);
    const chat = db.prepare('SELECT * FROM chats WHERE id = ?').get(info.lastInsertRowid);
    addMember(chat.id, req.user.id, 'owner');
    for (const id of ids) {
      addMember(chat.id, id, 'member');
      sendToUser(id, { type: 'chat:new', chat: serializeChat(chat, id) });
    }
    createSystemMessage(chat.id, `${req.user.nickname} создал(а) группу «${title}»`);
    res.status(201).json({ chat: serializeChat(chat, req.user.id), members: getChatListMembers(chat.id) });
  } catch (err) { next(err); }
});

chatsRouter.post('/channel', (req, res, next) => {
  try {
    const ownedChannels = db.prepare("SELECT COUNT(*) AS c FROM chats WHERE type = 'channel' AND owner_id = ? AND system_key IS NULL").get(req.user.id).c;
    if (ownedChannels >= 3 && !req.user.is_owner) {
      throw new ValidationError('Можно создать не более 3 каналов на один аккаунт');
    }
    const title = normalizeTitle(req.body.title, 'Название канала');
    const description = normalizeBio(req.body.description);
    const username = normalizeUsername(req.body.username, { owner: !!req.user.is_owner });
    if (username && usernameTakenGlobal(username)) {
      throw new ValidationError(`@${username} уже занят профилем или каналом`, 409);
    }
    const ts = now();
    const info = db.prepare(`
      INSERT INTO chats (type, title, username, description, owner_id, created_at, updated_at)
      VALUES ('channel', ?, ?, ?, ?, ?, ?)
    `).run(title, username, description, req.user.id, ts, ts);
    const chat = db.prepare('SELECT * FROM chats WHERE id = ?').get(info.lastInsertRowid);
    addMember(chat.id, req.user.id, 'owner');
    createSystemMessage(chat.id, `Канал «${title}» создан`);
    res.status(201).json({ chat: serializeChat(chat, req.user.id), members: getChatListMembers(chat.id) });
  } catch (err) { next(err); }
});

// Поиск каналов по @username / названию (единый поиск с профилями)
chatsRouter.get('/search', (req, res) => {
  const raw = String(req.query.q || '').trim().replace(/^@/, '').slice(0, 64);
  if (!raw) return res.json({ chats: [] });
  const like = `%${raw}%`;
  const rows = db.prepare(`
    SELECT * FROM chats WHERE type = 'channel' AND (username LIKE ? COLLATE NOCASE OR title LIKE ? COLLATE NOCASE)
    ORDER BY CASE WHEN username = ? COLLATE NOCASE THEN 0 ELSE 1 END, id ASC LIMIT 30
  `).all(like, like, raw);
  res.json({ chats: rows.map((c) => serializeChat(c, req.user.id)) });
});

// Переход в канал по @username из профиля пользователя или поиска
chatsRouter.get('/by-channel/:username', (req, res, next) => {
  try {
    const username = normalizeUsername(req.params.username);
    const chat = db.prepare("SELECT * FROM chats WHERE type = 'channel' AND username = ?").get(username);
    if (!chat) throw new ValidationError('Канал не найден', 404);
    if (db.prepare('SELECT 1 FROM channel_bans WHERE chat_id = ? AND user_id = ?').get(chat.id, req.user.id)) {
      throw new ValidationError('Вы заблокированы в этом канале', 403);
    }
    addMember(chat.id, req.user.id, 'subscriber');
    res.json({ chat: serializeChat(chat, req.user.id) });
  } catch (err) { next(err); }
});

function mustOwnChannel(chatId, user) {
  const chat = db.prepare('SELECT * FROM chats WHERE id = ? AND type = ?').get(chatId, 'channel');
  if (!chat) throw new ValidationError('Канал не найден', 404);
  const member = getChatMember(chatId, user.id);
  if (!user.is_owner && member?.role !== 'owner') throw new ValidationError('Настройки канала доступны только владельцу', 403);
  return chat;
}

// Статистика канала
chatsRouter.get('/:id/stats', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id канала');
    mustOwnChannel(id, req.user);
    const subscribers = db.prepare("SELECT COUNT(*) AS c FROM chat_members WHERE chat_id = ? AND role = 'subscriber'").get(id).c;
    const admins = db.prepare("SELECT COUNT(*) AS c FROM chat_members WHERE chat_id = ? AND role IN ('owner','admin')").get(id).c;
    const posts = db.prepare('SELECT COUNT(*) AS c FROM messages WHERE chat_id = ? AND sender_id IS NOT NULL AND deleted_at IS NULL').get(id).c;
    const reactions = db.prepare('SELECT COUNT(*) AS c FROM message_reactions mr JOIN messages m ON m.id = mr.message_id WHERE m.chat_id = ?').get(id).c;
    const paidReactions = db.prepare('SELECT COALESCE(SUM(mr.cost), 0) AS s FROM message_reactions mr JOIN messages m ON m.id = mr.message_id WHERE m.chat_id = ?').get(id).s;
    const bans = db.prepare('SELECT COUNT(*) AS c FROM channel_bans WHERE chat_id = ?').get(id).c;
    res.json({ subscribers, admins, posts, reactions, paid_reactions: paidReactions, bans });
  } catch (err) { next(err); }
});

// Недавние действия в канале
chatsRouter.get('/:id/actions', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id канала');
    mustOwnChannel(id, req.user);
    const rows = db.prepare(`
      SELECT * FROM action_logs
      WHERE (target_type = 'chat' AND target_id = ?) OR action LIKE 'channel:%'
      ORDER BY id DESC LIMIT 60
    `).all(String(id));
    res.json({ actions: rows.map((r) => ({
      id: r.id, actor_nickname: r.actor_nickname, actor_id: r.actor_id,
      action: r.action, details: r.details_json ? JSON.parse(r.details_json) : null, created_at: r.created_at,
    })) });
  } catch (err) { next(err); }
});

// Чёрный список канала
chatsRouter.get('/:id/bans', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id канала');
    mustOwnChannel(id, req.user);
    const rows = db.prepare(`
      SELECT b.*, u.nickname, u.username, u.first_name, u.last_name FROM channel_bans b
      JOIN users u ON u.id = b.user_id WHERE b.chat_id = ? ORDER BY b.id DESC
    `).all(id);
    res.json({ bans: rows });
  } catch (err) { next(err); }
});

chatsRouter.post('/:id/bans', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id канала');
    const chat = mustOwnChannel(id, req.user);
    const userId = toIntId(req.body.user_id, 'id пользователя');
    const target = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').get(userId);
    if (!target) throw new ValidationError('Пользователь не найден', 404);
    if (userId === chat.owner_id) throw new ValidationError('Владельца канала нельзя заблокировать', 403);
    const reason = String(req.body.reason || '').trim().slice(0, 240);
    db.prepare('INSERT OR REPLACE INTO channel_bans (chat_id, user_id, reason, created_at) VALUES (?, ?, ?, ?)')
      .run(id, userId, reason, now());
    db.prepare('DELETE FROM chat_members WHERE chat_id = ? AND user_id = ?').run(id, userId);
    sendToUser(userId, { type: 'chat:deleted', chat_id: id });
    logAction(req.user, 'channel:ban', { req, target_type: 'chat', target_id: id, details: { user_id: userId, nickname: target.nickname, reason } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

chatsRouter.delete('/:id/bans/:userId', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id канала');
    mustOwnChannel(id, req.user);
    const userId = toIntId(req.params.userId, 'id пользователя');
    db.prepare('DELETE FROM channel_bans WHERE chat_id = ? AND user_id = ?').run(id, userId);
    logAction(req.user, 'channel:unban', { req, target_type: 'chat', target_id: id, details: { user_id: userId } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// Назначение / снятие администратора канала или группы
chatsRouter.patch('/:id/members/:userId', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id чата');
    const userId = toIntId(req.params.userId, 'id пользователя');
    const { chat } = mustBeMember(id, req.user);
    requireNotSystem(chat, 'менять роли');
    const me = getChatMember(id, req.user.id);
    if (!req.user.is_owner && me?.role !== 'owner') throw new ValidationError('Только владелец назначает администраторов', 403);
    const target = getChatMember(id, userId);
    if (!target) throw new ValidationError('Участник не найден', 404);
    if (target.role === 'owner') throw new ValidationError('Роль владельца нельзя менять', 403);
    const role = req.body.role === 'admin' ? 'admin' : (chat.type === 'channel' ? 'subscriber' : 'member');
    db.prepare('UPDATE chat_members SET role = ? WHERE chat_id = ? AND user_id = ?').run(role, id, userId);
    sendToChat(id, { type: 'chat:update', chat: serializeChat(chat, req.user.id) });
    logAction(req.user, 'channel:role', { req, target_type: 'chat', target_id: id, details: { user_id: userId, role } });
    res.json({ ok: true, members: getChatListMembers(id) });
  } catch (err) { next(err); }
});

chatsRouter.get('/:id', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id чата');
    const { chat } = mustBeMember(id, req.user);
    res.json({ chat: serializeChat(chat, req.user.id), members: getChatListMembers(id) });
  } catch (err) { next(err); }
});

chatsRouter.post('/:id/favorite', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id чата');
    mustBeMember(id, req.user);
    const exists = db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND chat_id = ?').get(req.user.id, id);
    if (exists) {
      db.prepare('DELETE FROM favorites WHERE user_id = ? AND chat_id = ?').run(req.user.id, id);
    } else {
      db.prepare('INSERT INTO favorites (user_id, chat_id, created_at) VALUES (?, ?, ?)').run(req.user.id, id, now());
    }
    res.json({ is_favorite: !exists });
  } catch (err) { next(err); }
});

chatsRouter.patch('/:id', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id чата');
    const { chat, member } = mustBeMember(id, req.user);
    requireNotSystem(chat, 'изменить');
    if (chat.type === 'direct') throw new ValidationError('Личный чат нельзя переименовать');
    if (!isChatAdmin(member, req.user)) throw new ValidationError('Недостаточно прав', 403);

    const fields = [];
    const values = [];
    if (Object.hasOwn(req.body, 'title')) {
      fields.push('title = ?');
      values.push(normalizeTitle(req.body.title, 'Название'));
    }
    if (Object.hasOwn(req.body, 'description')) {
      fields.push('description = ?');
      values.push(normalizeBio(req.body.description));
    }
    if (Object.hasOwn(req.body, 'username')) {
      if (member.role !== 'owner' && !req.user.is_owner) throw new ValidationError('Только владелец может менять @username чата', 403);
      const raw = req.body.username;
      let username = null;
      if (raw !== null && raw !== undefined && String(raw).trim() !== '') {
        username = normalizeUsername(String(raw), { owner: !!req.user.is_owner });
        if (usernameTakenGlobal(username)) throw new ValidationError(`@${username} уже занят профилем или каналом`, 409);
      }
      fields.push('username = ?');
      values.push(username);
    }
    if (!fields.length) throw new ValidationError('Нечего обновлять');
    fields.push('updated_at = ?');
    values.push(now(), id);
    db.prepare(`UPDATE chats SET ${fields.join(', ')} WHERE id = ?`).run(...values);

    const updated = db.prepare('SELECT * FROM chats WHERE id = ?').get(id);
    sendToChat(id, { type: 'chat:update', chat: serializeChat(updated, req.user.id) });
    res.json({ chat: serializeChat(updated, req.user.id) });
  } catch (err) { next(err); }
});

chatsRouter.post('/:id/avatar', avatarUpload.single('avatar'), async (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id чата');
    const { chat } = mustBeAdmin(id, req.user);
    requireNotSystem(chat, 'менять аватарку');
    const saved = await saveUploadedFile(req.file);
    db.prepare('UPDATE chats SET avatar_url = ?, updated_at = ? WHERE id = ?').run(saved.url, now(), id);
    const updated = db.prepare('SELECT * FROM chats WHERE id = ?').get(id);
    sendToChat(id, { type: 'chat:update', chat: serializeChat(updated, req.user.id) });
    res.json({ chat: serializeChat(updated, req.user.id) });
  } catch (err) { next(err); }
});

chatsRouter.delete('/:id/avatar', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id чата');
    const { chat } = mustBeAdmin(id, req.user);
    requireNotSystem(chat, 'менять аватарку');
    db.prepare('UPDATE chats SET avatar_url = NULL, updated_at = ? WHERE id = ?').run(now(), id);
    const updated = db.prepare('SELECT * FROM chats WHERE id = ?').get(id);
    sendToChat(id, { type: 'chat:update', chat: serializeChat(updated, req.user.id) });
    res.json({ chat: serializeChat(updated, req.user.id) });
  } catch (err) { next(err); }
});

chatsRouter.post('/:id/members', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id чата');
    const { chat, member } = mustBeMember(id, req.user);
    requireNotSystem(chat, 'добавлять участников');
    if (chat.type === 'direct') throw new ValidationError('В личный чат нельзя добавить участников');
    if (!isChatAdmin(member, req.user)) throw new ValidationError('Недостаточно прав', 403);

    const userId = toIntId(req.body.user_id, 'id пользователя');
    const target = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').get(userId);
    if (!target) throw new ValidationError('Пользователь не найден', 404);
    if (getChatMember(id, userId)) throw new ValidationError('Уже участник', 409);
    if (db.prepare('SELECT 1 FROM channel_bans WHERE chat_id = ? AND user_id = ?').get(id, userId)) {
      throw new ValidationError('Пользователь заблокирован в этом канале', 403);
    }
    if (chat.type === 'channel' && safeSettings(target.settings_json).allow_invites === false && userId !== req.user.id) {
      throw new ValidationError('Этот пользователь запретил добавлять себя в каналы и группы', 403);
    }

    let role = chat.type === 'channel' ? 'subscriber' : 'member';
    if (req.body.role === 'admin' && member.role === 'owner') role = 'admin';

    addMember(id, userId, role);
    const systemText = chat.type === 'channel'
      ? `${req.user.nickname} добавил(а) подписчика ${target.nickname}`
      : `${req.user.nickname} добавил(а) ${target.nickname}`;
    const sysMsg = createSystemMessage(id, systemText);
    const updatedChat = db.prepare('SELECT * FROM chats WHERE id = ?').get(id);
    sendToUser(userId, { type: 'chat:new', chat: serializeChat(updatedChat, userId) });
    sendToChat(id, { type: 'message:new', message: serializeMessage(sysMsg) }, userId);
    sendToChat(id, { type: 'chat:update', chat: serializeChat(updatedChat, req.user.id) });
    res.status(201).json({ chat: serializeChat(updatedChat, req.user.id), members: getChatListMembers(id) });
  } catch (err) { next(err); }
});

chatsRouter.delete('/:id/members/:userId', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id чата');
    const targetId = toIntId(req.params.userId, 'id участника');
    const { chat, member } = mustBeMember(id, req.user);
    requireNotSystem(chat, 'покидать или удалять участников');
    const target = getChatMember(id, targetId);
    if (!target) throw new ValidationError('Участник не найден', 404);
    if (target.role === 'owner' && !req.user.is_owner) throw new ValidationError('Владельца нельзя удалить', 403);
    const isSelf = targetId === req.user.id;
    if (!isSelf && !isChatAdmin(member, req.user)) throw new ValidationError('Недостаточно прав', 403);
    if (chat.type === 'direct') throw new ValidationError('Нельзя выйти из личного чата');

    db.prepare('DELETE FROM chat_members WHERE chat_id = ? AND user_id = ?').run(id, targetId);
    const removedName = db.prepare('SELECT nickname FROM users WHERE id = ?').get(targetId)?.nickname || 'участника';
    const sysMsg = createSystemMessage(id, isSelf
      ? `${req.user.nickname} покинул(а) чат`
      : `${req.user.nickname} удалил(а) ${removedName}`);
    sendToChat(id, { type: 'message:new', message: serializeMessage(sysMsg) });
    sendToUser(targetId, { type: 'chat:deleted', chat_id: id });
    sendToChat(id, { type: 'chat:update', chat: serializeChat(chat, req.user.id) }, targetId);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

chatsRouter.post('/:id/read', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id чата');
    const { member } = mustBeMember(id, req.user);
    const maxId = db.prepare('SELECT COALESCE(MAX(id), 0) AS m FROM messages WHERE chat_id = ?').get(id).m;
    const requested = req.body.message_id ? toIntId(req.body.message_id, 'id сообщения') : maxId;
    const value = Math.min(Math.max(member.last_read_message_id, requested), maxId);
    db.prepare('UPDATE chat_members SET last_read_message_id = ? WHERE chat_id = ? AND user_id = ?')
      .run(value, id, req.user.id);
    sendToChat(id, { type: 'read', chat_id: id, user_id: req.user.id, message_id: value });
    res.json({ ok: true, last_read_message_id: value });
  } catch (err) { next(err); }
});

// Удалить чат только для себя (как в Telegram), обязательные чаты трогать нельзя
chatsRouter.delete('/:id/for-me', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id чата');
    const { chat } = mustBeMember(id, req.user);
    requireNotSystem(chat, 'удалить');
    db.prepare('DELETE FROM chat_members WHERE chat_id = ? AND user_id = ?').run(id, req.user.id);
    db.prepare('DELETE FROM favorites WHERE chat_id = ? AND user_id = ?').run(id, req.user.id);
    if (chat.type === 'direct') {
      const left = db.prepare('SELECT COUNT(*) AS c FROM chat_members WHERE chat_id = ?').get(id).c;
      if (left === 0) db.prepare('DELETE FROM chats WHERE id = ?').run(id);
    }
    sendToChat(id, { type: 'chat:deleted', chat_id: id }, req.user.id);
    logAction(req.user, 'chat:delete_for_me', { req, target_type: 'chat', target_id: id, details: { title: chat.title } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

chatsRouter.delete('/:id', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id чата');
    const { chat, member } = mustBeMember(id, req.user);
    requireNotSystem(chat, 'удалить');
    if (member.role !== 'owner' && !req.user.is_owner) throw new ValidationError('Удалить чат может только владелец', 403);
    const memberIds = db.prepare('SELECT user_id FROM chat_members WHERE chat_id = ?').all(id).map((r) => r.user_id);
    db.prepare('DELETE FROM chats WHERE id = ?').run(id);
    for (const uid of memberIds) sendToUser(uid, { type: 'chat:deleted', chat_id: id });
    logAction(req.user, 'chat:delete', { req, target_type: 'chat', target_id: id, details: { title: chat.title, type: chat.type } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});
