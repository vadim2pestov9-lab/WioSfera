import { Router } from 'express';
import { db, now } from '../db.js';
import { requireAuth } from '../auth.js';
import { normalizeBio, toIntId, ValidationError } from '../validation.js';
import { makeUploader, saveUploadedFile } from '../upload.js';
import { serializeStory } from '../serializers.js';
import { broadcastAll, sendToUser } from '../realtime.js';
import { logAction } from '../audit.js';

export const storiesRouter = Router();
storiesRouter.use(requireAuth);

const imageUpload = makeUploader({ imagesOnly: true, maxBytes: 5 * 1024 * 1024 });
const STORY_HOURS = 24;
const ACCENTS = ['#2aabee', '#e84855', '#1f8a70', '#f2a93b', '#8b5cf6', '#e05a8a'];

function storyById(id, viewerId) {
  const row = db.prepare('SELECT *, ? AS viewer_id FROM stories WHERE id = ?').get(viewerId, id);
  return serializeStory(row);
}

storiesRouter.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT *, ? AS viewer_id FROM stories
    WHERE expires_at > ?
    ORDER BY id DESC LIMIT 120
  `).all(req.user.id, now());
  res.json({ stories: rows.map((r) => serializeStory(r, req.user)) });
});

storiesRouter.get('/me', (req, res) => {
  const rows = db.prepare(`
    SELECT *, ? AS viewer_id FROM stories
    WHERE user_id = ? AND expires_at > ? ORDER BY id DESC LIMIT 30
  `).all(req.user.id, req.user.id, now());
  res.json({ stories: rows.map((r) => serializeStory(r, req.user)) });
});

storiesRouter.post('/', imageUpload.single('image'), async (req, res, next) => {
  try {
    const text = normalizeBio(req.body.text || '').slice(0, 500);
    let imageUrl = req.file ? (await saveUploadedFile(req.file)).url : null;
    if (!imageUrl && req.body.image_url && String(req.body.image_url).startsWith('/uploads/')) {
      imageUrl = String(req.body.image_url);
    }
    if (!text && !imageUrl) throw new ValidationError('Добавьте текст или изображение для истории');
    const accent = ACCENTS.includes(req.body.accent) ? req.body.accent : ACCENTS[0];
    const created = now();
    const expires = new Date(Date.now() + STORY_HOURS * 3600_000).toISOString();
    const info = db.prepare(`
      INSERT INTO stories (user_id, text, image_url, accent, created_at, expires_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(req.user.id, text, imageUrl, accent, created, expires);
    const story = storyById(info.lastInsertRowid, req.user.id);
    broadcastAll({ type: 'story:new', story });
    logAction(req.user, 'story:create', { req, target_type: 'story', target_id: story.id });
    res.status(201).json({ story });
  } catch (err) { next(err); }
});

storiesRouter.post('/:id/view', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id истории');
    const row = db.prepare('SELECT * FROM stories WHERE id = ? AND expires_at > ?').get(id, now());
    if (!row) throw new ValidationError('История не найдена или истекла', 404);
    db.prepare('INSERT OR IGNORE INTO story_views (story_id, user_id, created_at) VALUES (?, ?, ?)')
      .run(id, req.user.id, now());
    const views = db.prepare('SELECT COUNT(*) AS c FROM story_views WHERE story_id = ?').get(id).c;
    if (row.user_id !== req.user.id) {
      sendToUser(row.user_id, { type: 'story:view', story_id: id, views });
    }
    res.json({ ok: true, views });
  } catch (err) { next(err); }
});

storiesRouter.delete('/:id', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id истории');
    const row = db.prepare('SELECT * FROM stories WHERE id = ?').get(id);
    if (!row) throw new ValidationError('История не найдена', 404);
    if (row.user_id !== req.user.id && !req.user.is_owner) throw new ValidationError('Удалить историю может только автор', 403);
    db.prepare('DELETE FROM stories WHERE id = ?').run(id);
    broadcastAll({ type: 'story:delete', story_id: id });
    logAction(req.user, 'story:delete', { req, target_type: 'story', target_id: id, details: { author_id: row.user_id } });
    res.json({ ok: true });
  } catch (err) { next(err); }
});
