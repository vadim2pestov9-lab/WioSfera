import { Router } from 'express';
import { db, ensureMandatoryChats, now, publicUser, usernameTakenGlobal } from '../db.js';
import { authRateLimit, createSession, deleteSession, hashPassword, requireAuth, revokeUserSessions, sessionPayload, verifyPassword } from '../auth.js';
import { normalizeNickname, normalizeUsername, validatePassword, ValidationError } from '../validation.js';
import { formatPhone, normalizePhone, regionFromPhone, regionByName } from '../regions.js';
import { consumeCode, issueCode, mailConfigured } from '../mailer.js';
import { logAction } from '../audit.js';

export const authRouter = Router();
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function normalizeEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 160) {
    throw new ValidationError('Укажите корректный адрес электронной почты');
  }
  return email;
}

authRouter.post('/register', authRateLimit(), (req, res, next) => {
  try {
    const phone = normalizePhone(req.body.phone);
    if (!phone) throw new ValidationError('Укажите российский номер телефона (+7 ...)');
    const password = validatePassword(req.body.password);
    const nickname = normalizeNickname(req.body.nickname || `Пользователь ${formatPhone(phone).slice(-4)}`);
    const username = normalizeUsername(req.body.username);

    if (db.prepare('SELECT 1 FROM users WHERE phone = ?').get(phone)) {
      throw new ValidationError('Этот номер уже зарегистрирован. Попробуйте войти.', 409);
    }
    if (username && usernameTakenGlobal(username)) {
      throw new ValidationError(`@${username} уже занят профилем или каналом`, 409);
    }

    // Регион определяется по коду оператора при создании аккаунта, но может быть выбран вручную
    let [region, city, latitude, longitude] = regionFromPhone(phone);
    if (req.body.region) {
      const chosen = regionByName(String(req.body.region));
      if (!chosen) throw new ValidationError('Выберите регион из списка российских регионов');
      [region, city, latitude, longitude] = chosen;
    }

    // Первый зарегистрированный аккаунт (ID 1) становится создателем WioSfera,
    // либо можно явно задать CREATOR_PHONE в переменных окружения.
    const creatorPhone = process.env.CREATOR_PHONE ? normalizePhone(process.env.CREATOR_PHONE) : null;
    const hasCreator = !!db.prepare('SELECT 1 FROM users WHERE is_creator = 1').get();
    const isCreator = !hasCreator || (creatorPhone && phone === creatorPhone) ? 1 : 0;

    const ts = now();
    const firstName = String(req.body.first_name || '').trim().slice(0, 64);
    const lastName = String(req.body.last_name || '').trim().slice(0, 64);
    const birthdayRaw = String(req.body.birthday || '').trim();
    let birthday = null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(birthdayRaw)) {
      const [by, bm, bd] = birthdayRaw.split('-').map(Number);
      const dt = new Date(by, bm - 1, bd);
      if (by >= 1900 && by <= new Date().getFullYear() && dt.getFullYear() === by && dt.getMonth() === bm - 1 && dt.getDate() === bd) birthday = birthdayRaw;
    }
    const info = db.prepare(`
      INSERT INTO users (phone, username, nickname, first_name, last_name, birthday, bio, password_hash, avatar_url,
        region, city, latitude, longitude, is_creator, settings_json, created_at, last_seen_at)
      VALUES (?, ?, ?, ?, ?, ?, '', ?, NULL, ?, ?, ?, ?, ?, '{}', ?, ?)
    `).run(phone, username, nickname, firstName, lastName, birthday, hashPassword(password),
      region, city, latitude, longitude, isCreator, ts, ts);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    ensureMandatoryChats(user);
    if (isCreator) {
      db.prepare(`
        INSERT INTO news_slides (creator_id, title, text, image_url, accent, created_at)
        VALUES (?, ?, ?, NULL, ?, ?)
      `).run(user.id, 'С Новым годом, WioSfera! ❄️',
        'Добро пожаловать в свой мессенджер! Здесь новости-слайды, личные чаты, группы, каналы, избранное и ИИ-поддержка с погодой по вашему региону. Публиковать слайды может только создатель — то есть вы ✨',
        '#e84855', ts);
    }
    const token = createSession(user.id, req.headers['user-agent']);
    logAction(user, 'auth:register', { req, target_type: 'user', target_id: user.id, details: { phone, username, region } });
    res.status(201).json(sessionPayload(user, token));
  } catch (err) { next(err); }
});

authRouter.post('/login', authRateLimit(), (req, res, next) => {
  try {
    const phone = normalizePhone(req.body.phone);
    if (!phone) throw new ValidationError('Укажите российский номер телефона (+7 ...)');
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
    if (!user || user.is_ai || !verifyPassword(password, user.password_hash)) {
      throw new ValidationError('Неверный номер телефона или пароль', 401);
    }
    if (user.is_banned) {
      throw new ValidationError(`Аккаунт заблокирован администратором${user.ban_reason ? ': ' + user.ban_reason : ''}`, 403);
    }
    ensureMandatoryChats(user);
    db.prepare('UPDATE users SET last_seen_at = ? WHERE id = ?').run(now(), user.id);
    const token = createSession(user.id, req.headers['user-agent']);
    logAction(user, 'auth:login', { req, target_type: 'user', target_id: user.id });
    res.json(sessionPayload(user, token));
  } catch (err) { next(err); }
});

authRouter.post('/logout', requireAuth, (req, res) => {
  logAction(req.user, 'auth:logout', { req, target_type: 'user', target_id: req.user.id });
  deleteSession(req.token);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user, true, req.user), online: true });
});

// Забыл пароль: код подтверждения приходит на привязанную почту
authRouter.post('/forgot/request', authRateLimit(10, 60_000), async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    let user = db.prepare('SELECT * FROM users WHERE email = ? AND is_ai = 0').get(email);
    if (req.body.phone) {
      const phone = normalizePhone(req.body.phone);
      if (!phone) throw new ValidationError('Укажите корректный российский номер телефона');
      if (!user || user.phone !== phone) throw new ValidationError('Номер телефона и почта не совпадают с аккаунтом', 404);
    }
    if (!user) throw new ValidationError('Аккаунт с такой почтой не найден. Сначала привяжите почту в настройках', 404);
    if (user.is_banned) throw new ValidationError('Аккаунт заблокирован администратором', 403);

    const { code, delivery, demo } = await issueCode(email, 'reset', user.id);
    logAction(user, 'auth:forgot_request', { req, target_type: 'user', target_id: user.id, details: { email } });
    res.json({
      ok: true,
      delivery,
      smtp: mailConfigured(),
      demo_code: demo ? code : undefined,
      message: mailConfigured()
        ? `Код отправлен на ${email}`
        : 'SMTP не настроен: код сохранён в локальном почтовом ящике владельца',
    });
  } catch (err) { next(err); }
});

authRouter.post('/forgot/reset', authRateLimit(10, 60_000), (req, res, next) => {
  try {
    const email = normalizeEmail(req.body.email);
    const newPassword = validatePassword(req.body.new_password);
    consumeCode(email, req.body.code, 'reset');
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) throw new ValidationError('Аккаунт не найден', 404);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), user.id);
    revokeUserSessions(user.id);
    logAction(user, 'auth:password_reset_email', { req, target_type: 'user', target_id: user.id, details: { email } });
    res.json({ ok: true, message: 'Пароль изменён. Войдите с новым паролем' });
  } catch (err) { next(err); }
});
