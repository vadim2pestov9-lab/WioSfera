import { Router } from 'express';
import { addMember, db, now, publicUser } from '../db.js';
import { requireAuth } from '../auth.js';
import { normalizeBio, toIntId, ValidationError } from '../validation.js';
import { CHANNEL_PAID_REACTIONS, FREE_REACTIONS, giftByKey, GIFTS, LEVEL_THRESHOLDS, nextLevelSpent } from '../catalog.js';
import { balance, chargeDiamonds } from '../economy.js';
import { serializeChat, serializeGift, serializeMessage } from '../serializers.js';
import { sendToChat, sendToUser } from '../realtime.js';
import { logAction } from '../audit.js';

export const giftsRouter = Router();
giftsRouter.use(requireAuth);

function limitedRemaining(key) {
  const item = giftByKey(key);
  if (!item?.limited) return null;
  const used = db.prepare('SELECT COUNT(*) AS c FROM gifts WHERE gift_key = ?').get(key).c;
  return Math.max(0, item.limit - used);
}

giftsRouter.get('/catalog', (_req, res) => {
  res.json({
    gifts: GIFTS.map((g) => ({ ...g, remaining: g.limited ? limitedRemaining(g.key) : undefined })),
    free_reactions: FREE_REACTIONS,
    channel_paid_reactions: CHANNEL_PAID_REACTIONS,
    level_thresholds: LEVEL_THRESHOLDS,
  });
});

giftsRouter.get('/balance', (req, res) => {
  const b = balance(req.user);
  res.json({
    diamonds: req.user.is_owner ? -1 : req.user.diamonds,
    unlimited: !!req.user.is_owner,
    spent_diamonds: req.user.spent_diamonds,
    level: req.user.level,
    next_level_spent: nextLevelSpent(req.user.level),
  });
});

giftsRouter.get('/', (req, res) => {
  const dir = String(req.query.direction || '');
  let rows;
  if (dir === 'in') {
    rows = db.prepare('SELECT * FROM gifts WHERE to_user_id = ? OR to_chat_id IN (SELECT chat_id FROM chat_members WHERE user_id = ?) ORDER BY id DESC LIMIT 200')
      .all(req.user.id, req.user.id);
  } else if (dir === 'out') {
    rows = db.prepare('SELECT * FROM gifts WHERE from_user_id = ? ORDER BY id DESC LIMIT 200').all(req.user.id);
  } else {
    rows = db.prepare('SELECT * FROM gifts WHERE from_user_id = ? OR to_user_id = ? OR to_chat_id IN (SELECT chat_id FROM chat_members WHERE user_id = ?) ORDER BY id DESC LIMIT 200')
      .all(req.user.id, req.user.id, req.user.id);
  }
  res.json({ gifts: rows.map((r) => serializeGift(r, req.user)) });
});

function resolveTarget(sender, body) {
  if (body.to_chat_id) {
    const chatId = toIntId(body.to_chat_id, 'id канала');
    const chat = db.prepare("SELECT * FROM chats WHERE id = ? AND type = 'channel'").get(chatId);
    if (!chat) throw new ValidationError('Канал не найден', 404);
    if (db.prepare('SELECT 1 FROM channel_bans WHERE chat_id = ? AND user_id = ?').get(chatId, sender.id)) {
      throw new ValidationError('Вы заблокированы в этом канале', 403);
    }
    if (!getChatMemberSafe(chatId, sender.id)) addMember(chatId, sender.id, 'subscriber');
    return { chat, toUserId: null };
  }
  const toId = toIntId(body.to_user_id, 'id получателя');
  const target = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').get(toId);
  if (!target) throw new ValidationError('Получатель не найден', 404);
  if (toId === sender.id) throw new ValidationError('Нельзя отправить подарок самому себе');
  if (target.is_banned) throw new ValidationError('Этот аккаунт заблокирован', 403);
  const directKey = [sender.id, toId].sort((a, b) => a - b).join(':');
  let chat = db.prepare('SELECT * FROM chats WHERE direct_key = ?').get(directKey);
  if (!chat) {
    const ts = now();
    const info = db.prepare(`INSERT INTO chats (type, direct_key, created_at, updated_at) VALUES ('direct', ?, ?, ?)`)
      .run(directKey, ts, ts);
    chat = db.prepare('SELECT * FROM chats WHERE id = ?').get(info.lastInsertRowid);
    addMember(chat.id, sender.id, 'member');
    addMember(chat.id, toId, 'member');
  }
  return { chat, toUserId: toId, targetUser: target };
}

function getChatMemberSafe(chatId, userId) {
  return db.prepare('SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ?').get(chatId, userId);
}

function deliverGift(sender, body, { giftKey, cost, title, isDiamonds, note }) {
  if (giftKey === 'watch_limited' && limitedRemaining('watch_limited') === 0) {
    throw new ValidationError('Лимитированные часы закончились: выпущено все 500 штук');
  }
  const { chat, toUserId, targetUser } = resolveTarget(sender, body);
  const fresh = db.prepare('SELECT * FROM users WHERE id = ?').get(sender.id);
  chargeDiamonds(fresh, cost);

  const ts = now();
  const recipientName = toUserId ? (targetUser.nickname || 'пользователя') : (chat.title || 'канал');
  const text = isDiamonds
    ? `💎 Подарок для ${recipientName}: ${cost} алмазов` + (note ? `\n${note}` : '')
    : `${giftKey === 'watch_limited' ? '⌚ Лимитированные часы' : '🎁 Подарок'} для ${recipientName}: ${title} (${cost} 💎)` + (note ? `\n${note}` : '');

  const giftInfo = db.prepare(`
    INSERT INTO gifts (from_user_id, to_user_id, to_chat_id, gift_key, cost, text, chat_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(sender.id, toUserId, toUserId ? null : chat.id, giftKey, cost, note, chat.id, ts);

  const msgInfo = db.prepare(`
    INSERT INTO messages (chat_id, sender_id, text, gift_key, gift_cost, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(chat.id, sender.id, text, giftKey, cost, ts);
  db.prepare('UPDATE gifts SET message_id = ? WHERE id = ?').run(msgInfo.lastInsertRowid, giftInfo.lastInsertRowid);
  db.prepare('UPDATE chats SET updated_at = ? WHERE id = ?').run(ts, chat.id);

  // При дарении алмазов они зачисляются получателю (пользователю или владельцу канала)
  const creditUserId = toUserId || chat.owner_id;
  if (isDiamonds && creditUserId) {
    db.prepare('UPDATE users SET diamonds = diamonds + ? WHERE id = ?').run(cost, creditUserId);
    const credited = db.prepare('SELECT * FROM users WHERE id = ?').get(creditUserId);
    if (credited) sendToUser(creditUserId, { type: 'user:updated', user: publicUser(credited, false, credited) });
  }

  const message = serializeMessage(db.prepare('SELECT * FROM messages WHERE id = ?').get(msgInfo.lastInsertRowid), sender.id);
  const giftRow = serializeGift(db.prepare('SELECT * FROM gifts WHERE id = ?').get(giftInfo.lastInsertRowid), sender);
  const updatedSender = db.prepare('SELECT diamonds, spent_diamonds, level FROM users WHERE id = ?').get(sender.id);

  sendToChat(chat.id, { type: 'message:new', message });
  if (toUserId) sendToUser(toUserId, { type: 'chat:new', chat: serializeChat(chat, toUserId) });
  sendToUser(sender.id, { type: 'chat:new', chat: serializeChat(chat, sender.id) });
  sendToUser(sender.id, { type: 'gift:new', gift: giftRow });
  if (toUserId) sendToUser(toUserId, { type: 'gift:new', gift: giftRow });

  return { gift: giftRow, message, balance: updatedSender, chat };
}

giftsRouter.post('/', (req, res, next) => {
  try {
    const gift = giftByKey(String(req.body.gift_key || ''));
    if (!gift) throw new ValidationError('Подарок не найден');
    const note = normalizeBio(req.body.text || '').slice(0, 240);
    const result = deliverGift(req.user, req.body, { giftKey: gift.key, cost: gift.cost, title: gift.title, isDiamonds: false, note });
    logAction(req.user, 'gift:send', {
      req, target_type: result.gift.to_chat_id ? 'chat' : 'user',
      target_id: result.gift.to_chat_id || result.gift.to_user_id,
      details: { gift_key: gift.key, cost: gift.cost },
    });
    res.status(201).json(result);
  } catch (err) { next(err); }
});

// Подарить алмазы со своего баланса (с подтверждением)
giftsRouter.post('/diamonds', (req, res, next) => {
  try {
    const amount = Number(req.body.amount);
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100_000) {
      throw new ValidationError('Укажите количество алмазов от 1 до 100000');
    }
    if (req.body.confirm !== true) throw new ValidationError('Подтвердите отправку алмазов');
    const note = normalizeBio(req.body.text || '').slice(0, 240);
    const result = deliverGift(req.user, req.body, { giftKey: 'diamonds', cost: amount, title: `${amount} алмазов`, isDiamonds: true, note });
    logAction(req.user, 'gift:diamonds', {
      req, target_type: result.gift.to_chat_id ? 'chat' : 'user',
      target_id: result.gift.to_chat_id || result.gift.to_user_id,
      details: { amount, note },
    });
    res.status(201).json(result);
  } catch (err) { next(err); }
});
