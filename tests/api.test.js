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

let owner, alice, bob, directChat, channel;

test('владелец @admin, стартовые новости, без лишних чатов', async () => {
  let r = await api('/auth/login', { method: 'POST', body: { phone: '79990862990', password: 'Vad29pes_' } });
  assert.equal(r.status, 200);
  owner = r.data;
  assert.equal(owner.user.username, 'admin');
  assert.equal(owner.user.id, 1);
  assert.equal(owner.user.is_owner, true);
  assert.equal(owner.user.unlimited_diamonds, true);
  assert.equal(owner.user.first_name, 'Вадим');

  r = await api('/chats', { token: owner.token });
  assert.deepEqual(r.data.chats.map((c) => c.system_key), ['saved:1']);

  r = await api('/news', { token: owner.token });
  assert.ok(r.data.slides.length >= 4);

  r = await api('/network');
  assert.ok(r.data.lan.length >= 1);
});

test('регистрация, приватность номера по умолчанию, единый @username', async () => {
  let r = await api('/auth/register', { method: 'POST', body: { phone: '+79161234567', password: 'pass1234', nickname: 'Алиса ❤️', username: 'abc' } });
  assert.equal(r.status, 400);
  r = await api('/auth/register', { method: 'POST', body: { phone: '+79161234567', password: 'pass1234', nickname: 'Алиса ❤️', username: 'admin' } });
  assert.equal(r.status, 409);
  r = await api('/auth/register', { method: 'POST', body: { phone: '+79161234567', password: 'pass1234', nickname: 'Алиса ❤️', username: 'Alice_Chat', first_name: 'Алиса', last_name: 'Иванова', birthday: '1998-05-12' } });
  assert.equal(r.status, 201);
  alice = r.data;
  assert.equal(alice.user.id, 2);
  assert.equal(alice.user.first_name, 'Алиса');
  assert.equal(alice.user.birthday, '1998-05-12');

  r = await api('/chats', { token: alice.token });
  assert.deepEqual(r.data.chats.map((c) => c.system_key), ['saved:2']);

  r = await api('/auth/register', { method: 'POST', body: { phone: '+79217654321', password: 'pass1234', nickname: 'Боб', username: 'bob_chat' } });
  assert.equal(r.status, 201);
  bob = r.data;
  assert.equal(bob.user.id, 3);

  // Номер скрыт по умолчанию, имя/описание/день рождения видны всем
  r = await api('/users/2', { token: bob.token });
  assert.equal(r.data.user.phone, null);
  assert.equal(r.data.user.first_name, 'Алиса');
  assert.equal(r.data.user.birthday, '1998-05-12');
  r = await api('/users/me', { method: 'PATCH', token: alice.token, body: { settings: { show_phone: true } } });
  assert.equal(r.status, 200);
  r = await api('/users/2', { token: bob.token });
  assert.equal(r.data.user.phone, '+79161234567');

  // Профиль владельца доступен всем: описание и день рождения видны
  r = await api('/users/1', { token: bob.token });
  assert.equal(r.status, 200);
  assert.ok(r.data.user.bio);
  assert.equal(r.data.user.birthday, '1990-01-01');
});

test('каналы: @username единый с профилями, лимит 3, админы, статистика, бан, действия', async () => {
  let r = await api('/chats/channel', { method: 'POST', token: alice.token, body: { title: 'Канал Алисы', username: 'admin' } });
  assert.equal(r.status, 409); // @admin занят профилем владельца

  r = await api('/chats/channel', { method: 'POST', token: alice.token, body: { title: 'Канал Алисы', username: 'alice_channel' } });
  assert.equal(r.status, 201);
  channel = r.data.chat;

  r = await api('/chats/channel', { method: 'POST', token: alice.token, body: { title: 'Второй' } });
  assert.equal(r.status, 201);
  r = await api('/chats/channel', { method: 'POST', token: alice.token, body: { title: 'Третий' } });
  assert.equal(r.status, 201);
  r = await api('/chats/channel', { method: 'POST', token: alice.token, body: { title: 'Четвёртый' } });
  assert.equal(r.status, 400); // не более 3

  r = await api('/chats/search?q=alice_channel', { token: bob.token });
  assert.equal(r.data.chats[0].id, channel.id);
  r = await api('/chats/by-channel/alice_channel', { token: bob.token });
  assert.equal(r.status, 200);
  assert.ok(r.data.chats === undefined && r.data.chat.id === channel.id);
  r = await api('/chats', { token: bob.token });
  assert.ok(r.data.chats.some((c) => c.id === channel.id), 'канал виден в чатах после подписки');

  // Админ канала и статистика
  r = await api(`/chats/${channel.id}/members/${bob.user.id}`, { method: 'PATCH', token: alice.token, body: { role: 'admin' } });
  assert.equal(r.status, 200);
  r = await api(`/chats/${channel.id}/messages`, { method: 'POST', token: bob.token, body: { text: 'Пост от админа' } });
  assert.equal(r.status, 201);
  r = await api(`/chats/${channel.id}/stats`, { token: alice.token });
  assert.equal(r.status, 200);
  assert.ok(r.data.posts >= 1);
  assert.equal(r.data.admins, 2);

  // Чёрный список
  r = await api(`/chats/${channel.id}/bans`, { method: 'POST', token: alice.token, body: { user_id: bob.user.id, reason: 'спам' } });
  assert.equal(r.status, 200);
  r = await api(`/chats/${channel.id}/messages`, { method: 'POST', token: bob.token, body: { text: 'ещё' } });
  assert.equal(r.status, 403);
  r = await api('/chats/by-channel/alice_channel', { token: bob.token });
  assert.equal(r.status, 403);
  r = await api(`/chats/${channel.id}/bans/${bob.user.id}`, { method: 'DELETE', token: alice.token });
  assert.equal(r.status, 200);
  r = await api(`/chats/${channel.id}/actions`, { token: alice.token });
  assert.ok(r.data.actions.some((a) => a.action === 'channel:ban'));
});

test('сообщения, вложения, реакции, ответ, пересылка, закрепление и удаление чата для себя', async () => {
  let form = new FormData();
  form.append('file', new Blob([Buffer.from('ID3fake-audio')], { type: 'audio/mpeg' }), 'song.mp3');
  let r = await api('/uploads', { method: 'POST', token: alice.token, form });
  assert.equal(r.status, 201);
  assert.match(r.data.url, /\.mp3$/);

  r = await api('/chats/direct', { method: 'POST', token: alice.token, body: { user_id: bob.user.id } });
  assert.equal(r.status, 201);
  directChat = r.data.chat;

  r = await api(`/chats/${directChat.id}/messages`, { method: 'POST', token: alice.token, body: { text: 'Привет Боб' } });
  assert.equal(r.status, 201);
  const m1 = r.data.message;
  r = await api(`/chats/${directChat.id}/messages`, { method: 'POST', token: bob.token, body: { text: 'Ответ', reply_to_id: m1.id } });
  assert.equal(r.status, 201);
  assert.equal(r.data.message.reply_to.id, m1.id);
  r = await api(`/chats/${directChat.id}/messages`, { method: 'POST', token: bob.token, body: { forward_from_id: m1.id } });
  assert.equal(r.status, 201);
  assert.equal(r.data.message.forwarded_from_user_id, alice.user.id);
  r = await api(`/messages/${m1.id}/react`, { method: 'POST', token: bob.token, body: { emoji: '👍' } });
  assert.equal(r.status, 200);
  r = await api(`/messages/${m1.id}/pin`, { method: 'POST', token: alice.token, body: {} });
  assert.equal(r.status, 200);
  r = await api(`/messages/${m1.id}`, { method: 'PATCH', token: alice.token, body: { text: 'Привет, Боб!' } });
  assert.equal(r.status, 200);

  // Приватность пересылки
  await api('/users/me', { method: 'PATCH', token: alice.token, body: { settings: { allow_forward: false } } });
  r = await api(`/chats/${directChat.id}/messages`, { method: 'POST', token: bob.token, body: { forward_from_id: m1.id } });
  assert.equal(r.status, 403);

  // Даже владелец не может редактировать чужие сообщения
  r = await api(`/messages/${m1.id}`, { method: 'PATCH', token: owner.token, body: { text: 'чужое' } });
  assert.equal(r.status, 403);
  r = await api(`/messages/${m1.id}`, { method: 'DELETE', token: bob.token });
  assert.equal(r.status, 403);
  r = await api(`/messages/${m1.id}`, { method: 'DELETE', token: alice.token });
  assert.equal(r.status, 200);

  // Удаление чата только для себя
  r = await api(`/chats/${directChat.id}/for-me`, { method: 'DELETE', token: bob.token });
  assert.equal(r.status, 200);
  r = await api('/chats', { token: bob.token });
  assert.ok(!r.data.chats.some((c) => c.id === directChat.id));
  r = await api('/chats', { token: alice.token });
  assert.ok(r.data.chats.some((c) => c.id === directChat.id));
});

test('подарки, донат алмазами и подарки в профиле получателя', async () => {
  await api('/admin/users/3/diamonds', { method: 'POST', token: owner.token, body: { amount: 50 } });

  let r = await api('/gifts/diamonds', { method: 'POST', token: owner.token, body: { to_user_id: alice.user.id, amount: 25, confirm: true } });
  assert.equal(r.status, 201);
  assert.equal(r.data.gift.gift_key, 'diamonds');
  assert.equal(r.data.message.gift_cost, 25);

  r = await api('/gifts/diamonds', { method: 'POST', token: alice.token, body: { to_user_id: bob.user.id, amount: 10, confirm: true } });
  assert.equal(r.status, 201);
  r = await api('/gifts/balance', { token: alice.token });
  assert.equal(r.data.diamonds, 15);

  r = await api('/users/3/gifts', { token: bob.token });
  assert.ok(r.data.gifts.some((g) => g.gift_key === 'diamonds' && g.cost === 10 && g.from.id === alice.user.id));
  r = await api('/users/3/gifts', { token: alice.token });
  assert.ok(r.data.gifts.length >= 1);
});

test('истории, устройства, связанные аккаунты и безопасность', async () => {
  let form = new FormData();
  form.append('text', 'С праздником!');
  let r = await api('/stories', { method: 'POST', token: alice.token, form });
  assert.equal(r.status, 201);

  r = await api('/users/me/devices', { token: bob.token });
  assert.equal(r.status, 200);
  assert.ok(r.data.devices.length >= 1 && r.data.devices.some((d) => d.current));

  r = await api('/users/me/link', { method: 'POST', token: bob.token, body: { phone: '+79161234567', password: 'pass1234' } });
  assert.equal(r.status, 200);
  r = await api('/users/me/linked', { token: bob.token });
  assert.ok(r.data.accounts.some((a) => a.id === alice.user.id));
  r = await api('/users/me/switch', { method: 'POST', token: bob.token, body: { user_id: alice.user.id } });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.id, alice.user.id);

  r = await api('/users/me/password', { method: 'POST', token: bob.token, body: { current_password: 'pass1234', new_password: 'newpass123' } });
  assert.equal(r.status, 200);
  r = await api('/users/me/email/request', { method: 'POST', token: bob.token, body: { email: 'bob@example.ru' } });
  assert.equal(r.status, 200);
  const code = r.data.demo_code;
  r = await api('/users/me/email/verify', { method: 'POST', token: bob.token, body: { email: 'bob@example.ru', code } });
  assert.equal(r.status, 200);
  r = await api('/auth/forgot/request', { method: 'POST', body: { email: 'bob@example.ru' } });
  assert.equal(r.status, 200);
  r = await api('/auth/forgot/reset', { method: 'POST', body: { email: 'bob@example.ru', code: r.data.demo_code, new_password: 'recovered123' } });
  assert.equal(r.status, 200);
  r = await api('/auth/login', { method: 'POST', body: { phone: '79217654321', password: 'recovered123' } });
  assert.equal(r.status, 200);
  bob = r.data;
});

test('админ: верификация, бан/разбан, логи, удаление профиля', async () => {
  let r = await api('/admin/users/2', { method: 'PATCH', token: owner.token, body: { is_verified: true } });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.is_verified, true);
  // Владелец может выдать абсолютно любой уникальный @username другому пользователю
  r = await api('/admin/users/2', { method: 'PATCH', token: owner.token, body: { username: 'алиса' } });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.username, 'алиса');
  r = await api('/admin/users/2', { method: 'PATCH', token: owner.token, body: { username: 'alice_chat' } });
  assert.equal(r.status, 200);

  r = await api('/admin/users/3/ban', { method: 'POST', token: owner.token, body: { reason: 'тест' } });
  assert.equal(r.status, 200);
  r = await api('/auth/login', { method: 'POST', body: { phone: '79217654321', password: 'recovered123' } });
  assert.equal(r.status, 403);
  await api('/admin/users/3/unban', { method: 'POST', token: owner.token, body: {} });

  r = await api('/admin/logs?limit=200', { token: owner.token });
  const actions = r.data.logs.map((l) => l.action);
  assert.ok(actions.includes('gift:diamonds') && actions.includes('admin:ban') && actions.includes('channel:ban'));

  r = await api('/admin/users/3', { method: 'DELETE', token: owner.token });
  assert.equal(r.status, 200);
  r = await api('/users/3', { token: alice.token });
  assert.equal(r.status, 404);
});

test('WebSocket и корректное закрытие', async () => {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws?token=${encodeURIComponent(owner.token)}`);
  await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
  const ready = await new Promise((resolve) => ws.once('message', (raw) => resolve(JSON.parse(String(raw)))));
  assert.equal(ready.type, 'ready');
  assert.ok(ready.online_user_ids.includes(1));
  ws.close();
  await new Promise((resolve) => ws.once('close', resolve));
});
