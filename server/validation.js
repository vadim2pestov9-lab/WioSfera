// @username: от 5 до 30 символов, только латиница a-z, цифры 0-9 и «_», первым — буква.
// Владелец может задать любой @username в обход правил (уникальность сохраняется).
// Уникальность (без учёта регистра) обеспечивается БД: COLLATE NOCASE + UNIQUE.
export const USERNAME_RE = /^[a-z][a-z0-9_]{4,29}$/;
export const SPECIAL_USERNAME = 'uwu';

export class ValidationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'ValidationError';
    this.status = status;
  }
}

export function normalizeUsername(value, { owner = false } = {}) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') throw new ValidationError('@username должен быть строкой');
  const cleaned = value.trim().replace(/^@+/, '').toLowerCase();
  if (owner) {
    if (!cleaned || /\s/.test(cleaned) || cleaned.length > 64) {
      throw new ValidationError('@username не должен содержать пробелы и быть длиннее 64 символов');
    }
    return cleaned;
  }
  if (cleaned !== SPECIAL_USERNAME && !USERNAME_RE.test(cleaned)) {
    throw new ValidationError('@username: от 5 до 30 символов, только латинские буквы (a-z), цифры и «_», первым должна быть буква');
  }
  return cleaned;
}

export function normalizeNickname(value) {
  if (typeof value !== 'string') throw new ValidationError('Имя должно быть строкой');
  const cleaned = value.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 1 || cleaned.length > 64) {
    throw new ValidationError('Имя (никнейм): от 1 до 64 символов, можно на любом языке');
  }
  return cleaned;
}

export function normalizeTitle(value, label = 'Название') {
  if (typeof value !== 'string') throw new ValidationError(`${label} должно быть строкой`);
  const cleaned = value.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 1 || cleaned.length > 80) {
    throw new ValidationError(`${label}: от 1 до 80 символов`);
  }
  return cleaned;
}

export function normalizeText(value) {
  if (typeof value !== 'string') throw new ValidationError('Текст сообщения должен быть строкой');
  const cleaned = value.replace(/\r\n/g, '\n');
  if (cleaned.length > 4096) throw new ValidationError('Сообщение не длиннее 4096 символов');
  return cleaned;
}

export function normalizeBio(value) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw new ValidationError('Описание должно быть строкой');
  const cleaned = value.trim();
  if (cleaned.length > 240) throw new ValidationError('Описание: не длиннее 240 символов');
  return cleaned;
}

export function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 6 || value.length > 128) {
    throw new ValidationError('Пароль: от 6 до 128 символов');
  }
  return value;
}

export function toIntId(value, field = 'id') {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n <= 0) throw new ValidationError(`Некорректный ${field}`);
  return n;
}
