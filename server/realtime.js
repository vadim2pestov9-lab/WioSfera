import { WebSocketServer, WebSocket } from 'ws';
import { db } from './db.js';
import { userByToken } from './auth.js';
import { safeSettings } from './db.js';

const socketsByUser = new Map(); // userId -> Set<WebSocket>
const userBySocket = new Map();  // WebSocket -> userId

function send(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
}

export function sendToUser(userId, payload) {
  for (const ws of socketsByUser.get(userId) || []) send(ws, payload);
}

export function sendToChat(chatId, payload, excludeUserId = null) {
  const members = db.prepare('SELECT user_id FROM chat_members WHERE chat_id = ?').all(chatId);
  for (const { user_id } of members) {
    if (user_id === excludeUserId) continue;
    sendToUser(user_id, payload);
  }
}

export function broadcastAll(payload) {
  for (const sockets of socketsByUser.values()) {
    for (const ws of sockets) send(ws, payload);
  }
}

export function onlineUserIds() {
  return [...socketsByUser.keys()];
}

export function disconnectUser(userId) {
  for (const ws of socketsByUser.get(userId) || []) {
    try { ws.close(4003, 'banned'); } catch { /* ignore */ }
  }
  socketsByUser.delete(userId);
  broadcastAll({ type: 'presence', user_id: userId, online: false });
}

export function attachRealtime(httpServer) {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname !== '/ws') return socket.destroy();
    const token = url.searchParams.get('token');
    const user = userByToken(token);
    if (user?.is_banned) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      return socket.destroy();
    }
    if (!user) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      return socket.destroy();
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, user);
    });
  });

  wss.on('connection', (ws, user) => {
    const userId = user.id;
    const wasOnline = (socketsByUser.get(userId)?.size || 0) > 0;
    if (!socketsByUser.has(userId)) socketsByUser.set(userId, new Set());
    socketsByUser.get(userId).add(ws);
    userBySocket.set(ws, userId);

    send(ws, { type: 'ready', user_id: userId, online_user_ids: onlineUserIds() });
    if (!wasOnline) broadcastAll({ type: 'presence', user_id: userId, online: true });

    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(String(raw)); } catch { return; }
      if (msg?.type === 'typing') {
        const chatId = Number(msg.chat_id);
        if (!Number.isSafeInteger(chatId)) return;
        const member = db.prepare('SELECT 1 FROM chat_members WHERE chat_id = ? AND user_id = ?').get(chatId, userId);
        if (!member) return;
        sendToChat(chatId, {
          type: 'typing',
          chat_id: chatId,
          user_id: userId,
          active: !!msg.active,
        }, userId);
      } else if (msg?.type === 'ping') {
        send(ws, { type: 'pong' });
      } else if (String(msg?.type || '').startsWith('call:')) {
        const toId = Number(msg.to_user_id);
        if (!Number.isSafeInteger(toId) || toId === userId) return;
        const caller = db.prepare('SELECT settings_json FROM users WHERE id = ?').get(userId);
        const target = db.prepare('SELECT settings_json FROM users WHERE id = ?').get(toId);
        if (!target) return;
        const type = msg.type;
        if (type === 'call:invite' && (safeSettings(caller.settings_json).allow_calls === false || safeSettings(target.settings_json).allow_calls === false)) {
          send(ws, { type: 'call:denied', to_user_id: toId, reason: 'Звонки запрещены настройками конфиденциальности' });
          return;
        }
        sendToUser(toId, {
          type, from_user_id: userId, to_user_id: toId,
          chat_id: msg.chat_id || null, payload: msg.payload || null,
        });
      }
    });

    ws.on('close', () => {
      const set = socketsByUser.get(userId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          socketsByUser.delete(userId);
          broadcastAll({ type: 'presence', user_id: userId, online: false });
        }
      }
      userBySocket.delete(ws);
    });

    ws.on('error', () => {});
  });

  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.readyState === WebSocket.OPEN) {
        if (ws._alive === false) {
          ws.terminate();
          continue;
        }
        ws._alive = false;
        ws.ping();
      }
    }
  }, 30_000);
  wss.on('connection', (ws) => {
    ws._alive = true;
    ws.on('pong', () => { ws._alive = true; });
  });

  httpServer.on('close', () => clearInterval(heartbeat));
  return wss;
}
