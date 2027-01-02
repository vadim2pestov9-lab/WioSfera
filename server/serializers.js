import { db, publicUser, safeSettings } from './db.js';

function quickReplies(json) {
  try { return json ? JSON.parse(json) : null; } catch { return null; }
}

export function serializeMessage(row, viewerId = null) {
  if (!row) return null;
  let replyTo = null;
  if (row.reply_to_id) {
    const reply = db.prepare(`
      SELECT m.id, m.sender_id, m.text, m.deleted_at, u.nickname, u.username
      FROM messages m LEFT JOIN users u ON u.id = m.sender_id
      WHERE m.id = ?
    `).get(row.reply_to_id);
    if (reply) {
      replyTo = {
        id: reply.id,
        sender_id: reply.sender_id,
        sender_name: reply.nickname || 'Удалённый пользователь',
        text: reply.deleted_at ? 'Сообщение удалено' : reply.text.slice(0, 160),
      };
    }
  }
  const viewer = viewerId ? db.prepare('SELECT * FROM users WHERE id = ?').get(viewerId) : null;
  const reactionRows = db.prepare('SELECT emoji, user_id, cost FROM message_reactions WHERE message_id = ? ORDER BY created_at').all(row.id);
  const grouped = new Map();
  for (const r of reactionRows) {
    if (!grouped.has(r.emoji)) grouped.set(r.emoji, { emoji: r.emoji, count: 0, total_cost: 0, user_ids: [] });
    const g = grouped.get(r.emoji);
    g.count++;
    g.total_cost += r.cost;
    g.user_ids.push(r.user_id);
  }
  const reactions = [...grouped.values()];
  return {
    id: row.id,
    chat_id: row.chat_id,
    sender_id: row.sender_id,
    sender: row.sender_id !== null
      ? publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(row.sender_id), viewerId === row.sender_id, viewer)
      : null,
    text: row.deleted_at ? '' : row.text,
    attachment_url: row.deleted_at ? null : row.attachment_url,
    attachment_name: row.deleted_at ? null : row.attachment_name,
    attachment_mime: row.deleted_at ? null : row.attachment_mime,
    reply_to: row.deleted_at ? null : replyTo,
    quick_replies: row.deleted_at ? null : quickReplies(row.quick_replies),
    reactions: row.deleted_at ? [] : reactions,
    forwarded_from_name: row.deleted_at ? null : row.forwarded_from_name,
    forwarded_from_user_id: row.deleted_at ? null : row.forwarded_from_user_id,
    gift_key: row.deleted_at ? null : row.gift_key,
    gift_cost: row.deleted_at ? null : row.gift_cost,
    edited_at: row.edited_at,
    deleted_at: row.deleted_at,
    created_at: row.created_at,
  };
}

export function serializeChat(chat, userId) {
  if (!chat) return null;
  const viewer = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  const member = db.prepare('SELECT * FROM chat_members WHERE chat_id = ? AND user_id = ?').get(chat.id, userId);
  const membersCount = db.prepare('SELECT COUNT(*) AS c FROM chat_members WHERE chat_id = ?').get(chat.id).c;
  const lastMessage = db.prepare(`
    SELECT * FROM messages WHERE chat_id = ? AND deleted_at IS NULL ORDER BY id DESC LIMIT 1
  `).get(chat.id);
  const unreadCount = db.prepare(`
    SELECT COUNT(*) AS c FROM messages
    WHERE chat_id = ? AND sender_id != ? AND id > ? AND deleted_at IS NULL
  `).get(chat.id, userId, member ? member.last_read_message_id : 0).c;
  const othersRead = db.prepare(`
    SELECT COALESCE(MAX(last_read_message_id), 0) AS m
    FROM chat_members WHERE chat_id = ? AND user_id != ?
  `).get(chat.id, userId).m;
  const isFavorite = !!db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND chat_id = ?').get(userId, chat.id);

  let directUser = null;
  if (chat.type === 'direct' && !chat.system_key) {
    const other = db.prepare(`
      SELECT u.* FROM chat_members cm JOIN users u ON u.id = cm.user_id
      WHERE cm.chat_id = ? AND cm.user_id != ? LIMIT 1
    `).get(chat.id, userId);
    directUser = publicUser(other, false, viewer);
  }

  let displayTitle = chat.title;
  if (chat.system_key?.startsWith('support:')) displayTitle = 'Поддержка Telega (ИИ)';
  else if (chat.system_key?.startsWith('saved:')) displayTitle = 'Избранное';
  else if (chat.type === 'direct') displayTitle = directUser?.nickname || 'Пользователь';

  return {
    id: chat.id,
    type: chat.type,
    title: chat.title,
    display_title: displayTitle,
    username: chat.username,
    description: chat.description,
    avatar_url: chat.avatar_url,
    direct_user: directUser,
    owner_id: chat.owner_id,
    system_key: chat.system_key,
    is_system: !!chat.system_key,
    is_favorite: isFavorite,
    role: member ? member.role : (viewer?.is_owner ? 'owner' : viewer?.is_admin ? 'admin' : null),
    members_count: membersCount,
    last_message: serializeMessage(lastMessage),
    pinned_message: chat.pinned_message_id
      ? serializeMessage(db.prepare('SELECT * FROM messages WHERE id = ? AND deleted_at IS NULL').get(chat.pinned_message_id))
      : null,
    unread_count: unreadCount,
    last_read_message_id: member ? member.last_read_message_id : 0,
    others_read_message_id: othersRead,
    created_at: chat.created_at,
    updated_at: chat.updated_at,
  };
}

export function listChatsForUser(userId) {
  // Сначала обязательные чаты (избранное/поддержка), затем остальные по последнему сообщению
  const rows = db.prepare(`
    SELECT c.* FROM chats c
    JOIN chat_members cm ON cm.chat_id = c.id
    WHERE cm.user_id = ?
    ORDER BY CASE WHEN EXISTS (SELECT 1 FROM favorites f WHERE f.chat_id = c.id AND f.user_id = ?) THEN 0 ELSE 1 END,
             CASE WHEN c.system_key IS NOT NULL THEN 0 ELSE 1 END,
             COALESCE((SELECT MAX(id) FROM messages m WHERE m.chat_id = c.id), c.id) DESC
  `).all(userId, userId);
  return rows.map((c) => serializeChat(c, userId));
}

export function getChatListMembers(chatId) {
  return db.prepare(`
    SELECT u.id, u.username, u.nickname, u.first_name, u.last_name, u.avatar_url, cm.role, cm.joined_at
    FROM chat_members cm JOIN users u ON u.id = cm.user_id
    WHERE cm.chat_id = ?
    ORDER BY CASE cm.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, u.nickname COLLATE NOCASE
  `).all(chatId);
}

export function serializeNewsSlide(row, userId) {
  if (!row) return null;
  const likes = db.prepare('SELECT COUNT(*) AS c FROM news_likes WHERE slide_id = ?').get(row.id).c;
  const liked = !!db.prepare('SELECT 1 FROM news_likes WHERE slide_id = ? AND user_id = ?').get(row.id, userId);
  return {
    id: row.id,
    title: row.title,
    text: row.text,
    image_url: row.image_url,
    accent: row.accent,
    created_at: row.created_at,
    likes,
    liked,
    author: row.creator_nickname || db.prepare('SELECT nickname FROM users WHERE id = ?').get(row.creator_id)?.nickname || 'Создатель Telega',
  };
}

export function publicSettings(row) {
  return safeSettings(row.settings_json);
}

export function serializeStory(row, viewer = null) {
  if (!row) return null;
  const views = db.prepare('SELECT COUNT(*) AS c FROM story_views WHERE story_id = ?').get(row.id).c;
  const viewed = !!db.prepare('SELECT 1 FROM story_views WHERE story_id = ? AND user_id = ?').get(row.id, row.viewer_id ?? -1);
  return {
    id: row.id,
    user_id: row.user_id,
    author: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(row.user_id), false, viewer),
    text: row.text,
    image_url: row.image_url,
    accent: row.accent,
    views,
    viewed,
    created_at: row.created_at,
    expires_at: row.expires_at,
  };
}

export function serializeGift(row, viewer = null) {
  if (!row) return null;
  return {
    id: row.id,
    from_user_id: row.from_user_id,
    to_user_id: row.to_user_id,
    to_chat_id: row.to_chat_id || null,
    from: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(row.from_user_id), false, viewer),
    to: row.to_user_id ? publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(row.to_user_id), false, viewer) : null,
    to_chat: row.to_chat_id ? (() => { const c = db.prepare('SELECT id, title, username, type FROM chats WHERE id = ?').get(row.to_chat_id); return c ? { id: c.id, title: c.title, username: c.username, type: c.type } : null; })() : null,
    gift_key: row.gift_key,
    cost: row.cost,
    text: row.text,
    chat_id: row.chat_id,
    message_id: row.message_id,
    created_at: row.created_at,
  };
}
