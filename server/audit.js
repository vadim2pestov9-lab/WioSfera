import { db, now } from './db.js';

// Журнал всех важных действий сохраняется в SQLite навсегда (не очищается при перезапуске).
export function logAction(actor, action, { target_type = null, target_id = null, details = null, req = null } = {}) {
  try {
    let ip = null;
    if (req) {
      ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim()
        || req.socket?.remoteAddress
        || req.ip
        || null;
    }
    db.prepare(`
      INSERT INTO action_logs
        (actor_id, actor_nickname, actor_username, action, target_type, target_id, details_json, ip, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      actor?.id ?? null,
      actor?.nickname ?? 'система',
      actor?.username ? '@' + actor.username : null,
      String(action).slice(0, 80),
      target_type ? String(target_type).slice(0, 40) : null,
      target_id !== null && target_id !== undefined ? String(target_id).slice(0, 80) : null,
      details ? JSON.stringify(details) : null,
      ip ? String(ip).slice(0, 80) : null,
      now(),
    );
  } catch (err) {
    console.error('[telega] audit error:', err);
  }
}

export function listLogs({ limit = 200, action = '', actor = '' } = {}) {
  const clauses = [];
  const params = [];
  if (action) { clauses.push('action LIKE ?'); params.push(`%${action}%`); }
  if (actor) { clauses.push('(actor_nickname LIKE ? OR actor_username LIKE ? OR CAST(actor_id AS TEXT) = ?)'); params.push(`%${actor}%`, `%${actor}%`, String(actor)); }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db.prepare(`
    SELECT * FROM action_logs ${where} ORDER BY id DESC LIMIT ?
  `).all(...params, Math.min(Math.max(Number(limit) || 200, 1), 2000));
  return rows.map((r) => ({
    id: r.id,
    actor_id: r.actor_id,
    actor_nickname: r.actor_nickname,
    actor_username: r.actor_username,
    action: r.action,
    target_type: r.target_type,
    target_id: r.target_id,
    details: r.details_json ? safeParse(r.details_json) : null,
    ip: r.ip,
    created_at: r.created_at,
  }));
}

function safeParse(json) {
  try { return JSON.parse(json); } catch { return json; }
}
