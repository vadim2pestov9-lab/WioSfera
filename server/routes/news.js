import { Router } from 'express';
import { db, now } from '../db.js';
import { requireAuth } from '../auth.js';
import { normalizeBio, normalizeTitle, toIntId, ValidationError } from '../validation.js';
import { makeUploader, saveUploadedFile } from '../upload.js';
import { serializeNewsSlide } from '../serializers.js';
import { broadcastAll } from '../realtime.js';
import { logAction } from '../audit.js';

export const newsRouter = Router();
newsRouter.use(requireAuth);

const imageUpload = makeUploader({ imagesOnly: true, maxBytes: 5 * 1024 * 1024 });
const ACCENTS = ['#2aabee', '#e84855', '#1f8a70', '#f2a93b', '#8b5cf6', '#e05a8a'];

function creatorOnly(req, _res, next) {
  if (!req.user.is_creator) return next(new ValidationError('Публиковать новости может только создатель Telega', 403));
  next();
}

newsRouter.get('/', (req, res) => {
  const rows = db.prepare(`
    SELECT n.*, u.nickname AS creator_nickname
    FROM news_slides n JOIN users u ON u.id = n.creator_id
    ORDER BY n.id DESC LIMIT 50
  `).all();
  res.json({ slides: rows.map((r) => serializeNewsSlide(r, req.user.id)).reverse() });
});

newsRouter.post('/', creatorOnly, imageUpload.single('image'), async (req, res, next) => {
  try {
    const title = normalizeTitle(req.body.title || 'Новость', 'Заголовок');
    const text = normalizeBio(req.body.text || '');
    const accent = ACCENTS.includes(req.body.accent) ? req.body.accent : ACCENTS[0];
    let imageUrl = req.body.image_url || null;
    if (req.file) imageUrl = (await saveUploadedFile(req.file)).url;
    if (imageUrl && !String(imageUrl).startsWith('/uploads/')) {
      throw new ValidationError('Некорректная ссылка на изображение');
    }
    if (!text && !imageUrl) throw new ValidationError('Добавьте текст или изображение');

    const info = db.prepare(`
      INSERT INTO news_slides (creator_id, title, text, image_url, accent, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(req.user.id, title, text, imageUrl, accent, now());
    const row = db.prepare(`
      SELECT n.*, u.nickname AS creator_nickname
      FROM news_slides n JOIN users u ON u.id = n.creator_id WHERE n.id = ?
    `).get(info.lastInsertRowid);
    const slide = serializeNewsSlide(row, req.user.id);
    broadcastAll({ type: 'news:new', slide });
    logAction(req.user, 'news:publish', { req, target_type: 'slide', target_id: slide.id, details: { title } });
    res.status(201).json({ slide });
  } catch (err) { next(err); }
});

newsRouter.delete('/:id', creatorOnly, (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id слайда');
    const row = db.prepare('SELECT id FROM news_slides WHERE id = ?').get(id);
    if (!row) throw new ValidationError('Слайд не найден', 404);
    db.prepare('DELETE FROM news_slides WHERE id = ?').run(id);
    broadcastAll({ type: 'news:delete', slide_id: id });
    logAction(req.user, 'news:delete', { req, target_type: 'slide', target_id: id });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

newsRouter.post('/:id/like', (req, res, next) => {
  try {
    const id = toIntId(req.params.id, 'id слайда');
    if (!db.prepare('SELECT 1 FROM news_slides WHERE id = ?').get(id)) {
      throw new ValidationError('Слайд не найден', 404);
    }
    const liked = !!db.prepare('SELECT 1 FROM news_likes WHERE slide_id = ? AND user_id = ?').get(id, req.user.id);
    if (liked) db.prepare('DELETE FROM news_likes WHERE slide_id = ? AND user_id = ?').run(id, req.user.id);
    else db.prepare('INSERT INTO news_likes (slide_id, user_id, created_at) VALUES (?, ?, ?)').run(id, req.user.id, now());
    const row = db.prepare(`
      SELECT n.*, u.nickname AS creator_nickname
      FROM news_slides n JOIN users u ON u.id = n.creator_id WHERE n.id = ?
    `).get(id);
    const slide = serializeNewsSlide(row, req.user.id);
    // Каждый получает свой флаг liked — шлём только счётчик лайков
    broadcastAll({ type: 'news:like', slide_id: id, likes: slide.likes });
    res.json({ liked: !liked, likes: slide.likes });
  } catch (err) { next(err); }
});
