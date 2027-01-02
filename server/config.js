import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');

export const config = {
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  dataDir: path.resolve(process.env.DATA_DIR || path.join(ROOT_DIR, 'data')),
  publicDir: path.join(ROOT_DIR, 'client'),
  maxAvatarBytes: 5 * 1024 * 1024,
  maxAttachmentBytes: Number(process.env.MAX_ATTACHMENT_BYTES || 50 * 1024 * 1024),
  sessionDays: 30,
  // Публичный адрес сервера (необязательно; используется в подсказках при запуске)
  publicUrl: process.env.PUBLIC_URL || '',
  // Домен для SEO /canonical/ robots.txt и sitemap.xml
  siteUrl: (process.env.SITE_URL || 'https://wiosfera.onrender.com').replace(/\/$/, ''),
};

export const paths = {
  db: path.join(config.dataDir, 'telega.sqlite'),
  uploads: path.join(config.dataDir, 'uploads'),
};
