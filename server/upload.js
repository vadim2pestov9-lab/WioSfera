import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { config, paths } from './config.js';
import { db, now } from './db.js';
import { ValidationError } from './validation.js';

const MIME_EXT = {
  // Фотографии
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp',
  'image/gif': '.gif', 'image/svg+xml': '.svg', 'image/heic': '.heic', 'image/bmp': '.bmp',
  // Музыка и аудио
  'audio/mpeg': '.mp3', 'audio/mp3': '.mp3', 'audio/mp4': '.m4a', 'audio/x-m4a': '.m4a',
  'audio/ogg': '.ogg', 'audio/wav': '.wav', 'audio/x-wav': '.wav', 'audio/webm': '.webm',
  'audio/aac': '.aac', 'audio/flac': '.flac', 'audio/opus': '.opus',
  // Видео
  'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov',
  'video/x-msvideo': '.avi', 'video/x-matroska': '.mkv', 'video/ogg': '.ogv',
  // Документы и архивы
  'application/pdf': '.pdf', 'text/plain': '.txt', 'text/csv': '.csv',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'application/zip': '.zip', 'application/x-rar-compressed': '.rar',
  'application/x-7z-compressed': '.7z', 'application/gzip': '.gz',
  'application/octet-stream': '.bin',
};

export const IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const SAFE_EXT = /^\.[a-z0-9]{1,10}$/;

function extensionFor(mime, originalName = '') {
  if (MIME_EXT[mime]) return MIME_EXT[mime];
  if (mime.startsWith('image/')) return '.img';
  if (mime.startsWith('audio/')) return '.mp3';
  if (mime.startsWith('video/')) return '.mp4';
  const ext = path.extname(String(originalName || '')).toLowerCase();
  return SAFE_EXT.test(ext) ? ext : '.bin';
}

export function makeUploader({ imagesOnly = false, maxBytes = config.maxAttachmentBytes } = {}) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxBytes, files: 1 },
    fileFilter(_req, file, cb) {
      if (imagesOnly && !IMAGE_MIMES.has(file.mimetype)) {
        return cb(new ValidationError('Аватарка должна быть изображением: JPG, PNG, WebP или GIF'));
      }
      // В чатах принимаем любые файлы: фото, музыку, видео, документы, архивы и т.д.
      cb(null, true);
    },
  });
}

export async function saveUploadedFile(file) {
  if (!file) throw new ValidationError('Файл не выбран');
  if (!file.buffer?.length) throw new ValidationError('Пустой файл');
  const ext = extensionFor(file.mimetype, file.originalname);
  const name = `${Date.now().toString(36)}-${crypto.randomBytes(8).toString('hex')}${ext}`;
  await fs.writeFile(path.join(paths.uploads, name), file.buffer);
  const url = `/uploads/${name}`;
  const originalName = String(file.originalname || 'Файл').slice(0, 180);
  db.prepare(`
    INSERT OR REPLACE INTO uploaded_files (url, original_name, mime, size, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(url, originalName, file.mimetype || 'application/octet-stream', file.size, now());
  return { url, name: originalName, mime: file.mimetype || 'application/octet-stream', size: file.size };
}
