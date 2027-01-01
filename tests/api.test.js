import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';

const PORT = 3499;
const BASE = `http://127.0.0.1:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'telega-test-'));
const server = spawn(process.execPath, ['server/index.js'], {
  cwd: path.resolve(import.meta.dirname, '..'),
  env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', DATA_DIR: dataDir },
  stdio: ['ignore', 'pipe', 'pipe'],
});

let serverLog = '';
server.stdout.on('data', (d) => { serverLog += d; });
server.stderr.on('data', (d) => { serverLog += d; });

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`${BASE}/api/auth/me`);
      if (r.status === 401) return;
    } catch { /* ещё не поднялся */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Сервер не запустился:\n' + serverLog);
}

async function api(p, { method = 'GET', token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(`${BASE}/api${p}`, { method, headers, body: payload });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

test.before(async () => { await waitForServer(); });
test.after(async () => {
  server.kill();
  await new Promise((r) => {
    if (server.exitCode !== null) return r();
    server.once('exit', r);
    setTimeout(r, 2000);
  });
  if (serverLog.includes('[telega] error:')) console.log('SERVER ERRORS:\n' + serverLog.slice(-4000));
  try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch { /* занят на Windows */ }
});

let owner, alice, bob, directChat, channel, group;

test('владелец @admin создаётся с абсолютными правами и контентом', async () => {
  let r = await api('/auth/login', { method: 'POST', body: { phone: '79990862990', password: 'Vad29pes_' } });
  assert.equal(r.status, 200);
  owner = r.data;
  assert.equal(owner.user.username, 'admin');
  assert.equal(owner.user.id, 1);
  assert.equal(owner.user.is_owner, true);
  assert.equal(owner.user.is_creator, true);
  assert.equal(owner.user.is_verified, true);
  assert.equal(owner.user.unlimited_diamonds, true);
  assert.equal(owner.user.diamonds, -1);

  r = await api('/chats', { token: owner.token });
  assert.ok(r.data.chats.some((c) => c.system_key === 'support:1'));
  assert.ok(r.data.chats.some((c) => c.system_key === 'saved:1'));
  assert.ok(r.data.chats.some((c) => c.system_key === 'official:news'));
  assert.ok(r.data.chats.some((c) => c.system_key === 'official:chat'));

  r = await api('/news', { token: owner.token });
  assert.ok(r.data.slides.length >= 4);
  assert.ok(r.data.slides.every((s) => s.author === owner.user.nickname));

  r = await api('/gifts/catalog', { token: owner.token });
  assert.ok(r.data.gifts.length >= 10);
  assert.ok(r.data.free_reactions.length >= 6);
  assert.ok(r.data.channel_paid_reactions.length >= 3);
});

test('регистрация: телефон + пароль, ID с 1, @username и обязательные чаты', async () => {
  let r = await api('/auth/register', { method: 'POST', body: { phone: '+79161234567', password: 'pass1234', nickname: 'Алиса ❤️', username: 'abc' } });
  assert.equal(r.status, 400);
  r = await api('/auth/register', { method: 'POST', body: { phone: '+79161234567', password: 'pass1234', nickname: 'Алиса ❤️', username: 'алиса_чат' } });
  assert.equal(r.status, 400);
  r = await api('/auth/register', { method: 'POST', body: { phone: '+79161234567', password: 'pass1234', nickname: 'Алиса ❤️', username: 'Alice_Chat' } });
  assert.equal(r.status, 201);
  alice = r.data;
  assert.equal(alice.user.id, 2);
  assert.equal(alice.user.username, 'alice_chat');
  assert.equal(alice.user.level, 1);
  assert.equal(alice.user.diamonds, 0);
  assert.equal(alice.user.is_verified, false);

  r = await api('/chats', { token: alice.token });
  assert.ok(r.data.chats.some((c) => c.system_key === 'support:2'));
  assert.ok(r.data.chats.some((c) => c.system_key === 'saved:2'));
  assert.ok(r.data.chats.some((c) => c.system_key === 'official:news'));

  r = await api('/auth/register', { method: 'POST', body: { phone: '+79217654321', password: 'pass1234', nickname: 'Боб', username: 'ALICE_CHAT' } });
  assert.equal(r.status, 409);
  r = await api('/auth/register', { method: 'POST', body: { phone: '+79217654321', password: 'pass1234', nickname: 'Боб', username: 'bob_chat' } });
  assert.equal(r.status, 201);
  bob = r.data;
  assert.equal(bob.user.id, 3);
  assert.equal(bob.user.region, 'Санкт-Петербург');

  r = await api('/users/search?q=2', { token: bob.token });
  assert.equal(r.data.users[0].id, 2);
  assert.equal(r.data.users[0].phone, null);
  r = await api('/users/search?q=alice_chat', { token: bob.token });
  assert.equal(r.data.users[0].username, 'alice_chat');
});

test('аватарка, истории и загрузка фото/музыки/файлов', async () => {
  let form = new FormData();
  form.append('avatar', new Blob([PNG], { type: 'image/png' }), 'me.png');
  let r = await api('/users/me/avatar', { method: 'POST', token: alice.token, form });
  assert.equal(r.status, 200);
  assert.match(r.data.user.avatar_url, /^\/uploads\/.+\.png$/);

  form = new FormData();
  form.append('text', 'С Новым годом! ❄️');
  form.append('accent', '#e84855');
  r = await api('/stories', { method: 'POST', token: alice.token, form });
  assert.equal(r.status, 201);
  assert.equal(r.data.story.text, 'С Новым годом! ❄️');
  r = await api('/stories', { token: bob.token });
  assert.ok(r.data.stories.some((s) => s.id === r.data.stories.find((x) => x.user_id === alice.user.id)?.id));
  r = await api(`/stories/${r.data.stories[0].id}/view`, { method: 'POST', token: bob.token, body: {} });
  assert.equal(r.status, 200);

  // Музыка (MP3) загружается и прикрепляется к сообщению
  form = new FormData();
  form.append('file', new Blob([Buffer.from('ID3fake-audio-data')], { type: 'audio/mpeg' }), 'song.mp3');
  r = await api('/uploads', { method: 'POST', token: alice.token, form });
  assert.equal(r.status, 201);
  assert.match(r.data.url, /\.mp3$/);
  assert.equal(r.data.mime, 'audio/mpeg');
  const fileRes = await fetch(`${BASE}${r.data.url}`);
  assert.equal(fileRes.status, 200);
});

test('чаты, сообщения, реакции, ответ, пересылка, копирование и закрепление', async () => {
  let r = await api('/chats/direct', { method: 'POST', token: alice.token, body: { user_id: bob.user.id } });
  assert.equal(r.status, 201);
  directChat = r.data.chat;

  r = await api('/chats/group', { method: 'POST', token: alice.token, body: { title: 'Команда', member_ids: [bob.user.id] } });
  assert.equal(r.status, 201);
  group = r.data.chat;

  r = await api('/chats/channel', { method: 'POST', token: alice.token, body: { title: 'Канал', username: 'alice_channel' } });
  assert.equal(r.status, 201);
  channel = r.data.chat;
  r = await api(`/chats/${channel.id}/members`, { method: 'POST', token: alice.token, body: { user_id: bob.user.id } });
  assert.equal(r.status, 201);

  r = await api(`/chats/${channel.id}/messages`, { method: 'POST', token: bob.token, body: { text: 'привет' } });
  assert.equal(r.status, 403);
  r = await api(`/chats/${channel.id}/messages`, { method: 'POST', token: alice.token, body: { text: 'Пост в канале' } });
  assert.equal(r.status, 201);
  const post = r.data.message;

  // Реакции: бесплатная в чате и платная в канале
  r = await api(`/messages/${post.id}/react`, { method: 'POST', token: bob.token, body: { emoji: '👍' } });
  assert.equal(r.status, 200);
  assert.equal(r.data.reactions[0].count, 1);
  r = await api(`/messages/${post.id}/react`, { method: 'POST', token: bob.token, body: { emoji: '💎' } });
  assert.equal(r.status, 402); // нет алмазов

  // Владелец с безлимитом ставит платную реакцию, его «потрачено» растёт
  r = await api(`/messages/${post.id}/react`, { method: 'POST', token: owner.token, body: { emoji: '💎' } });
  assert.equal(r.status, 200);
  r = await api('/gifts/balance', { token: owner.token });
  assert.ok(r.data.spent_diamonds >= 1);
  assert.ok(r.data.level >= 1);

  // Ответ, редактирование, пересылка, закрепление, удаление
  r = await api(`/chats/${directChat.id}/messages`, { method: 'POST', token: alice.token, body: { text: 'Плохая ссылка', attachment_url: '/evil/x.png' } });
  assert.equal(r.status, 400);
  r = await api(`/chats/${directChat.id}/messages`, { method: 'POST', token: alice.token, body: { text: 'Привет Боб' } });
  assert.equal(r.status, 201);
  const m1 = r.data.message;
  r = await api(`/chats/${directChat.id}/messages`, { method: 'POST', token: bob.token, body: { text: 'Ответ', reply_to_id: m1.id } });
  assert.equal(r.status, 201);
  assert.equal(r.data.message.reply_to.id, m1.id);
  r = await api(`/messages/${m1.id}`, { method: 'PATCH', token: alice.token, body: { text: 'Привет, Боб!' } });
  assert.equal(r.status, 200);
  assert.equal(r.data.message.text, 'Привет, Боб!');
  r = await api(`/chats/${directChat.id}/messages`, { method: 'POST', token: bob.token, body: { forward_from_id: m1.id } });
  assert.equal(r.status, 201);
  assert.equal(r.data.message.forwarded_from_name, alice.user.nickname);
  r = await api(`/messages/${m1.id}/pin`, { method: 'POST', token: alice.token, body: {} });
  assert.equal(r.status, 200);
  r = await api('/chats', { token: bob.token });
  assert.equal(r.data.chats.find((c) => c.id === directChat.id).pinned_message.id, m1.id);
  r = await api(`/chats/${directChat.id}/pin`, { method: 'DELETE', token: alice.token });
  assert.equal(r.status, 200);
  r = await api(`/messages/${m1.id}`, { method: 'DELETE', token: bob.token });
  assert.equal(r.status, 403);
  r = await api(`/messages/${m1.id}`, { method: 'DELETE', token: alice.token });
  assert.equal(r.status, 200);
  assert.ok(r.data.message.deleted_at);
});

test('ИИ-поддержка отвечает и знает погоду региона', async () => {
  const r = await api('/chats/support', { method: 'POST', token: alice.token, body: {} });
  assert.equal(r.status, 200);
  const chat = r.data.chat;
  await api(`/chats/${chat.id}/messages`, { method: 'POST', token: alice.token, body: { text: 'Какая температура у меня?' } });
  let answer = null;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 150));
    const msgs = await api(`/chats/${chat.id}/messages`, { token: alice.token });
    answer = msgs.data.messages.find((m) => m.sender_id === 0 && /°C|градус|Москва/i.test(m.text));
    if (answer) break;
  }
  assert.ok(answer, 'ИИ должен ответить с погодой');
});

test('подарки и передача алмазов из баланса с подтверждением', async () => {
  await api('/admin/users/3/diamonds', { method: 'POST', token: owner.token, body: { amount: 50 } });

  // Передача алмазов без подтверждения не проходит
  let r = await api('/gifts/diamonds', { method: 'POST', token: alice.token, body: { to_user_id: bob.user.id, amount: 10 } });
  assert.equal(r.status, 400);
  // Недостаточно алмазов
  r = await api('/gifts/diamonds', { method: 'POST', token: alice.token, body: { to_user_id: bob.user.id, amount: 10, confirm: true } });
  assert.equal(r.status, 402);

  // Владелец дарит алмазы из безлимитного баланса
  r = await api('/gifts/diamonds', { method: 'POST', token: owner.token, body: { to_user_id: alice.user.id, amount: 25, confirm: true } });
  assert.equal(r.status, 201);
  assert.equal(r.data.gift.gift_key, 'diamonds');
  assert.equal(r.data.gift.cost, 25);
  r = await api('/users/2', { token: alice.token });
  assert.equal(r.data.user.diamonds, 25);

  // Алиса дарит алмазы Бобу из своего баланса
  r = await api('/gifts/diamonds', { method: 'POST', token: alice.token, body: { to_user_id: bob.user.id, amount: 10, confirm: true } });
  assert.equal(r.status, 201);
  r = await api('/gifts/balance', { token: alice.token });
  assert.equal(r.data.diamonds, 15);
  assert.equal(r.data.spent_diamonds, 10);
  assert.equal(r.data.level, 2);
  r = await api('/users/3', { token: bob.token });
  assert.equal(r.data.user.diamonds, 60);

  // Сувенир за алмазы
  r = await api('/gifts', { method: 'POST', token: alice.token, body: { to_user_id: bob.user.id, gift_key: 'rose' } });
  assert.equal(r.status, 201);
  r = await api('/gifts/balance', { token: alice.token });
  assert.equal(r.data.diamonds, 14);
});

test('безопасность: смена пароля, номера, привязка почты и forgot/reset', async () => {
  // Вторая сессия (другое устройство) будет отозвана
  let other = await api('/auth/login', { method: 'POST', body: { phone: '+79217654321', password: 'pass1234' } });
  assert.equal(other.status, 200);
  let r = await api('/users/me/password', { method: 'POST', token: bob.token, body: { current_password: 'pass1234', new_password: 'newpass123' } });
  assert.equal(r.status, 200);
  r = await api('/users/me/phone', { method: 'POST', token: bob.token, body: { password: 'newpass123', new_phone: '+79167778899' } });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.phone, '+79167778899');
  assert.equal(r.data.user.region, 'Москва и Московская область');

  // Другая сессия отозвана, текущая остаётся активной
  r = await api('/auth/me', { token: other.data.token });
  assert.equal(r.status, 401);
  r = await api('/auth/me', { token: bob.token });
  assert.equal(r.status, 200);
  r = await api('/auth/login', { method: 'POST', body: { phone: '79167778899', password: 'newpass123' } });
  assert.equal(r.status, 200);
  bob = r.data;

  r = await api('/users/me/email/request', { method: 'POST', token: bob.token, body: { email: 'bob@example.ru' } });
  assert.equal(r.status, 200);
  const code = r.data.demo_code;
  assert.match(code, /^\d{6}$/);
  r = await api('/users/me/email/verify', { method: 'POST', token: bob.token, body: { email: 'bob@example.ru', code } });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.email_verified, true);

  r = await api('/auth/forgot/request', { method: 'POST', body: { email: 'bob@example.ru' } });
  assert.equal(r.status, 200);
  const resetCode = r.data.demo_code;
  r = await api('/auth/forgot/reset', { method: 'POST', body: { email: 'bob@example.ru', code: resetCode, new_password: 'recovered123' } });
  assert.equal(r.status, 200);
  r = await api('/auth/login', { method: 'POST', body: { phone: '79167778899', password: 'recovered123' } });
  assert.equal(r.status, 200);
  bob = r.data;
});

test('верификация, доступ друзьям, бан/разбан, переход на аккаунт, удаление профиля и логи', async () => {
  // Галочку выдаёт владелец
  let r = await api('/admin/users/2', { method: 'PATCH', token: owner.token, body: { is_verified: true, can_verify: true, can_moderate: true, can_impersonate: true } });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.is_verified, true);
  r = await api('/users/2', { token: bob.token });
  assert.equal(r.data.user.is_verified, true);

  // Обычный пользователь не может банить или входить в чужие аккаунты
  r = await api('/admin/users/3/ban', { method: 'POST', token: bob.token, body: { reason: 'тест' } });
  assert.equal(r.status, 403);

  // Переход на чужой аккаунт без пароля (владелец)
  r = await api('/admin/impersonate', { method: 'POST', token: owner.token, body: { user_id: bob.user.id } });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.id, bob.user.id);
  assert.ok(r.data.token);
  r = await api('/auth/me', { token: r.data.token });
  assert.equal(r.data.user.id, bob.user.id);

  // Бан: отзывает сессии и запрещает вход
  r = await api('/admin/users/3/ban', { method: 'POST', token: owner.token, body: { reason: 'нарушение' } });
  assert.equal(r.status, 200);
  r = await api('/auth/me', { token: bob.token });
  assert.ok(r.status === 401 || r.status === 403);
  r = await api('/auth/login', { method: 'POST', body: { phone: '79167778899', password: 'recovered123' } });
  assert.equal(r.status, 403);

  r = await api('/admin/users/3/unban', { method: 'POST', token: owner.token, body: {} });
  assert.equal(r.status, 200);
  r = await api('/auth/login', { method: 'POST', body: { phone: '79167778899', password: 'recovered123' } });
  assert.equal(r.status, 200);
  bob = r.data;

  // Доверенный друг (Алиса с правами) может банить
  r = await api('/admin/users/3/ban', { method: 'POST', token: alice.token, body: { reason: 'по просьбе владельца' } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  await api('/admin/users/3/unban', { method: 'POST', token: owner.token, body: {} });

  // Все логи сохраняются
  r = await api('/admin/logs?limit=200', { token: owner.token });
  assert.equal(r.status, 200);
  const actions = r.data.logs.map((l) => l.action);
  for (const expected of ['auth:register', 'admin:impersonate', 'admin:ban', 'admin:unban', 'gift:diamonds', 'user:change_password', 'user:bind_email']) {
    assert.ok(actions.includes(expected), `в журнале должен быть ${expected}`);
  }

  // Удаление профиля
  r = await api('/admin/users/3', { method: 'DELETE', token: owner.token });
  assert.equal(r.status, 200);
  r = await api('/users/3', { token: alice.token });
  assert.equal(r.status, 404);
  r = await api('/auth/login', { method: 'POST', body: { phone: '79167778899', password: 'recovered123' } });
  assert.equal(r.status, 401);
});

test('WebSocket: реальное время и корректное закрытие', async () => {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws?token=${encodeURIComponent(owner.token)}`);
  await new Promise((resolve, reject) => {
    ws.once('open', resolve);
    ws.once('error', reject);
  });
  const ready = await new Promise((resolve) => ws.once('message', (raw) => resolve(JSON.parse(String(raw)))));
  assert.equal(ready.type, 'ready');
  assert.ok(ready.online_user_ids.includes(1));
  ws.close();
  await new Promise((resolve) => ws.once('close', resolve));
});
