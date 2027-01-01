import crypto from 'node:crypto';
import { db, now, publicUser } from './db.js';
import { config } from './config.js';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const derived = crypto.scryptSync(password, parts[1], 64);
  const expected = Buffer.from(parts[2], 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSession(userId, userAgent = '') {
  const token = crypto.randomBytes(32).toString('hex');
  const created = now();
  const expires = new Date(Date.now() + config.sessionDays * 86400_000).toISOString();
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)'
  ).run(hashToken(token), userId, created, expires, String(userAgent).slice(0, 200));
  return token;
}

export function userByToken(token) {
  if (!token || typeof token !== 'string') return null;
  const row = db.prepare(`
    SELECT u.* FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `).get(hashToken(token), now());
  return row || null;
}

export function deleteSession(token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
}

export function revokeUserSessions(userId, exceptToken = null) {
  if (exceptToken) {
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?')
      .run(userId, hashToken(exceptToken));
  } else {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  }
}

export function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

export function requireAuth(req, res, next) {
  const token = extractToken(req);
  const user = userByToken(token);
  if (!user) return res.status(401).json({ error: 'Необходимо войти в аккаунт' });
  if (user.is_banned) {
    return res.status(403).json({ error: `Аккаунт заблокирован администратором${user.ban_reason ? ': ' + user.ban_reason : ''}` });
  }
  req.user = user;
  req.token = token;
  next();
}

// Простой ограничитель частоты запросов для авторизации (в памяти процесса)
const attempts = new Map();
export function authRateLimit(max = 20, windowMs = 60_000) {
  return (req, res, next) => {
    const key = req.ip || 'unknown';
    const ts = Date.now();
    const list = (attempts.get(key) || []).filter((t) => ts - t < windowMs);
    if (list.length >= max) {
      return res.status(429).json({ error: 'Слишком много попыток. Подождите минуту.' });
    }
    list.push(ts);
    attempts.set(key, list);
    next();
  };
}

export function requireOwner(req, res, next) {
  if (!req.user?.is_owner) return res.status(403).json({ error: 'Только владелец Telega имеет доступ к этому разделу' });
  next();
}

export function sessionPayload(user, token) {
  return { token, user: publicUser(user, true, user) };
}
