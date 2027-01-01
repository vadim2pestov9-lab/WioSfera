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

giftsRouter.get('/catalog', (_req, res) => {
  res.json({
    gifts: GIFTS,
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
    rows = db.prepare('SELECT * FROM gifts WHERE to_user_id = ? ORDER BY id DESC LIMIT 200').all(req.user.id);
  } else if (dir === 'out') {
    rows = db.prepare('SELECT * FROM gifts WHERE from_user_id = ? ORDER BY id DESC LIMIT 200').all(req.user.id);
  } else {
    rows = db.prepare('SELECT * FROM gifts WHERE from_user_id = ? OR to_user_id = ? ORDER BY id DESC LIMIT 200')
      .all(req.user.id, req.user.id);
  }
  res.json({ gifts: rows.map((r) => serializeGift(r, req.user)) });
});

function deliverGift(sender, toId, giftKey, cost, note, text) {
  const target = db.prepare('SELECT * FROM users WHERE id = ? AND is_ai = 0').get(toId);
  if (!target) throw new ValidationError('Получатель не найден', 404);
  if (toId === sender.id) throw new ValidationError('Нельзя отправить подарок самому себе');
  if (target.is_banned) throw new ValidationError('Этот аккаунт заблокирован', 403);

  const fresh = db.prepare('SELECT * FROM users WHERE id = ?').get(sender.id);
  chargeDiamonds(fresh, cost);

  const ts = now();
  // Личный чат между дарителем и получателем (или существующий)
  const directKey = [sender.id, toId].sort((a, b) => a - b).join(':');
  let chat = db.prepare('SELECT * FROM chats WHERE direct_key = ?').get(directKey);
  if (!chat) {
    const info = db.prepare(`INSERT INTO chats (type, direct_key, created_at, updated_at) VALUES ('direct', ?, ?, ?)`)
      .run(directKey, ts, ts);
    chat = db.prepare('SELECT * FROM chats WHERE id = ?').get(info.lastInsertRowid);
    addMember(chat.id, sender.id, 'member');
    addMember(chat.id, toId, 'member');
  }

  const giftInfo = db.prepare(`
    INSERT INTO gifts (from_user_id, to_user_id, gift_key, cost, text, chat_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(sender.id, toId, giftKey, cost, note, chat.id, ts);

  const msgInfo = db.prepare(`
    INSERT INTO messages (chat_id, sender_id, text, gift_key, gift_cost, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(chat.id, sender.id, text, giftKey, cost, ts);
  db.prepare('UPDATE gifts SET message_id = ? WHERE id = ?').run(msgInfo.lastInsertRowid, giftInfo.lastInsertRowid);
  db.prepare('UPDATE chats SET updated_at = ? WHERE id = ?').run(ts, chat.id);

  // При дарении алмазов они зачисляются получателю на баланс
  if (giftKey === 'diamonds') {
    db.prepare('UPDATE users SET diamonds = diamonds + ? WHERE id = ?').run(cost, toId);
  }

  const message = serializeMessage(db.prepare('SELECT * FROM messages WHERE id = ?').get(msgInfo.lastInsertRowid), sender);
  const giftRow = serializeGift(db.prepare('SELECT * FROM gifts WHERE id = ?').get(giftInfo.lastInsertRowid), sender);
  const updatedSender = db.prepare('SELECT diamonds, spent_diamonds, level FROM users WHERE id = ?').get(sender.id);
  const updatedRecipient = publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(toId), false);

  sendToChat(chat.id, { type: 'message:new', message });
  sendToUser(toId, { type: 'chat:new', chat: serializeChat(chat, toId) });
  sendToUser(sender.id, { type: 'chat:new', chat: serializeChat(chat, sender.id) });
  sendToUser(toId, { type: 'gift:new', gift: giftRow });
  sendToUser(sender.id, { type: 'gift:new', gift: giftRow });
  sendToUser(toId, { type: 'user:updated', user: updatedRecipient });

  return { gift: giftRow, message, balance: updatedSender, chat };
}

giftsRouter.post('/', (req, res, next) => {
  try {
    const toId = toIntId(req.body.to_user_id, 'id получателя');
    const gift = giftByKey(String(req.body.gift_key || ''));
    if (!gift) throw new ValidationError('Подарок не найден');
    const note = normalizeBio(req.body.text || '').slice(0, 240);
    const target = db.prepare('SELECT nickname FROM users WHERE id = ?').get(toId);
    const text = `${gift.emoji} Подарок для ${target?.nickname || 'пользователя'}: ${gift.title} (${gift.cost} 💎)` + (note ? `\n${note}` : '');
    const result = deliverGift(req.user, toId, gift.key, gift.cost, note, text);
    logAction(req.user, 'gift:send', { req, target_type: 'user', target_id: toId, details: { gift_key: gift.key, cost: gift.cost } });
    res.status(201).json(result);
  } catch (err) { next(err); }
});

// Подарить алмазы со своего баланса (с подтверждением)
giftsRouter.post('/diamonds', (req, res, next) => {
  try {
    const toId = toIntId(req.body.to_user_id, 'id получателя');
    const amount = Number(req.body.amount);
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100_000) {
      throw new ValidationError('Укажите количество алмазов от 1 до 100000');
    }
    if (req.body.confirm !== true) throw new ValidationError('Подтвердите отправку алмазов');
    const note = normalizeBio(req.body.text || '').slice(0, 240);
    const target = db.prepare('SELECT nickname FROM users WHERE id = ?').get(toId);
    const text = `💎 Подарок для ${target?.nickname || 'пользователя'}: ${amount} алмазов` + (note ? `\n${note}` : '');
    const result = deliverGift(req.user, toId, 'diamonds', amount, note, text);
    logAction(req.user, 'gift:diamonds', { req, target_type: 'user', target_id: toId, details: { amount, note } });
    res.status(201).json(result);
  } catch (err) { next(err); }
});
