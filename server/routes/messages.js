import { Router } from 'express';
import { createSystemMessage, db, getChatMember, isChatAdmin, now, publicUser, safeSettings } from '../db.js';
import { aiAnswer } from '../ai.js';
import { requireAuth } from '../auth.js';
import { normalizeText, toIntId, ValidationError } from '../validation.js';
import { serializeMessage } from '../serializers.js';
import { CHANNEL_PAID_REACTIONS, FREE_REACTIONS } from '../catalog.js';
import { chargeDiamonds, refundDiamonds } from '../economy.js';
import { sendToChat, sendToUser } from '../realtime.js';
import { logAction } from '../audit.js';

export const messagesRouter = Router();
messagesRouter.use(requireAuth);

function mustBeMember(chatId, user) {
  const chat = db.prepare('SELECT * FROM chats WHERE id = ?').get(chatId);
  if (!chat) throw new ValidationError('Чат не найден', 404);
  const member = getChatMember(chatId, user.id);
  if (!member) {
    if (!user.is_owner && !user.is_admin) throw new ValidationError('Вы не участник этого чата', 403);
    return { chat, member: { role: user.is_owner ? 'owner' : 'admin' } };
  }
  return { chat, member };
}

messagesRouter.get('/chats/:id/messages', (req, res, next) => {
  try {
    const chatId = toIntId(req.params.id, 'id чата');
    mustBeMember(chatId, req.user);
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
    const before = req.query.before ? toIntId(req.query.before, 'before') : Number.MAX_SAFE_INTEGER;
    const rows = db.prepare(`
      SELECT * FROM messages
      WHERE chat_id = ? AND id < ?
      ORDER BY id DESC LIMIT ?
    `).all(chatId, before, limit);
    res.json({ messages: rows.reverse().map(serializeMessage) });
  } catch (err) { next(err); }
});

messagesRouter.post('/chats/:id/messages', (req, res, next) => {
  try {
    const chatId = toIntId(req.params.id, 'id чата');
    const { chat, member } = mustBeMember(chatId, req.user);
    if (chat.type === 'channel' && !isChatAdmin(member, req.user)) {
      throw new ValidationError('Писать в канал могут только администраторы', 403);
    }
    if (chat.type === 'channel' && db.prepare('SELECT 1 FROM channel_bans WHERE chat_id = ? AND user_id = ?').get(chatId, req.user.id)) {
      throw new ValidationError('Вы заблокированы в этом канале', 403);
    }

    const text = normalizeText(req.body.text ?? '');
    const attachmentUrl = req.body.attachment_url ? String(req.body.attachment_url).slice(0, 300) : null;
    if (attachmentUrl && !attachmentUrl.startsWith('/uploads/')) {
      throw new ValidationError('Некорректная ссылка на вложение');
    }
    let replyToId = null;
    if (req.body.reply_to_id) {
      replyToId = toIntId(req.body.reply_to_id, 'id сообщения');
      const reply = db.prepare('SELECT id FROM messages WHERE id = ? AND chat_id = ?').get(replyToId, chatId);
      if (!reply) throw new ValidationError('Ответ на сообщение не найден', 404);
    }

    let attachmentName = null;
    let attachmentMime = null;
    if (attachmentUrl) {
      const file = db.prepare('SELECT name, mime FROM uploaded_files WHERE url = ?').get(attachmentUrl);
      attachmentName = file?.name || null;
      attachmentMime = file?.mime || null;
    }

    // Голосовые сообщения: получатель может запретить их отправку себе
    if (attachmentMime && /^audio\//i.test(attachmentMime) && chat.type === 'direct') {
      const otherId = db.prepare('SELECT user_id FROM chat_members WHERE chat_id = ? AND user_id != ?').get(chatId, req.user.id)?.user_id;
      if (otherId) {
        const other = db.prepare('SELECT settings_json FROM users WHERE id = ?').get(otherId);
        if (other && safeSettings(other.settings_json).allow_voice === false) {
          throw new ValidationError('Этот пользователь запретил отправлять ему голосовые сообщения', 403);
        }
      }
    }

    // Пересылка сообщения из другого чата
    let forwardedFrom = null;
    let forwardedFromId = null;
    let finalText = text;
    let finalAttachment = attachmentUrl;
    let finalName = attachmentName;
    let finalMime = attachmentMime;
    if (req.body.forward_from_id) {
      const srcId = toIntId(req.body.forward_from_id, 'id пересылаемого сообщения');
      const src = db.prepare('SELECT * FROM messages WHERE id = ? AND deleted_at IS NULL').get(srcId);
      if (!src || !getChatMember(src.chat_id, req.user.id) && !req.user.is_owner && !req.user.is_admin) {
        throw new ValidationError('Пересылаемое сообщение недоступно', 404);
      }
      const srcChat = db.prepare('SELECT * FROM chats WHERE id = ?').get(src.chat_id);
      if (src.sender_id) {
        const author = db.prepare('SELECT nickname, settings_json FROM users WHERE id = ?').get(src.sender_id);
        if (author && safeSettings(author.settings_json).allow_forward === false) {
          throw new ValidationError('Автор запретил пересылать свои сообщения', 403);
        }
        forwardedFrom = author?.nickname || 'Пользователь';
        forwardedFromId = src.sender_id;
      } else {
        forwardedFrom = srcChat?.title || 'Система';
      }
      finalText = finalText || src.text || '';
      finalAttachment = finalAttachment || src.attachment_url;
      finalName = finalName || src.attachment_name;
      finalMime = finalMime || src.attachment_mime;
      if (!finalText.trim() && !finalAttachment) throw new ValidationError('Нечего пересылать');
    }
    if (!finalText.trim() && !finalAttachment) throw new ValidationError('Введите сообщение или прикрепите файл');

    const ts = now();
    const info = db.prepare(`
      INSERT INTO messages (chat_id, sender_id, text, attachment_url, attachment_name, attachment_mime,
        reply_to_id, forwarded_from_name, forwarded_from_user_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(chatId, req.user.id, finalText, finalAttachment, finalName, finalMime, replyToId, forwardedFrom, forwardedFromId, ts);
    db.prepare('UPDATE chats SET updated_at = ? WHERE id = ?').run(ts, chatId);
    db.prepare('UPDATE chat_members SET last_read_message_id = MAX(last_read_message_id, ?) WHERE chat_id = ? AND user_id = ?')
      .run(info.lastInsertRowid, chatId, req.user.id);

    const message = serializeMessage(db.prepare('SELECT * FROM messages WHERE id = ?').get(info.lastInsertRowid), req.user.id);
    sendToChat(chatId, { type: 'message:new', message });
    res.status(201).json({ message });

    // Обязательный чат поддержки: ИИ отвечает на сообщение пользователя
    if (chat.system_key === `support:${req.user.id}`) {
      setTimeout(() => triggerAiReply(chatId, req.user, text), 300).unref?.();
    }
  } catch (err) { next(err); }
});

async function triggerAiReply(chatId, user, question) {
  try {
    sendToChat(chatId, { type: 'typing', chat_id: chatId, user_id: 0, active: true });
    const answer = await aiAnswer(user, question);
    const row = createSystemMessage(chatId, answer.text, { sender_id: 0, quick_replies: answer.quick_replies });
    db.prepare('UPDATE chats SET updated_at = ? WHERE id = ?').run(now(), chatId);
    sendToChat(chatId, { type: 'message:new', message: serializeMessage(row) });
  } catch (err) {
    console.error('[telega] ai reply error:', err);
  } finally {
    sendToChat(chatId, { type: 'typing', chat_id: chatId, user_id: 0, active: false });
  }
}

messagesRouter.patch('/messages/:id', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id сообщения');
    const row = db.prepare('SELECT * FROM messages WHERE id = ? AND deleted_at IS NULL').get(id);
    if (!row) throw new ValidationError('Сообщение не найдено', 404);
    if (row.sender_id !== req.user.id) throw new ValidationError('Редактировать можно только свои сообщения', 403);
    const text = normalizeText(req.body.text ?? '');
    if (!text.trim() && !row.attachment_url) throw new ValidationError('Сообщение не может быть пустым');
    const ts = now();
    db.prepare('UPDATE messages SET text = ?, edited_at = ? WHERE id = ?').run(text, ts, id);
    const message = serializeMessage(db.prepare('SELECT * FROM messages WHERE id = ?').get(id), req.user.id);
    sendToChat(row.chat_id, { type: 'message:edit', message });
    res.json({ message });
  } catch (err) { next(err); }
});

messagesRouter.delete('/messages/:id', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id сообщения');
    const row = db.prepare('SELECT * FROM messages WHERE id = ? AND deleted_at IS NULL').get(id);
    if (!row) throw new ValidationError('Сообщение не найдено', 404);
    const member = getChatMember(row.chat_id, req.user.id)
      || (req.user.is_owner ? { role: 'owner' } : req.user.is_admin ? { role: 'admin' } : null);
    if (!member || (row.sender_id !== req.user.id && !isChatAdmin(member, req.user))) {
      throw new ValidationError('Удалить сообщение может автор или администратор', 403);
    }
    const ts = now();
    db.prepare(`
      UPDATE messages SET text = '', attachment_url = NULL, attachment_name = NULL,
        attachment_mime = NULL, deleted_at = ? WHERE id = ?
    `).run(ts, id);
    const message = serializeMessage(db.prepare('SELECT * FROM messages WHERE id = ?').get(id), req.user.id);
    sendToChat(row.chat_id, { type: 'message:delete', message });
    logAction(req.user, 'message:delete', { req, target_type: 'message', target_id: id, details: { chat_id: row.chat_id, author_id: row.sender_id } });
    res.json({ message });
  } catch (err) { next(err); }
});

// Реакции на любые сообщения: в чатах бесплатные, в каналах есть платные за алмазы
messagesRouter.post('/messages/:id/react', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id сообщения');
    const row = db.prepare('SELECT * FROM messages WHERE id = ? AND deleted_at IS NULL').get(id);
    if (!row) throw new ValidationError('Сообщение не найдено', 404);
    mustBeMember(row.chat_id, req.user);
    const chat = db.prepare('SELECT type, owner_id FROM chats WHERE id = ?').get(row.chat_id);
    const emoji = String(req.body.emoji || '').trim().slice(0, 8);
    const paid = chat.type === 'channel'
      ? CHANNEL_PAID_REACTIONS.find((r) => r.emoji === emoji)
      : null;
    const free = FREE_REACTIONS.includes(emoji);
    if (!free && !paid) throw new ValidationError('Недоступная реакция');
    const cost = paid ? paid.cost : 0;

    const existing = db.prepare('SELECT * FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?')
      .get(id, req.user.id, emoji);
    if (existing) {
      if (existing.cost > 0) throw new ValidationError('Реакцию за алмазы нельзя отменить — алмаз остаётся на сообщении навсегда');
      db.prepare('DELETE FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?')
        .run(id, req.user.id, emoji);
      refundDiamonds(req.user, existing.cost);
    } else {
      if (cost > 0) {
        chargeDiamonds(req.user, cost);
        // Алмаз передаётся владельцу канала и остаётся на сообщении навсегда
        if (chat.owner_id) {
          db.prepare('UPDATE users SET diamonds = diamonds + ? WHERE id = ?').run(cost, chat.owner_id);
          const owner = db.prepare('SELECT * FROM users WHERE id = ?').get(chat.owner_id);
          if (owner) sendToUser(owner.id, { type: 'user:updated', user: publicUser(owner, false, owner) });
          logAction(req.user, 'reaction:diamond', {
            req, target_type: 'message', target_id: id,
            details: { emoji, cost, channel_owner_id: chat.owner_id, chat_id: row.chat_id },
          });
        }
      }
      db.prepare('INSERT INTO message_reactions (message_id, user_id, emoji, cost, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(id, req.user.id, emoji, cost, now());
    }
    const message = serializeMessage(db.prepare('SELECT * FROM messages WHERE id = ?').get(id), req.user.id);
    sendToChat(row.chat_id, { type: 'reaction:update', message_id: id, reactions: message.reactions });
    const fresh = db.prepare('SELECT diamonds, spent_diamonds, level FROM users WHERE id = ?').get(req.user.id);
    res.json({ reactions: message.reactions, balance: fresh, added: !existing });
  } catch (err) { next(err); }
});

// Закрепление своего сообщения собеседнику (в личном чате) или админом в группе/канале
messagesRouter.post('/messages/:id/pin', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id сообщения');
    const row = db.prepare('SELECT * FROM messages WHERE id = ? AND deleted_at IS NULL').get(id);
    if (!row) throw new ValidationError('Сообщение не найдено', 404);
    const { chat, member } = mustBeMember(row.chat_id, req.user);
    if (chat.type === 'direct') {
      if (row.sender_id !== req.user.id && !req.user.is_owner) {
        throw new ValidationError('В личном чате можно закрепить только своё сообщение', 403);
      }
    } else if (!isChatAdmin(member, req.user)) {
      throw new ValidationError('Закреплять сообщения могут только администраторы', 403);
    }
    db.prepare('UPDATE chats SET pinned_message_id = ?, updated_at = ? WHERE id = ?').run(id, now(), chat.id);
    const pinned = serializeMessage(row, req.user.id);
    sendToChat(chat.id, { type: 'pin:update', chat_id: chat.id, pinned_message: pinned });
    res.json({ ok: true, pinned_message: pinned });
  } catch (err) { next(err); }
});

messagesRouter.delete('/chats/:id/pin', (req, res, next) => {
  try {
    const chatId = toIntId(req.params.id, 'id чата');
    const { chat, member } = mustBeMember(chatId, req.user);
    if (chat.type === 'direct' && chat.pinned_message_id) {
      const pinned = db.prepare('SELECT sender_id FROM messages WHERE id = ?').get(chat.pinned_message_id);
      if (pinned?.sender_id !== req.user.id && !req.user.is_owner) {
        throw new ValidationError('Открепить можно только своё закреплённое сообщение', 403);
      }
    } else if (!chat.pinned_message_id && !isChatAdmin(member, req.user)) {
      throw new ValidationError('Недостаточно прав', 403);
    } else if (chat.type !== 'direct' && !isChatAdmin(member, req.user)) {
      throw new ValidationError('Недостаточно прав', 403);
    }
    db.prepare('UPDATE chats SET pinned_message_id = NULL, updated_at = ? WHERE id = ?').run(now(), chatId);
    sendToChat(chatId, { type: 'pin:update', chat_id: chatId, pinned_message: null });
    res.json({ ok: true });
  } catch (err) { next(err); }
});
