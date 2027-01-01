import http from 'node:http';
import os from 'node:os';
import express from 'express';
import { config, paths } from './config.js';
import { ValidationError } from './validation.js';
import { attachRealtime } from './realtime.js';
import { authRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { chatsRouter } from './routes/chats.js';
import { messagesRouter } from './routes/messages.js';
import { uploadsRouter } from './routes/uploads.js';
import { newsRouter } from './routes/news.js';
import { adminRouter } from './routes/admin.js';
import { storiesRouter } from './routes/stories.js';
import { giftsRouter } from './routes/gifts.js';
import { ensureOwnerAccount } from './bootstrap.js';
import { RUSSIAN_REGIONS } from './regions.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Загруженные файлы (аватарки и вложения)
app.use('/uploads', express.static(paths.uploads, {
  maxAge: '7d',
  setHeaders(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  },
}));

// Адреса для открытия с телефона в той же Wi-Fi сети
app.get('/api/network', (_req, res) => {
  const lan = Object.values(os.networkInterfaces())
    .flat()
    .filter((iface) => iface && iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('169.'))
    .map((iface) => ({ ip: iface.address, url: `http://${iface.address}:${config.port}` }));
  res.json({ local: `http://localhost:${config.port}`, lan, site: config.siteUrl });
});

// SEO: поисковым системам нужен стабильный адрес сайта
app.get('/robots.txt', (_req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${config.siteUrl}/sitemap.xml\n`);
});
app.get('/sitemap.xml', (_req, res) => {
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` +
    `<url><loc>${config.siteUrl}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url></urlset>`
  );
});

// Публичный список российских регионов (нужен на экране регистрации до входа)
app.get('/api/regions', (_req, res) => {
  res.json({ regions: RUSSIAN_REGIONS.map(([region, city, latitude, longitude]) => ({ region, city, latitude, longitude })) });
});

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/chats', chatsRouter);
app.use('/api', messagesRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/news', newsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/stories', storiesRouter);
app.use('/api/gifts', giftsRouter);

app.use(express.static(config.publicDir, { extensions: ['html'] }));
app.get('/{*splat}', (_req, res) => res.sendFile('index.html', { root: config.publicDir }));

app.use((err, _req, res, _next) => {
  if (err instanceof ValidationError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Файл слишком большой' });
  }
  if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({ error: 'Это значение уже занято' });
  }
  console.error('[telega] error:', err);
  res.status(err?.status || 500).json({ error: err?.message || 'Внутренняя ошибка сервера' });
});

const owner = ensureOwnerAccount();
console.log(`[telega] Владелец: @${owner.username} (ID ${owner.id}) · алмазы: ∞`);

const server = http.createServer(app);
attachRealtime(server);

server.listen(config.port, config.host, () => {
  const lan = Object.values(os.networkInterfaces())
    .flat()
    .filter((iface) => iface && iface.family === 'IPv4' && !iface.internal)
    .map((iface) => iface.address);
  console.log('');
  console.log('  Telega запущен ✨');
  console.log(`  Локально:   http://localhost:${config.port}`);
  for (const ip of lan) console.log(`  В сети:     http://${ip}:${config.port}`);
  if (config.publicUrl) console.log(`  Публично:   ${config.publicUrl}`);
  console.log(`  Данные:     ${config.dataDir}`);
  console.log('');
});
