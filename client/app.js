// WioSfera v2 · клиент (ES module)

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const DEFAULT_SETTINGS = {
  theme: 'newyear',
  snow: true,
  sound: true,
  news_notify: true,
  autoplay_news: true,
  allow_id_search: true,
  allow_phone_search: false,
};

const state = {
  token: localStorage.getItem('telega_token') || '',
  me: null,
  settings: { ...DEFAULT_SETTINGS },
  chats: [],
  activeChatId: Number(localStorage.getItem('telega_chat')) || null,
  messages: [],
  hasMore: false,
  members: [],
  online: new Set(),
  typing: new Map(),
  ws: null,
  wsRetry: 0,
  infoOpen: false,
  chatFilter: 'all',
  searchChats: '',
  rightTab: 'settings',
  mobileView: 'chats',
  slides: [],
  slideIndex: 0,
  slideTimer: null,
  slidePaused: false,
  replyTo: null,
  attachment: null,
  cachedUsers: new Map(),
  searchQuery: '',
  stories: [],
  catalog: { gifts: [], free_reactions: [], channel_paid_reactions: [], level_thresholds: [] },
  myGifts: [],
  balance: { diamonds: 0, unlimited: false, spent_diamonds: 0, level: 1 },
  adminStats: null,
  impersonatedBy: localStorage.getItem('telega_impersonated_by') || '',
};

/* ==================== Утилиты ==================== */

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function linkify(value) {
  return escapeHtml(value).replace(/(https?:\/\/[^\s<>"']+)/g, (url) =>
    `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}
function dayKey(iso) { return new Date(iso).toDateString(); }
function formatDateSep(iso) {
  const d = new Date(iso), today = new Date(), y = new Date();
  y.setDate(today.getDate() - 1);
  if (dayKey(iso) === today.toDateString()) return 'Сегодня';
  if (dayKey(iso) === y.toDateString()) return 'Вчера';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}
function formatListTime(iso) {
  if (!iso) return '';
  const d = new Date(iso), today = new Date(), y = new Date();
  y.setDate(today.getDate() - 1);
  if (dayKey(iso) === today.toDateString()) return formatTime(iso);
  if (dayKey(iso) === y.toDateString()) return 'Вчера';
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
}
function formatPhone(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('7')) return `+7 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7, 9)}-${d.slice(9)}`;
  return phone || '';
}

const PALETTE = [
  ['#43b1e8', '#3478d9'], ['#f29a5c', '#e86a7a'], ['#6ac98e', '#2aa58b'],
  ['#a97cf0', '#6d5ce0'], ['#f4c25b', '#e88b4b'], ['#5fc7d8', '#3a8fd1'],
  ['#ef7fa8', '#c65aa8'], ['#8fb3d9', '#5d82ba'],
];
function gradientFor(seed) {
  let sum = 0;
  for (const ch of String(seed || 'telega')) sum = (sum * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = PALETTE[sum % PALETTE.length];
  return `linear-gradient(135deg, ${a}, ${b})`;
}
function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] || '?').slice(0, 2)).toUpperCase();
}
// Уровень аккаунта и потраченные алмазы — слева от ника; галочка верификации — справа
function accountBadges(u) {
  if (!u || u.is_ai) return '';
  const unlimited = !!u.unlimited_diamonds;
  const diamonds = unlimited ? '∞' : (u.diamonds ?? 0);
  const spent = u.spent_diamonds ?? 0;
  return `<span class="acct-stats" title="Уровень ${u.level || 1} · потрачено ${spent} 💎 · баланс ${diamonds} 💎">`
    + `<span class="lvl-badge">Lv.${u.level || 1}</span>`
    + `<span class="spent-badge">💎${spent}</span></span>`;
}
function verifiedBadge(u) {
  return u?.is_verified ? '<span class="verified-badge" title="Верифицированный аккаунт">✓</span>' : '';
}
function displayNameHtml(u, extra = '') {
  return `${accountBadges(u)}<span class="display-name">${escapeHtml(u?.nickname || u?.display_title || u?.title || '?')}</span>${verifiedBadge(u)}${extra}`;
}
function diamondsText() {
  return state.balance.unlimited ? '∞ алмазов' : `${state.balance.diamonds ?? 0} 💎`;
}
function giftInfo(g) {
  if (g.gift_key === 'diamonds') return { emoji: '💎', title: `${g.cost} алмазов` };
  const item = (state.catalog.gifts || []).find((x) => x.key === g.gift_key);
  return { emoji: item?.emoji || '🎁', title: item?.title || 'Подарок' };
}
function giftRowHtml(g, dir) {
  const info = giftInfo(g);
  const other = dir === 'in' ? g.from : g.to;
  return `<div class="gift-log">
    <span class="gift-log-emoji">${info.emoji}</span>
    <div class="gift-log-body">
      <div><b>${dir === 'in' ? 'От' : 'Для'}</b> ${displayNameHtml(other || { nickname: '?' })} · <b>${escapeHtml(info.title)}</b></div>
      <div class="hint">${g.cost} 💎 · ${formatListTime(g.created_at)}${g.text ? ' · ' + escapeHtml(g.text) : ''}</div>
    </div>
  </div>`;
}
function bannedBadge(u) {
  return u?.is_banned ? '<span class="banned-badge" title="Заблокирован">🚫 заблокирован</span>' : '';
}
function renderOwnerBanner() {
  const el = $('#owner-banner');
  if (!el) return;
  if (!state.impersonatedBy) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.innerHTML = `<span>👑 Режим владельца: вы вошли в аккаунт <b>${escapeHtml(state.me?.nickname || '')} (ID ${state.me?.id})</b> от имени ${escapeHtml(state.impersonatedBy)} без пароля</span>
    <button class="btn btn-primary btn-sm" id="btn-return-owner">Вернуться в ${escapeHtml(state.impersonatedBy)}</button>`;
  el.classList.remove('hidden');
  $('#btn-return-owner').onclick = returnToOwner;
}

async function returnToOwner() {
  const ownerToken = localStorage.getItem('telega_owner_token');
  if (!ownerToken) { state.impersonatedBy = ''; localStorage.removeItem('telega_impersonated_by'); await logout(); return; }
  state.token = ownerToken;
  state.impersonatedBy = '';
  localStorage.removeItem('telega_impersonated_by');
  state.ws?.close(); state.ws = null;
  await bootstrap();
  toast('Вы вернулись в аккаунт владельца', 'success');
}

function avatarHtml(entity, size = '', opts = {}) {
  const name = entity?.nickname || entity?.display_title || entity?.title || '?';
  const extraClass = entity?.is_ai ? 'ai' : '';
  const style = entity?.is_ai ? '' : `background:${gradientFor(entity?.id || name)}`;
  const img = entity?.avatar_url
    ? `<img src="${escapeHtml(entity.avatar_url)}" alt="" loading="lazy" />`
    : escapeHtml(entity?.is_ai ? '🤖' : initials(name));
  const badge = opts.badge && entity?.type !== 'direct'
    ? `<span class="type-badge">${entity.type === 'channel' ? '📢' : '👥'}</span>` : '';
  return `<div class="avatar ${size} ${extraClass}" style="${style}">${img}${badge}</div>`;
}

function toast(message, kind = '') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = message;
  $('#toast-root').append(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; setTimeout(() => el.remove(), 260); }, 3200);
}
function activeChat() { return state.chats.find((c) => c.id === state.activeChatId) || null; }
function canPost(chat) {
  if (!chat) return false;
  if (chat.type === 'channel') return chat.role === 'owner' || chat.role === 'admin';
  return !!chat.role;
}
function canManage(chat) { return !!chat && (chat.role === 'owner' || chat.role === 'admin'); }
function chatAvatarEntity(chat) {
  if (chat.system_key?.startsWith('support:')) return { id: 0, is_ai: true, nickname: 'ИИ' };
  if (chat.system_key?.startsWith('saved:')) return { id: state.me?.id, nickname: '★', avatar_url: state.me?.avatar_url };
  return chat.type === 'direct' ? (chat.direct_user || { id: chat.id, nickname: '?' }) : chat;
}

/* ==================== API ==================== */

async function api(path, { method = 'GET', body, formData } = {}) {
  const headers = {};
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  let payload;
  if (formData) payload = formData;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(`/api${path}`, { method, headers, body: payload });
  let data = {};
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) throw new Error(data.error || `Ошибка сервера (${res.status})`);
  return data;
}

async function uploadFile(file, imagesOnly = false) {
  if (imagesOnly && !/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) {
    throw new Error('Аватарка должна быть JPG, PNG, WebP или GIF');
  }
  const fd = new FormData();
  fd.append(imagesOnly ? 'avatar' : 'file', file);
  return api(imagesOnly ? '/users/me/avatar' : '/uploads', { method: 'POST', formData: fd });
}

/* ==================== Авторизация ==================== */

let authMode = 'login';
let regionsList = [];

function setAuthMode(mode) {
  authMode = mode;
  $$('.auth-tab').forEach((t) => t.classList.toggle('active', t.dataset.authTab === mode));
  $('#auth-register-fields').classList.toggle('hidden', mode !== 'register');
  $('#auth-password').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  $('#auth-submit').textContent = mode === 'login' ? 'Войти' : 'Создать аккаунт';
  $('#auth-error').classList.add('hidden');
}

async function loadLanHint() {
  try {
    const { lan } = await api('/network');
    const box = $('#lan-hint');
    if (!box || !lan.length) return;
    box.innerHTML = `<b>С телефона в той же Wi-Fi:</b> ${lan.map((x) =>
      `<a href="${x.url}" target="_blank" rel="noopener">${x.url}</a>`).join(' · ')}
      <small>«localhost» на телефоне — это сам телефон, поэтому открывайте адрес компьютера выше. Если не открывается, разрешите порт ${location.port || 3000} в Брандмауэре Windows.</small>`;
    box.classList.remove('hidden');
  } catch { /* ignore */ }
}

async function loadRegions() {
  try {
    const { regions } = await api('/regions');
    regionsList = regions;
    const sel = $('#reg-region');
    if (sel && !sel.options.length) {
      sel.innerHTML = '<option value="">Определить по номеру телефона</option>' +
        regions.map((r) => `<option value="${escapeHtml(r.region)}">${escapeHtml(r.region)} (${escapeHtml(r.city)})</option>`).join('');
    }
  } catch { /* позже */ }
}

function maskPhoneInput(input) {
  let d = input.value.replace(/\D/g, '');
  if (d.startsWith('8')) d = '7' + d.slice(1);
  if (d.startsWith('7')) d = d.slice(1);
  d = d.slice(0, 10);
  let out = '';
  if (d.length > 0) out = '(' + d.slice(0, 3);
  if (d.length >= 3) out += ')';
  if (d.length > 3) out += ' ' + d.slice(3, 6);
  if (d.length > 6) out += '-' + d.slice(6, 8);
  if (d.length > 8) out += '-' + d.slice(8, 10);
  input.value = out;
}

async function submitAuth(e) {
  e.preventDefault();
  const errEl = $('#auth-error');
  errEl.classList.add('hidden');
  const body = {
    phone: '+7' + $('#auth-phone').value.replace(/\D/g, ''),
    password: $('#auth-password').value,
  };
  if (authMode === 'register') {
    const nick = $('#reg-nickname').value.trim();
    if (nick) body.nickname = nick;
    if ($('#reg-region').value) body.region = $('#reg-region').value;
    const uname = $('#reg-username').value.trim().replace(/^@/, '');
    if (uname) body.username = uname;
  }
  try {
    const data = await api(`/auth/${authMode === 'login' ? 'login' : 'register'}`, { method: 'POST', body });
    state.token = data.token;
    state.me = data.user;
    localStorage.setItem('telega_token', state.token);
    $('#auth-screen').classList.add('hidden');
    $('#app').classList.remove('hidden');
    await bootstrap();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  }
}

/* ==================== Загрузка и переключение ==================== */

function applySettings() {
  const s = state.settings;
  document.documentElement.dataset.theme = s.theme || 'newyear';
  localStorage.setItem('telega_theme', s.theme || 'newyear');
  document.querySelector('meta[name=theme-color]').content =
    s.theme === 'light' ? '#ffffff' : s.theme === 'dark' ? '#17212b' : '#0b1a30';
  document.body.classList.toggle('no-snow', !s.snow);
  updateClock();
  startSnow();
}

async function bootstrap() {
  const meRes = await api('/auth/me');
  state.me = meRes.user;
  state.settings = { ...DEFAULT_SETTINGS, ...(state.me.settings || {}) };
  applySettings();
  const [chatsRes, newsRes, storiesRes, catalogRes, balanceRes, giftsRes] = await Promise.all([
    api('/chats'), api('/news'), api('/stories'), api('/gifts/catalog'), api('/gifts/balance'), api('/gifts'),
  ]);
  state.chats = chatsRes.chats;
  state.slides = newsRes.slides;
  state.slideIndex = 0;
  state.stories = storiesRes.stories;
  state.catalog = catalogRes;
  state.balance = balanceRes;
  state.myGifts = giftsRes.gifts;
  $('#btn-news-add').classList.toggle('hidden', !state.me.is_creator);
  $('#tab-admin').classList.toggle('hidden', !state.me.is_owner);
  if (state.me.is_owner) loadAdminStats().catch(() => {});
  renderOwnerBanner();
  renderMeCard();
  renderChatList();
  renderNews();
  renderStories();
  renderRightPanel();
  if (state.activeChatId && !state.chats.some((c) => c.id === state.activeChatId)) state.activeChatId = null;
  selectChat(state.activeChatId);
  connectWS();
}

function syncMe(user) {
  state.me = user;
  state.cachedUsers.set(user.id, user);
  state.balance = {
    diamonds: user.diamonds,
    unlimited: !!user.unlimited_diamonds,
    spent_diamonds: user.spent_diamonds,
    level: user.level,
  };
  renderMeCard(); renderChatList(); renderRightPanel();
  if (state.activeChatId) { renderChatHeader(activeChat()); renderMessages(false); }
}

async function loadAdminStats() {
  const res = await api('/admin/stats');
  state.adminStats = res;
  if (state.rightTab === 'admin' && $('#right-body')) renderAdminPanel($('#right-body'));
}

async function refreshChats() {
  const { chats } = await api('/chats');
  state.chats = chats;
  renderChatList();
  renderRightPanel();
  if (state.activeChatId) {
    const chat = activeChat();
    if (chat) { renderChatHeader(chat); renderComposer(); }
  }
}

async function selectChat(chatId) {
  state.activeChatId = chatId;
  localStorage.setItem('telega_chat', String(chatId || ''));
  state.replyTo = null;
  state.attachment = null;
  state.typing.delete(chatId);
  renderPendingAttachment();

  if (!chatId) {
    $('#chat-view').classList.add('hidden');
    $('#empty-state').classList.remove('hidden');
    $('#app').classList.remove('in-chat');
    $('#info-panel').classList.add('hidden');
    state.infoOpen = false;
    renderChatList();
    return;
  }
  $('#empty-state').classList.add('hidden');
  $('#chat-view').classList.remove('hidden');
  const chat = activeChat();
  if (!chat) { selectChat(null); return; }
  renderChatHeader(chat);
  renderComposer();
  renderChatList();
  await loadMessages(chatId);
  markRead(chatId);
  if (window.innerWidth <= 820) {
    $('#app').classList.add('in-chat');
    setMobileView('chats');
  }
}

async function loadMessages(chatId, { before = null, prepend = false } = {}) {
  const query = new URLSearchParams({ limit: '50' });
  if (before) query.set('before', String(before));
  const { messages } = await api(`/chats/${chatId}/messages?${query}`);
  state.hasMore = messages.length === 50;
  state.messages = prepend ? [...messages, ...state.messages] : messages;
  renderMessages(!prepend);
}

async function loadMembers(chatId) {
  const { members } = await api(`/chats/${chatId}`);
  state.members = members;
  if (state.infoOpen) renderInfoPanel();
}

async function markRead(chatId) {
  try { await api(`/chats/${chatId}/read`, { method: 'POST', body: {} }); } catch { /* ignore */ }
}

/* ==================== Рендер статей/чатов ==================== */

function renderMeCard() {
  const me = state.me;
  if (!me) return;
  $('#sidebar-me').innerHTML = `
    ${avatarHtml(me, 'sm')}
    <div class="me-card-info">
      <div class="me-card-name">${displayNameHtml(me)}${me.is_creator ? '<span class="creator-tag">владелец</span>' : ''}</div>
      <div class="me-card-sub">ID ${me.id} · ${me.username ? '@' + escapeHtml(me.username) : 'добавить @username'} · 💎 ${diamondsText()}</div>
    </div>`;
}

function renderPinnedBar(chat) {
  const bar = $('#pinned-bar');
  const pinned = chat?.pinned_message;
  if (!pinned || pinned.deleted_at) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
  const text = pinned.text || (pinned.attachment_url ? '📎 Вложение' : 'Сообщение');
  bar.innerHTML = `<span class="pin-icon">📌</span>
    <div class="pin-text"><b>${escapeHtml(pinned.sender?.nickname || 'Сообщение')}</b><span>${escapeHtml(text.slice(0, 120))}</span></div>
    <button class="icon-btn" id="btn-pin-goto" title="Перейти">→</button>
    ${chat.role === 'owner' || chat.role === 'admin' || chat.type === 'direct' ? '<button class="icon-btn" id="btn-pin-remove" title="Открепить">✕</button>' : ''}`;
  bar.classList.remove('hidden');
  $('#btn-pin-goto').onclick = () => {
    const el = $(`[data-msg-id="${pinned.id}"]`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  $('#btn-pin-remove')?.addEventListener('click', () => unpinChat(chat.id));
}

function previewText(chat) {
  const m = chat.last_message;
  if (!m) return 'Начните общение';
  if (m.deleted_at) return 'Сообщение удалено';
  if (m.gift_key) {
    const info = giftInfo({ gift_key: m.gift_key, cost: m.gift_cost });
    return `${info.emoji} ${m.gift_key === 'diamonds' ? 'Донат' : 'Подарок'}: ${info.title}`;
  }
  if (!m.sender_id) return m.text;
  const prefix = m.sender_id === state.me?.id ? 'Вы: ' : '';
  const body = m.text || (m.attachment_url ? (/\.(png|jpe?g|webp|gif)(\?|$)/i.test(m.attachment_url) ? '📷 Фото' : '📎 Файл') : '');
  return prefix + body.replace(/\n/g, ' ');
}

function renderChatList() {
  const q = state.searchChats.trim().toLowerCase();
  const list = state.chats.filter((c) => {
    if (state.chatFilter === 'favorites' && !c.is_favorite) return false;
    if (state.chatFilter === 'unread' && !c.unread_count) return false;
    if (!q) return true;
    return [c.display_title, c.username, c.direct_user?.username, c.direct_user?.nickname, previewText(c)]
      .filter(Boolean).join(' ').toLowerCase().includes(q);
  });
  const totalUnread = state.chats.reduce((n, c) => n + (c.unread_count || 0), 0);
  $('#total-unread').textContent = totalUnread > 99 ? '99+' : totalUnread;
  $('#total-unread').classList.toggle('hidden', !totalUnread);

  const box = $('#chat-list');
  if (!list.length) {
    box.innerHTML = `<div class="empty-hint">${q ? 'Ничего не найдено' : state.chatFilter === 'favorites' ? 'Отметьте чат звёздочкой, чтобы добавить в избранное' : 'Нет чатов'}</div>`;
    return;
  }
  box.innerHTML = list.map((c) => {
    const entity = chatAvatarEntity(c);
    const isSupport = c.system_key?.startsWith('support:');
    const isSaved = c.system_key?.startsWith('saved:');
    const dot = c.type === 'direct' && c.direct_user && state.online.has(c.direct_user.id)
      ? '<span class="chat-item-dot"></span>' : '';
    const marker = isSupport ? '🤖' : isSaved ? '⭐' : '';
    return `
      <div class="chat-item ${c.id === state.activeChatId ? 'active' : ''}" data-chat-id="${c.id}" role="button" tabindex="0">
        ${avatarHtml(entity, '', { badge: c.type !== 'direct' && !c.system_key })}${dot}
        <div class="chat-item-body">
          <div class="chat-item-top">
            <span class="chat-item-title">${marker} ${c.type === 'direct' ? displayNameHtml(c.direct_user || { nickname: c.display_title }) : escapeHtml(c.display_title)}${c.type !== 'direct' ? verifiedBadge(c) : ''}</span>
            <span class="chat-item-time">${formatListTime(c.last_message?.created_at || c.updated_at)}</span>
          </div>
          <div class="chat-item-bottom">
            <span class="chat-item-preview ${c.last_message && !c.last_message.sender_id ? 'system' : ''}">${escapeHtml(previewText(c))}</span>
            ${c.unread_count > 0 ? `<span class="badge">${c.unread_count > 99 ? '99+' : c.unread_count}</span>` : ''}
          </div>
        </div>
        <button class="chat-star ${c.is_favorite ? 'on' : ''}" data-star-chat="${c.id}" title="В избранное">${c.is_favorite ? '★' : '☆'}</button>
      </div>`;
  }).join('');
}

function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

function renderChatHeader(chat) {
  $('#chat-header-avatar').innerHTML = avatarHtml(chatAvatarEntity(chat), 'sm', { badge: chat.type !== 'direct' && !chat.system_key });
  let sub = '';
  if (chat.system_key?.startsWith('support:')) sub = '<span class="online">ИИ-помощник · всегда на связи</span>';
  else if (chat.system_key?.startsWith('saved:')) sub = 'только вы видите этот чат';
  else if (chat.type === 'direct') {
    sub = state.online.has(chat.direct_user?.id)
      ? '<span class="online">в сети</span>'
      : `был(а) ${chat.direct_user?.last_seen_at ? formatListTime(chat.direct_user.last_seen_at) : 'недавно'}`;
  } else {
    const label = chat.type === 'channel' ? 'канал' : 'группа';
    sub = `${label} · ${chat.members_count} ${plural(chat.members_count, 'участник', 'участника', 'участников')}`
      + (chat.username ? ` · @${escapeHtml(chat.username)}` : '');
  }
  const typing = getTypingUsers(chat.id);
  if (typing.length) sub = `<span class="typing">${escapeHtml(typing.join(', '))} печатает…</span>`;
  const nameHtml = chat.type === 'direct'
    ? displayNameHtml(chat.direct_user || { nickname: chat.display_title })
    : `${escapeHtml(chat.display_title)}${verifiedBadge(chat)}`;
  $('#chat-header-info').innerHTML = `
    <div class="chat-header-title">${nameHtml}
      ${chat.direct_user?.id ? `<span class="id-tag">ID ${chat.direct_user.id}</span>` : ''}
      ${chat.username ? `<span class="role-tag">@${escapeHtml(chat.username)}</span>` : ''}
      ${chat.direct_user?.id ? `<button class="icon-btn btn-gift-mini" id="btn-header-gift" title="Отправить подарок">🎁</button>` : ''}
    </div><div class="chat-header-sub">${sub}</div>`;
  $('#btn-header-gift')?.addEventListener('click', () => openGiftModal(chat.direct_user));
  renderPinnedBar(chat);
  const star = $('#btn-star-chat');
  star.textContent = chat.is_favorite ? '★' : '☆';
  star.classList.toggle('active', !!chat.is_favorite);
  star.classList.toggle('hidden', !!chat.system_key);
}

function renderComposer() {
  const chat = activeChat();
  const allowed = canPost(chat);
  ['#message-input', '#btn-send', '#btn-attach', '#btn-emoji'].forEach((s) => { $(s).disabled = !allowed || !chat; });
  const note = $('#composer-note');
  if (chat && !allowed) {
    note.textContent = chat.type === 'channel' ? 'Публиковать посты в канале могут только администраторы' : 'Нет прав на отправку сообщений';
    note.classList.remove('hidden');
  } else note.classList.add('hidden');
}

function renderMessages(scrollBottom = true) {
  const container = $('#messages');
  const chat = activeChat();
  if (!chat) return;
  const nearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 120;
  let html = '', lastDay = null;
  for (const m of state.messages) {
    const day = dayKey(m.created_at);
    if (day !== lastDay) { html += `<div class="date-sep">${formatDateSep(m.created_at)}</div>`; lastDay = day; }
    if (m.deleted_at) { html += `<div class="msg-system">${m.sender_id ? 'Сообщение удалено' : escapeHtml(m.text)}</div>`; continue; }
    if (!m.sender_id) { html += `<div class="msg-system">${escapeHtml(m.text)}</div>`; continue; }
    const out = m.sender_id === state.me.id;
    const isAI = m.sender_id === 0;
    const showSender = (!out && chat.type !== 'direct') || isAI;
    const senderUser = isAI ? { nickname: 'ИИ-поддержка ✨', is_ai: true }
      : (state.cachedUsers.get(m.sender_id) || m.sender || { nickname: 'Пользователь' });
    const reply = m.reply_to ? `<div class="msg-reply"><span class="msg-reply-author">${escapeHtml(m.reply_to.sender_name)}</span><span class="msg-reply-text">${escapeHtml(m.reply_to.text)}</span></div>` : '';
    const fwd = m.forwarded_from_name ? `<div class="msg-forward"><span>↪ Переслано от ${escapeHtml(m.forwarded_from_name)}</span></div>` : '';
    let attachment = '';
    if (m.attachment_url) {
      const mime = m.attachment_mime || '';
      const url = escapeHtml(m.attachment_url);
      const name = escapeHtml(m.attachment_name || 'Файл');
      if (/^image\//i.test(mime) || /\.(png|jpe?g|webp|gif|svg|bmp|heic)(\?|$)/i.test(m.attachment_url)) {
        attachment = `<div class="msg-attachment"><img src="${url}" data-lightbox="${url}" alt="${name}" loading="lazy" /></div>`;
      } else if (/^audio\//i.test(mime) || /\.(mp3|m4a|ogg|wav|aac|flac|opus)(\?|$)/i.test(m.attachment_url)) {
        attachment = `<div class="msg-attachment msg-audio"><div class="media-caption">🎵 ${name}</div><audio controls preload="metadata" src="${url}"></audio></div>`;
      } else if (/^video\//i.test(mime) || /\.(mp4|webm|mov|avi|mkv|ogv)(\?|$)/i.test(m.attachment_url)) {
        attachment = `<div class="msg-attachment msg-video"><video controls preload="metadata" src="${url}"></video><div class="media-caption">🎬 ${name}</div></div>`;
      } else {
        attachment = `<div class="msg-attachment"><a class="msg-file" href="${url}" download="${name}" target="_blank" rel="noopener"><span class="msg-file-icon">📎</span><span class="msg-file-name">${name}</span><span class="msg-file-download">↓</span></a></div>`;
      }
    }
    const giftMeta = m.gift_key ? giftInfo({ gift_key: m.gift_key, cost: m.gift_cost }) : null;
    const giftCard = giftMeta ? `<div class="msg-gift-card">
      <span class="gift-card-emoji">${giftMeta.emoji}</span>
      <div><div class="gift-card-title">${m.gift_key === 'diamonds' ? '💎 Донат алмазами' : '🎁 Подарок'}</div>
        <div class="gift-card-sub">${escapeHtml(giftMeta.title)} · ${m.gift_cost} 💎</div></div></div>` : '';
    const noteText = m.gift_key && m.text ? (m.text.includes('\n') ? m.text.split('\n').slice(1).join('\n') : '') : m.text;
    const reactions = (m.reactions || []).map((r) =>
      `<button class="reaction-chip ${r.mine ? 'mine' : ''}" data-react="${escapeHtml(r.emoji)}" data-id="${m.id}" title="${r.total_cost ? `${r.total_cost} 💎` : 'Реакция'}">${escapeHtml(r.emoji)} <span>${r.count}</span>${r.total_cost ? `<small>💎${r.total_cost}</small>` : ''}</button>`).join('');
    const isRead = out && (chat.others_read_message_id ?? chat.last_read_message_id) >= m.id;
    const own = out || state.me?.is_owner;
    const actions = `<div class="msg-actions">
      <button class="msg-action" data-act="react" data-id="${m.id}" title="Реакция">☺</button>
      ${canPost(chat) ? `<button class="msg-action" data-act="reply" data-id="${m.id}" title="Ответить">↩</button>` : ''}
      <button class="msg-action" data-act="copy" data-id="${m.id}" title="Копировать">⧉</button>
      <button class="msg-action" data-act="forward" data-id="${m.id}" title="Переслать">↪</button>
      ${(own || canManage(chat)) ? `<button class="msg-action ${chat.pinned_message_id === m.id ? 'active' : ''}" data-act="pin" data-id="${m.id}" title="Закрепить">📌</button>` : ''}
      ${own ? `<button class="msg-action" data-act="edit" data-id="${m.id}" title="Изменить">✎</button>` : ''}
      ${(own || canManage(chat)) && !isAI ? `<button class="msg-action danger" data-act="delete" data-id="${m.id}" title="Удалить">🗑</button>` : ''}
    </div>`;
    html += `<div class="msg-row ${out ? 'out' : 'in'} ${m.gift_key ? 'gift-msg' : ''}" data-msg-id="${m.id}">${actions}
      <div class="msg-bubble">
        ${showSender ? `<div class="msg-sender">${displayNameHtml(senderUser)}</div>` : ''}
        ${fwd}${reply}${attachment}
        ${giftCard}
        ${noteText ? `<div class="msg-text">${linkify(noteText)}</div>` : ''}
        <div class="msg-meta">${m.edited_at ? '<span class="msg-edited">изм.</span>' : ''}<span>${formatTime(m.created_at)}</span>
          ${out ? `<span class="msg-checks ${isRead ? 'read' : ''}">${isRead ? '✓✓' : '✓'}</span>` : ''}</div>
      </div>${reactions ? `<div class="msg-reactions">${reactions}</div>` : ''}</div>`;
    if (Array.isArray(m.quick_replies) && m.quick_replies.length) {
      html += `<div class="quick-replies">${m.quick_replies.map((qr) =>
        `<button class="quick-reply" data-quick="${escapeHtml(qr)}">${escapeHtml(qr)}</button>`).join('')}</div>`;
    }
  }
  container.innerHTML = html;
  if (scrollBottom || nearBottom) scrollToBottomNow();
  updateScrollButton();
}
function scrollToBottomNow() { const c = $('#messages'); c.scrollTop = c.scrollHeight; }
function updateScrollButton() {
  const c = $('#messages');
  $('#btn-scroll-bottom').classList.toggle('hidden', c.scrollHeight - c.scrollTop - c.clientHeight <= 160);
}

function updateChatInList(chat) {
  const idx = state.chats.findIndex((c) => c.id === chat.id);
  if (idx >= 0) state.chats[idx] = chat; else state.chats.unshift(chat);
  state.chats.sort((a, b) => (a.is_system ? 0 : 1) - (b.is_system ? 0 : 1) ||
    (b.last_message?.id || b.id) - (a.last_message?.id || a.id));
  renderChatList();
  renderRightPanel();
}

function appendMessage(msg, { onlyExisting = false } = {}) {
  if (onlyExisting && !state.messages.some((m) => m.id === msg.id)) return;
  const chat = state.chats.find((c) => c.id === msg.chat_id);
  if (chat) {
    if (!chat.last_message || msg.id > chat.last_message.id) chat.last_message = msg;
    if (chat.id !== state.activeChatId && msg.sender_id !== state.me.id && !msg.deleted_at) {
      chat.unread_count = (chat.unread_count || 0) + 1;
      if (chat.system_key?.startsWith('support:')) { /* ИИ всегда тихий, но счётчик показываем */ }
    }
    updateChatInList(chat);
  }
  if (state.activeChatId === msg.chat_id) {
    const idx = state.messages.findIndex((m) => m.id === msg.id);
    if (idx >= 0) state.messages[idx] = msg; else state.messages.push(msg);
    renderMessages(msg.sender_id === state.me.id);
    if (msg.sender_id !== state.me.id) markRead(msg.chat_id);
  }
}

function getTypingUsers(chatId) {
  const m = state.typing.get(chatId);
  if (!m) return [];
  return [...m.keys()].map((uid) => uid === 0 ? 'ИИ-поддержка' :
    (state.cachedUsers.get(uid)?.nickname || state.chats.find((c) => c.id === chatId)?.direct_user?.nickname || 'Кто-то'));
}
function setTyping(chatId, userId, active) {
  if (!state.typing.has(chatId)) state.typing.set(chatId, new Map());
  const map = state.typing.get(chatId);
  const prev = map.get(userId);
  if (prev) clearTimeout(prev);
  if (active) map.set(userId, setTimeout(() => { map.delete(userId); if (state.activeChatId === chatId) renderChatHeader(activeChat()); }, 3500));
  else map.delete(userId);
  if (state.activeChatId === chatId) renderChatHeader(activeChat());
}

/* ==================== Новости-слайды (левый телефон) ==================== */

function renderNews() {
  const stage = $('#slide-stage');
  const progress = $('#slide-progress');
  const counter = $('#slide-counter');
  clearTimeout(state.slideTimer);
  progress.classList.toggle('paused', state.slidePaused || !state.settings.autoplay_news);

  if (!state.slides.length) {
    progress.innerHTML = '';
    counter.textContent = '0 / 0';
    stage.innerHTML = `<div class="slide-empty">❄️<br />Новостей пока нет${state.me?.is_creator ? '.<br />Нажмите «＋», чтобы опубликовать первый слайд' : ''}</div>`;
    return;
  }
  state.slideIndex = ((state.slideIndex % state.slides.length) + state.slides.length) % state.slides.length;
  const slide = state.slides[state.slideIndex];
  stage.style.background = `linear-gradient(160deg, ${slide.accent || '#2aabee'}, #1b2a4a)`;
  stage.innerHTML = `
    ${slide.image_url ? `<img class="slide-img" src="${escapeHtml(slide.image_url)}" alt="" />` : ''}
    ${state.me?.is_creator ? `<button class="slide-del" data-del-slide="${slide.id}" title="Удалить слайд">✕</button>` : ''}
    <div class="slide-content">
      <h3 class="slide-title">${escapeHtml(slide.title)}</h3>
      ${slide.text ? `<p class="slide-text">${escapeHtml(slide.text)}</p>` : ''}
      <div class="slide-author">
        <span>✦ ${escapeHtml(slide.author)} · ${formatListTime(slide.created_at)}</span>
        <button class="slide-like ${slide.liked ? 'liked' : ''}" data-like-slide="${slide.id}">❤️ ${slide.likes}</button>
      </div>
    </div>`;
  progress.innerHTML = state.slides.map((_, i) =>
    `<span class="${i < state.slideIndex ? 'done' : i === state.slideIndex ? 'active' : ''}"><i></i></span>`).join('');
  counter.textContent = `${state.slideIndex + 1} / ${state.slides.length}`;

  if (state.settings.autoplay_news && !state.slidePaused && state.slides.length > 1) {
    state.slideTimer = setTimeout(() => { state.slideIndex++; renderNews(); }, 8000);
  }
}

function nextSlide(step) {
  if (!state.slides.length) return;
  state.slideIndex += step;
  renderNews();
}

/* ==================== Правая панель: настройки / поиск / избранное ==================== */

function setRightTab(tab, { mobile = false } = {}) {
  state.rightTab = tab;
  $$('.right-tab').forEach((t) => t.classList.toggle('active', t.dataset.right === tab));
  if (mobile) setMobileView(tab);
  renderRightPanel();
  if (tab === 'search') setTimeout(() => $('#global-search')?.focus(), 50);
}

function renderRightPanel() {
  const body = $('#right-body');
  if (state.rightTab === 'search') { renderSearchPanel(body); return; }
  if (state.rightTab === 'favorites') { renderFavoritesPanel(body); return; }
  if (state.rightTab === 'gifts') { renderGiftsPanel(body); return; }
  if (state.rightTab === 'admin') { renderAdminPanel(body); return; }
  const me = state.me, s = state.settings;
  body.innerHTML = `
    <div class="panel-card profile-card">
      <div id="right-avatar" title="Сменить аватарку">${avatarHtml(me, 'xl')}</div>
      <h2>${displayNameHtml(me)}${me.is_creator ? '<span class="creator-tag">👑 создатель</span>' : ''}</h2>
      <div class="handle">${me.username ? '@' + escapeHtml(me.username) : '@username не задан'}</div>
      <div class="meta">
        <span class="id-tag">ID ${me.id}</span>
        <span>${escapeHtml(formatPhone(me.phone))}</span>
      </div>
      <div class="meta">📍 ${escapeHtml(me.region)} · ${escapeHtml(me.city)}</div>
      <div class="balance-line"><span>💎 ${diamondsText()}</span><span>Потрачено: ${me.spent_diamonds ?? 0} 💎</span></div>
      <div class="profile-actions">
        <button class="btn btn-primary btn-sm" id="edit-profile">✎ Профиль</button>
        <button class="btn btn-ghost btn-sm" id="btn-my-stories">📖 Истории</button>
        <button class="btn btn-ghost btn-sm" id="btn-send-gift">🎁 Подарок</button>
        <button class="btn btn-ghost btn-sm" id="btn-my-gifts">Мои подарки</button>
        <button class="btn btn-danger btn-sm" id="logout-btn">Выйти</button>
      </div>
    </div>

    <div class="panel-card">
      <h4 class="panel-card-title">🔐 Безопасность аккаунта</h4>
      <div class="meta" style="margin-bottom:10px"><span>${me.email_verified ? `✉️ ${escapeHtml(me.email)} ✓` : '✉️ Почта не привязана — привяжите для восстановления пароля'}</span></div>
      <div class="profile-actions">
        <button class="btn btn-ghost btn-sm" id="btn-change-password">Сменить пароль</button>
        <button class="btn btn-ghost btn-sm" id="btn-change-phone">Сменить номер</button>
        <button class="btn btn-ghost btn-sm" id="btn-bind-email">${me.email_verified ? 'Сменить почту' : 'Привязать почту'}</button>
      </div>
    </div>

    <div class="ai-card">
      <h3>🤖 ИИ-поддержка WioSfera</h3>
      <p>Обязательный чат с ИИ: погода в вашем регионе (${escapeHtml(me.city)}), ответы на вопросы и помощь по приложению.Всегда доступен.</p>
      <button class="btn btn-primary btn-sm" id="open-support">Открыть чат с ИИ</button>
    </div>

    <div class="panel-card">
      <h4 class="panel-card-title">Оформление</h4>
      <div class="theme-grid">
        <button class="theme-card ${s.theme === 'newyear' ? 'active' : ''}" data-theme-pick="newyear">
          <span class="swatch" style="background:linear-gradient(135deg,#0b1d36,#e84855,#f6c96b)"></span>❄️ Новогодняя
        </button>
        <button class="theme-card ${s.theme === 'dark' ? 'active' : ''}" data-theme-pick="dark">
          <span class="swatch" style="background:linear-gradient(135deg,#0e1621,#2b5278)"></span>🌙 Тёмная
        </button>
        <button class="theme-card ${s.theme === 'light' ? 'active' : ''}" data-theme-pick="light">
          <span class="swatch" style="background:linear-gradient(135deg,#ffffff,#cfe6f8)"></span>☀️ Светлая
        </button>
      </div>
      <div class="setting-row"><div><div class="setting-label">❄️ Снегопад</div><div class="setting-sub">Анимация снега поверх приложения</div></div>
        <button class="toggle ${s.snow ? 'on' : ''}" data-toggle="snow"></button></div>
      <div class="setting-row"><div><div class="setting-label">📰 Автолистание новостей</div><div class="setting-sub">Слайды переключаются сами</div></div>
        <button class="toggle ${s.autoplay_news ? 'on' : ''}" data-toggle="autoplay_news"></button></div>
    </div>

    <div class="panel-card">
      <h4 class="panel-card-title">Уведомления и приватность</h4>
      <div class="setting-row"><div><div class="setting-label">🔔 Уведомления о новостях</div></div>
        <button class="toggle ${s.news_notify ? 'on' : ''}" data-toggle="news_notify"></button></div>
      <div class="setting-row"><div><div class="setting-label">🔊 Звук сообщений</div></div>
        <button class="toggle ${s.sound ? 'on' : ''}" data-toggle="sound"></button></div>
      <div class="setting-row"><div><div class="setting-label">🔎 Поиск по ID</div><div class="setting-sub">Вас можно найти по номеру аккаунта</div></div>
        <button class="toggle ${s.allow_id_search ? 'on' : ''}" data-toggle="allow_id_search"></button></div>
      <div class="setting-row"><div><div class="setting-label">📱 Поиск по телефону</div><div class="setting-sub">Показывать номер другим пользователям</div></div>
        <button class="toggle ${s.allow_phone_search ? 'on' : ''}" data-toggle="allow_phone_search"></button></div>
    </div>

    <div class="panel-card">
      <h4 class="panel-card-title">О приложении</h4>
      <p class="section-text">WioSfera v2.0 ❄️ · собственный сервер, личные чаты, группы, каналы, избранное, ИИ-погода и новости-слайды.</p>
      <div class="meta" style="margin-top:8px"><span class="id-tag">Ваш ID: ${me.id}</span><span class="id-tag">Россия</span></div>
    </div>`;

  $('#edit-profile').onclick = () => openProfileModal();
  $('#btn-my-stories').onclick = openMyStoriesModal;
  $('#btn-send-gift').onclick = () => openGiftModal();
  $('#btn-my-gifts').onclick = () => openMyGiftsModal('in');
  $('#btn-change-password').onclick = openChangePasswordModal;
  $('#btn-change-phone').onclick = openChangePhoneModal;
  $('#btn-bind-email').onclick = openBindEmailModal;
  $('#logout-btn').onclick = logout;
  $('#open-support').onclick = () => openSupportChat();
  $('#right-avatar').onclick = () => openProfileModal();
  $$('[data-theme-pick]', body).forEach((b) => b.onclick = () => saveSettings({ theme: b.dataset.themePick }));
  $$('[data-toggle]', body).forEach((b) => b.onclick = () => saveSettings({ [b.dataset.toggle]: !state.settings[b.dataset.toggle] }));
}

function renderSearchPanel(body) {
  body.innerHTML = `
    <div class="search-input-row"><span>⌕</span><input id="global-search" placeholder="ID, @username, имя или телефон" value="${escapeHtml(state.searchQuery)}" /></div>
    <p class="hint" style="margin:0 0 12px">Введите цифру (ID), @username или имя — и сразу начните общение.</p>
    <div id="global-results"><div class="empty-hint">Начните вводить запрос</div></div>`;
  let timer;
  $('#global-search').oninput = (e) => {
    state.searchQuery = e.target.value;
    clearTimeout(timer);
    timer = setTimeout(doGlobalSearch, 250);
  };
  if (state.searchQuery.trim()) doGlobalSearch();
}

async function doGlobalSearch() {
  const q = state.searchQuery.trim();
  const box = $('#global-results');
  if (!box) return;
  if (q.length < 1) { box.innerHTML = '<div class="empty-hint">Начните вводить запрос</div>'; return; }
  try {
    const { users } = await api(`/users/search?q=${encodeURIComponent(q)}`);
    if (!users.length) { box.innerHTML = '<div class="empty-hint">Никого не найдено</div>'; return; }
    box.innerHTML = users.map((u) => `
      <div class="user-result">
        ${avatarHtml(u, 'sm')}
        <div class="user-result-info">
          <div class="user-result-name">${displayNameHtml(u)}${u.is_creator ? '<span class="creator-tag">👑</span>' : ''}${bannedBadge(u)}</div>
          <div class="user-result-sub">ID ${u.id} · ${u.username ? '@' + escapeHtml(u.username) : 'без @username'} · 💎 ${u.unlimited_diamonds ? '∞' : u.diamonds ?? 0}</div>
          <div class="user-result-sub">${escapeHtml(u.region)}</div>
        </div>
        <div class="user-result-actions">
          <button class="btn btn-ghost btn-sm" data-gift-user="${u.id}" title="Подарить">🎁</button>
          <button class="btn btn-primary btn-sm" data-write="${u.id}">Написать</button>
        </div>
      </div>`).join('');
    $$('[data-write]', box).forEach((b) => b.onclick = () => startDirect(Number(b.dataset.write)));
    $$('[data-gift-user]', box).forEach((b) => b.onclick = () => openGiftModal(users.find((u) => u.id === Number(b.dataset.giftUser))));
  } catch (err) { box.innerHTML = `<div class="empty-hint">${escapeHtml(err.message)}</div>`; }
}

function renderFavoritesPanel(body) {
  const favs = state.chats.filter((c) => c.is_favorite);
  body.innerHTML = `<h4 class="panel-card-title" style="margin:0 0 12px">⭐ Избранные чаты</h4>` +
    (favs.length ? favs.map((c) => `
      <div class="user-result" data-open-fav="${c.id}" style="cursor:pointer">
        ${avatarHtml(chatAvatarEntity(c), 'sm')}
        <div class="user-result-info">
          <div class="user-result-name">${escapeHtml(c.display_title)}</div>
          <div class="user-result-sub">${escapeHtml(previewText(c).slice(0, 50))}</div>
        </div>
        <button class="icon-btn" data-unfav="${c.id}" title="Убрать">★</button>
      </div>`).join('')
      : '<div class="empty-hint">Пока нет избранных чатов.<br />Нажмите ☆ рядом с чатом.</div>');
  $$('[data-open-fav]', body).forEach((el) => el.onclick = (e) => {
    if (e.target.closest('[data-unfav]')) return;
    selectChat(Number(el.dataset.openFav));
  });
  $$('[data-unfav]', body).forEach((b) => b.onclick = (e) => { e.stopPropagation(); toggleFavorite(Number(b.dataset.unfav)); });
}

/* ==================== Истории ==================== */

function renderStories() {
  const box = $('#stories-scroll');
  if (!box) return;
  const byUser = new Map();
  for (const s of state.stories) {
    if (!byUser.has(s.user_id)) byUser.set(s.user_id, []);
    byUser.get(s.user_id).push(s);
  }
  const entries = [...byUser.values()].map((list) =>
    [...list].sort((a, b) => a.id - b.id));
  entries.sort((a, b) => (a[0].viewed ? 1 : 0) - (b[0].viewed ? 1 : 0) || b[b.length - 1].id - a[a.length - 1].id);
  box.innerHTML = entries.map((list) => {
    const first = list[0], author = first.author;
    const mine = author.id === state.me?.id;
    return `<button class="story-avatar ${first.viewed && !mine ? 'viewed' : ''}" data-story-user="${author.id}" title="${escapeHtml(author.nickname)}">
      <span class="story-ring" style="--ring:${escapeHtml(first.accent || '#2aabee')}">
        ${avatarHtml(author, 'md')}
      </span><small>${mine ? 'Вы' : escapeHtml((author.nickname || '').split(' ')[0])}</small>
      ${list.length > 1 ? `<em>${list.length}</em>` : ''}
    </button>`;
  }).join('') || '<span class="stories-empty">Истории появятся здесь</span>';
  $$('[data-story-user]', box).forEach((b) => b.onclick = () => openStoryViewer(Number(b.dataset.storyUser)));
}

async function refreshStories() {
  try { const { stories } = await api('/stories'); state.stories = stories; renderStories(); } catch { /* ignore */ }
}

function storyCardHtml(s, index, total) {
  const mine = s.user_id === state.me?.id;
  return `<div class="story-view-card" style="background:${s.image_url ? '#0e1621' : `linear-gradient(160deg, ${escapeHtml(s.accent || '#2aabee')}, #152741)`}">
    ${s.image_url ? `<img src="${escapeHtml(s.image_url)}" alt="" />` : ''}
    <div class="story-view-progress">${Array.from({ length: total }, (_, i) => `<i class="${i <= index ? 'on' : ''}"></i>`).join('')}</div>
    <div class="story-view-head">${avatarHtml(s.author, 'sm')}
      <div><div class="story-view-name">${displayNameHtml(s.author)}</div><div>${formatListTime(s.created_at)}</div></div>
      ${s.user_id === state.me?.id || state.me?.is_owner ? `<button class="icon-btn" data-del-story="${s.id}" title="Удалить историю">✕</button>` : ''}
    </div>
    ${s.text ? `<div class="story-view-text">${escapeHtml(s.text)}</div>` : ''}
    <div class="story-view-foot"><span>👁 ${s.views} просмотров</span>
      ${!mine ? `<button class="btn btn-primary btn-sm" data-story-gift="${s.author.id}">🎁 Подарок</button>` : ''}
    </div>
  </div>`;
}

function openStoryViewer(userId) {
  const mine = userId === state.me?.id;
  const list = state.stories.filter((s) => s.user_id === userId).sort((a, b) => a.id - b.id);
  if (!list.length) return;
  let idx = 0;
  openModal(mine ? 'Мои истории' : 'История', '', (root, close) => {
    const body = $('.modal-body', root);
    const show = async () => {
      const s = list[idx];
      body.innerHTML = storyCardHtml(s, idx, list.length)
        + `<div class="story-nav"><button class="btn btn-ghost btn-sm" id="story-prev" ${idx === 0 ? 'disabled' : ''}>‹ Назад</button>
           <button class="btn btn-ghost btn-sm" id="story-next" ${idx === list.length - 1 ? 'disabled' : ''}>Вперёд ›</button></div>`;
      if (!s.viewed) {
        s.viewed = true;
        api(`/stories/${s.id}/view`, { method: 'POST', body: {} }).then(({ views }) => { s.views = views; renderStories(); }).catch(() => {});
      }
      $('#story-prev', root).onclick = () => { if (idx > 0) { idx--; show(); } };
      $('#story-next', root).onclick = () => { if (idx < list.length - 1) { idx++; show(); } };
      $('[data-del-story]', root)?.addEventListener('click', async () => {
        try {
          await api(`/stories/${s.id}`, { method: 'DELETE' });
          state.stories = state.stories.filter((x) => x.id !== s.id);
          renderStories(); list.splice(idx, 1);
          if (!list.length) close(); else { idx = Math.min(idx, list.length - 1); show(); }
          toast('История удалена');
        } catch (err) { toast(err.message, 'error'); }
      });
      $('[data-story-gift]', root)?.addEventListener('click', () => openGiftModal(s.author));
    };
    show();
  });
}

function openStoryCreateModal() {
  const accents = ['#2aabee', '#e84855', '#1f8a70', '#f2a93b', '#8b5cf6', '#e05a8a'];
  let accent = accents[0];
  openModal('Новая история 📖', `
    <form id="story-form">
      <label class="field"><span>Текст</span><textarea id="s-text" rows="3" maxlength="500" placeholder="Что у вас нового?"></textarea></label>
      <label class="field"><span>Фото <em>необязательно, до 5 МБ</em></span><input id="s-image" type="file" accept="image/png,image/jpeg,image/webp,image/gif" /></label>
      <div class="field"><span>Цвет фона</span><div class="accent-picker">
        ${accents.map((a, i) => `<button type="button" class="accent-dot ${i === 0 ? 'active' : ''}" data-saccent="${a}" style="background:${a}"></button>`).join('')}
      </div></div>
      <small class="hint">История видна 24 часа и исчезает автоматически.</small>
      <div id="story-error" class="form-error hidden"></div>
      <button class="btn btn-primary btn-block" type="submit" style="margin-top:12px">Опубликовать историю</button>
    </form>`, (root, close) => {
    $$('[data-saccent]', root).forEach((b) => b.onclick = () => {
      accent = b.dataset.saccent;
      $$('[data-saccent]', root).forEach((x) => x.classList.toggle('active', x === b));
    });
    $('#story-form', root).onsubmit = async (e) => {
      e.preventDefault();
      try {
        const fd = new FormData();
        fd.append('text', $('#s-text', root).value);
        fd.append('accent', accent);
        const file = $('#s-image', root).files?.[0];
        if (file) fd.append('image', file);
        const { story } = await api('/stories', { method: 'POST', formData: fd });
        state.stories.unshift(story);
        renderStories(); close(); toast('История опубликована ✨', 'success');
      } catch (err) { $('#story-error', root).textContent = err.message; $('#story-error', root).classList.remove('hidden'); }
    };
  });
}

function openMyStoriesModal() {
  const list = state.stories.filter((s) => s.user_id === state.me.id).sort((a, b) => b.id - a.id);
  openModal('Мои истории 📖', `
    <button class="btn btn-primary btn-block" id="ms-create" style="margin-bottom:14px">＋ Создать историю</button>
    <div id="ms-list">${list.length ? list.map((s) => `
      <div class="user-result">
        <div class="ms-thumb" style="background:${escapeHtml(s.accent)}">${s.image_url ? `<img src="${escapeHtml(s.image_url)}" alt="" />` : '📖'}</div>
        <div class="user-result-info"><div class="user-result-name">${escapeHtml(s.text || 'Фото без подписи')}</div>
          <div class="user-result-sub">${formatListTime(s.created_at)} · 👁 ${s.views} просмотров</div></div>
        <button class="icon-btn" data-ms-del="${s.id}" title="Удалить">🗑</button>
      </div>`).join('') : '<div class="empty-hint">Активных историй нет</div>'}</div>`, (root, close) => {
    $('#ms-create', root).onclick = () => { close(); openStoryCreateModal(); };
    $$('[data-ms-del]', root).forEach((b) => b.onclick = async () => {
      try {
        await api(`/stories/${b.dataset.msDel}`, { method: 'DELETE' });
        state.stories = state.stories.filter((s) => s.id !== Number(b.dataset.msDel));
        renderStories(); close(); openMyStoriesModal(); toast('История удалена');
      } catch (err) { toast(err.message, 'error'); }
    });
  });
}

/* ==================== Алмазы, уровень и подарки ==================== */

function renderGiftsPanel(body) {
  const b = state.balance;
  const next = state.catalog.level_thresholds?.[b.level] ?? null;
  const progress = next ? Math.min(100, Math.round((b.spent_diamonds / next) * 100)) : 100;
  body.innerHTML = `
    <div class="panel-card balance-card">
      <div class="balance-big">💎 ${diamondsText()}</div>
      <div class="balance-sub">Уровень <b>Lv.${b.level}</b> · потрачено <b>${b.spent_diamonds} 💎</b></div>
      ${next ? `<div class="level-progress"><i style="width:${progress}%"></i></div><small class="hint">До Lv.${b.level + 1}: ещё ${Math.max(0, next - b.spent_diamonds)} 💎</small>` : '<small class="hint">Максимальный уровень</small>'}
      <small class="hint">Пополнение алмазов пока недоступно. ${b.unlimited ? 'У владельца неограниченный баланс ∞' : ''}</small>
      <button class="btn btn-primary btn-block" id="btn-gift-diamonds" style="margin-top:10px">💎 Подарить алмазы</button>
    </div>
    <div class="panel-card">
      <h4 class="panel-card-title">🎁 Каталог подарков</h4>
      <div class="gift-grid">${(state.catalog.gifts || []).map((g) => `
        <div class="gift-item"><span class="gift-emoji">${g.emoji}</span><span class="gift-title">${escapeHtml(g.title)}</span>
          <span class="gift-cost">${g.cost} 💎</span>
          <button class="btn btn-primary btn-sm" data-gift-pick="${g.key}">Подарить</button></div>`).join('')}
      </div>
    </div>
    <div class="panel-card">
      <h4 class="panel-card-title">История подарков</h4>
      ${state.myGifts.length ? state.myGifts.slice(0, 20).map((g) => `
        <div class="gift-log"><span class="gift-log-emoji">${giftInfo(g).emoji}</span>
          <div><b>${escapeHtml(g.from?.nickname || '?')}</b> → <b>${escapeHtml(g.to?.nickname || '?')}</b>
          <div class="hint">${giftInfo(g).title} · ${formatListTime(g.created_at)}${g.text ? ' · ' + escapeHtml(g.text) : ''}</div></div></div>`).join('')
        : '<div class="empty-hint">Подарков пока нет</div>'}
    </div>`;
  $('#btn-gift-diamonds', body).onclick = () => openDiamondGiftModal();
  $$('[data-gift-pick]', body).forEach((btn) => btn.onclick = () => openGiftModal(null, btn.dataset.giftPick));
}

function openMyGiftsModal(initialDir = 'in') {
  let dir = initialDir;
  openModal('🎁 Мои подарки', `
    <div class="modal-tabs">
      <button class="tab ${dir === 'in' ? 'active' : ''}" data-gdir="in">Полученные</button>
      <button class="tab ${dir === 'out' ? 'active' : ''}" data-gdir="out">Отправленные</button>
    </div>
    <div id="my-gifts-list" class="gift-log-list"><div class="hint">Загрузка…</div></div>`, (root) => {
    const load = async () => {
      $$('[data-gdir]', root).forEach((t) => t.classList.toggle('active', t.dataset.gdir === dir));
      const box = $('#my-gifts-list', root);
      try {
        const { gifts } = await api(`/gifts?direction=${dir}`);
        box.innerHTML = gifts.length ? gifts.map((g) => giftRowHtml(g, dir)).join('')
          : `<div class="empty-hint">${dir === 'in' ? 'Вам пока никто не дарил подарки' : 'Вы пока никому не дарили подарки'}</div>`;
      } catch (err) { box.innerHTML = `<div class="empty-hint">${escapeHtml(err.message)}</div>`; }
    };
    $$('[data-gdir]', root).forEach((t) => t.onclick = () => { dir = t.dataset.gdir; load(); });
    load();
  });
}

function openDiamondGiftModal(presetUser = null) {
  let toUser = presetUser;
  openModal('💎 Подарить алмазы', `
    <div id="dg-target">${toUser ? `<div class="user-result"><div class="user-result-info">
      <div class="user-result-name">${displayNameHtml(toUser)}</div><div class="user-result-sub">ID ${toUser.id}</div></div></div>`
      : `<label class="field"><span>Кому подарить <em>ID, @username или имя</em></span>
           <div class="input-prefix"><span>⌕</span><input id="dg-search" placeholder="Например, 2 или admin" /></div></label>
         <div id="dg-results" class="gift-results"></div>`}</div>
    <label class="field"><span>Количество алмазов</span>
      <input id="dg-amount" type="number" min="1" max="100000" value="10" required /></label>
    <div class="hint" style="margin-bottom:10px">Ваш баланс: ${diamondsText()}</div>
    <label class="field"><span>Подпись <em>необязательно</em></span><input id="dg-note" maxlength="240" placeholder="С праздником! ❄️" /></label>
    <label class="confirm-check"><input type="checkbox" id="dg-confirm" /> <span>Подтверждаю отправку алмазов получателю</span></label>
    <div id="dg-error" class="form-error hidden"></div>
    <button class="btn btn-primary btn-block" id="dg-send" type="button">Отправить алмазы</button>`, (root, close) => {
    if (!toUser) {
      $('#dg-search', root).oninput = async () => {
        const q = $('#dg-search', root).value.trim();
        const box = $('#dg-results', root);
        if (!q) { box.innerHTML = ''; return; }
        try {
          const { users } = await api(`/users/search?q=${encodeURIComponent(q)}`);
          box.innerHTML = users.filter((u) => u.id !== state.me.id).map((u) => `
            <button type="button" class="user-pick" data-dg-to="${u.id}">${avatarHtml(u, 'sm')}
              <div class="user-pick-info"><div class="user-pick-name">${displayNameHtml(u)}</div>
                <div class="user-pick-sub">ID ${u.id} · ${bannedBadge(u)}</div></div></button>`).join('') || '<div class="empty-hint">Никого не найдено</div>';
          $$('[data-dg-to]', box).forEach((b) => b.onclick = () => {
            toUser = users.find((u) => u.id === Number(b.dataset.dgTo));
            $('#dg-target', root).innerHTML = `<div class="user-result">${avatarHtml(toUser, 'sm')}
              <div class="user-result-info"><div class="user-result-name">${displayNameHtml(toUser)}</div>
              <div class="user-result-sub">ID ${toUser.id}</div></div></div>`;
          });
        } catch { /* ignore */ }
      };
      $('#dg-search', root).focus();
    }
    $('#dg-send', root).onclick = async () => {
      const err = $('#dg-error', root); err.classList.add('hidden');
      if (!toUser) { err.textContent = 'Выберите получателя'; err.classList.remove('hidden'); return; }
      if (!$('#dg-confirm', root).checked) { err.textContent = 'Поставьте галочку подтверждения'; err.classList.remove('hidden'); return; }
      try {
        const { balance } = await api('/gifts/diamonds', { method: 'POST', body: {
          to_user_id: toUser.id, amount: Number($('#dg-amount', root).value),
          text: $('#dg-note', root).value, confirm: true } });
        state.balance = { ...state.balance, ...balance };
        close();
        if (state.rightTab === 'gifts') { const { gifts } = await api('/gifts'); state.myGifts = gifts; renderRightPanel(); }
        else renderMeCard();
        toast(`💎 Отправлено ${$('#dg-amount', root).value} алмазов для ${toUser.nickname}!`, 'success');
      } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    };
  });
}

function openGiftModal(targetUser, presetKey = null) {
  const gifts = state.catalog.gifts || [];
  let giftKey = presetKey || gifts[0]?.key;
  let toUser = targetUser || null;
  const render = (root) => {
    const gift = gifts.find((g) => g.key === giftKey);
    $('#gift-grid', root).innerHTML = gifts.map((g) => `
      <button type="button" class="gift-choice ${g.key === giftKey ? 'active' : ''}" data-g="${g.key}">
        <span>${g.emoji}</span><small>${escapeHtml(g.title)}</small><em>${g.cost} 💎</em></button>`).join('');
    $$('[data-g]', root).forEach((b) => b.onclick = () => { giftKey = b.dataset.g; render(root); });
    $('#gift-summary', root).innerHTML = `
      ${gift ? `<div class="gift-preview">${gift.emoji} <b>${escapeHtml(gift.title)}</b> · ${gift.cost} 💎</div>` : ''}
      <div class="hint">Ваш баланс: ${diamondsText()} · потрачено ${state.balance.spent_diamonds} 💎</div>`;
  };
  openModal('🎁 Отправить подарок', `
    <div id="gift-target">${toUser ? `<div class="user-result"><div class="user-result-info">
      <div class="user-result-name">${displayNameHtml(toUser)}</div><div class="user-result-sub">ID ${toUser.id}</div></div></div>`
      : `<label class="field"><span>Кому <em>ID, @username или имя</em></span><div class="input-prefix"><span>⌕</span><input id="gift-search" placeholder="Например, 2 или admin" /></div></label>
         <div id="gift-results" class="gift-results"></div>`}</div>
    <div class="gift-grid-modal" id="gift-grid"></div>
    <div id="gift-summary" style="margin:10px 0"></div>
    <label class="field"><span>Подпись <em>необязательно</em></span><input id="gift-note" maxlength="240" placeholder="С новым годом! ❄️" /></label>
    <div id="gift-error" class="form-error hidden"></div>
    <button class="btn btn-primary btn-block" id="gift-send" type="button">Отправить подарок</button>
    <button class="btn btn-ghost btn-block" id="gift-diamonds-instead" type="button" style="margin-top:8px">💎 Подарить алмазы вместо сувенира</button>`, (root, close) => {
    $('#gift-diamonds-instead', root).onclick = () => { close(); openDiamondGiftModal(toUser); };
    render(root);
    if (!toUser) {
      const search = async () => {
        const q = $('#gift-search', root).value.trim();
        const box = $('#gift-results', root);
        if (!q) { box.innerHTML = ''; return; }
        try {
          const { users } = await api(`/users/search?q=${encodeURIComponent(q)}`);
          box.innerHTML = users.filter((u) => u.id !== state.me.id).map((u) => `
            <button type="button" class="user-pick" data-gift-to="${u.id}">${avatarHtml(u, 'sm')}
              <div class="user-pick-info"><div class="user-pick-name">${displayNameHtml(u)}</div><div class="user-pick-sub">ID ${u.id}</div></div></button>`).join('') || '<div class="empty-hint">Никого не найдено</div>';
          $$('[data-gift-to]', box).forEach((b) => b.onclick = () => {
            toUser = users.find((u) => u.id === Number(b.dataset.giftTo));
            $('#gift-target', root).innerHTML = `<div class="user-result">${avatarHtml(toUser, 'sm')}
              <div class="user-result-info"><div class="user-result-name">${displayNameHtml(toUser)}</div><div class="user-result-sub">ID ${toUser.id}</div></div></div>`;
          });
        } catch { /* ignore */ }
      };
      $('#gift-search', root).oninput = search;
      $('#gift-search', root).focus();
    }
    $('#gift-send', root).onclick = async () => {
      const err = $('#gift-error', root); err.classList.add('hidden');
      if (!toUser) { err.textContent = 'Выберите получателя'; err.classList.remove('hidden'); return; }
      try {
        const { gift, balance } = await api('/gifts', { method: 'POST', body: {
          to_user_id: toUser.id, gift_key: giftKey, text: $('#gift-note', root).value } });
        state.balance = { ...state.balance, ...balance };
        state.myGifts.unshift(gift);
        close();
        if (state.rightTab === 'gifts') renderRightPanel(); else renderMeCard();
        toast(`🎁 Подарок отправлен для ${toUser.nickname}!`, 'success');
      } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    };
  });
}

/* ==================== Безопасность и восстановление ==================== */

function openChangePasswordModal() {
  openModal('🔐 Смена пароля', `
    <form id="cp-form">
      <label class="field"><span>Текущий пароль</span><input id="cp-current" type="password" required autocomplete="current-password" /></label>
      <label class="field"><span>Новый пароль <em>от 6 символов</em></span><input id="cp-new" type="password" required autocomplete="new-password" /></label>
      <label class="field"><span>Повторите новый пароль</span><input id="cp-repeat" type="password" required autocomplete="new-password" /></label>
      <div id="cp-error" class="form-error hidden"></div>
      <button class="btn btn-primary btn-block" type="submit">Изменить пароль</button>
    </form>`, (root, close) => {
    $('#cp-form', root).onsubmit = async (e) => {
      e.preventDefault();
      const err = $('#cp-error', root); err.classList.add('hidden');
      if ($('#cp-new', root).value !== $('#cp-repeat', root).value) {
        err.textContent = 'Пароли не совпадают'; err.classList.remove('hidden'); return;
      }
      try {
        const res = await api('/users/me/password', { method: 'POST', body: {
          current_password: $('#cp-current', root).value, new_password: $('#cp-new', root).value } });
        close(); toast(res.message || 'Пароль изменён', 'success');
      } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    };
  });
}

function openChangePhoneModal() {
  openModal('📱 Смена номера телефона', `
    <form id="cph-form">
      <label class="field"><span>Подтвердите пароль</span><input id="cph-pass" type="password" required autocomplete="current-password" /></label>
      <label class="field"><span>Новый номер <em>только Россия</em></span>
        <div class="input-prefix"><span>🇷🇺 +7</span><input id="cph-phone" type="tel" placeholder="(916) 123-45-67" required /></div></label>
      <small class="hint">Регион для погоды определится заново по коду оператора.</small>
      <div id="cph-error" class="form-error hidden"></div>
      <button class="btn btn-primary btn-block" type="submit">Сменить номер</button>
    </form>`, (root, close) => {
    $('#cph-phone', root).addEventListener('input', (e) => maskPhoneInput(e.target));
    $('#cph-form', root).onsubmit = async (e) => {
      e.preventDefault();
      const err = $('#cph-error', root); err.classList.add('hidden');
      try {
        const res = await api('/users/me/phone', { method: 'POST', body: {
          password: $('#cph-pass', root).value,
          new_phone: '+7' + $('#cph-phone', root).value.replace(/\D/g, '') } });
        syncMe(res.user); close(); toast(res.message || 'Номер изменён', 'success');
      } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    };
  });
}

function openBindEmailModal() {
  let email = state.me.email || '';
  openModal('✉️ Привязка почты для восстановления', `
    <p class="section-text" style="margin-top:0">На привязанную почту приходит 6-значный код для сброса пароля, если вы его забудете.</p>
    <form id="be-form">
      <label class="field"><span>Электронная почта</span><input id="be-email" type="email" value="${escapeHtml(email)}" placeholder="name@example.ru" required /></label>
      <button class="btn btn-primary btn-block" id="be-request" type="button">Отправить код</button>
      <div id="be-code-wrap" class="hidden">
        <label class="field"><span>Код из письма</span><input id="be-code" inputmode="numeric" maxlength="6" placeholder="123456" autocomplete="one-time-code" /></label>
        <button class="btn btn-primary btn-block" type="submit">Подтвердить почту</button>
      </div>
      <div id="be-error" class="form-error hidden"></div>
    </form>`, (root, close) => {
    const err = $('#be-error', root);
    $('#be-request', root).onclick = async () => {
      err.classList.add('hidden');
      email = $('#be-email', root).value.trim();
      try {
        const res = await api('/users/me/email/request', { method: 'POST', body: { email } });
        $('#be-code-wrap', root).classList.remove('hidden');
        toast(res.demo_code ? `Демо-код: ${res.demo_code}` : res.message, 'success');
      } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    };
    $('#be-form', root).onsubmit = async (e) => {
      e.preventDefault(); err.classList.add('hidden');
      try {
        const res = await api('/users/me/email/verify', { method: 'POST', body: { email, code: $('#be-code', root).value.trim() } });
        syncMe(res.user); close(); toast(res.message, 'success');
      } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    };
  });
}

function openForgotModal() {
  openModal('🔑 Забыли пароль?', `
    <p class="section-text" style="margin-top:0">Введите привязанную почту — придёт 6-значный код, по которому можно задать новый пароль.</p>
    <form id="fg-form">
      <label class="field"><span>Почта</span><input id="fg-email" type="email" placeholder="name@example.ru" required /></label>
      <button class="btn btn-primary btn-block" id="fg-request" type="button">Отправить код</button>
      <div id="fg-reset" class="hidden">
        <label class="field"><span>Код из письма</span><input id="fg-code" inputmode="numeric" maxlength="6" placeholder="123456" /></label>
        <label class="field"><span>Новый пароль <em>от 6 символов</em></span><input id="fg-new" type="password" required autocomplete="new-password" /></label>
        <button class="btn btn-primary btn-block" type="submit">Сбросить пароль</button>
      </div>
      <div id="fg-error" class="form-error hidden"></div>
    </form>`, (root, close) => {
    const err = $('#fg-error', root);
    $('#fg-request', root).onclick = async () => {
      err.classList.add('hidden');
      try {
        const res = await api('/auth/forgot/request', { method: 'POST', body: { email: $('#fg-email', root).value.trim() } });
        $('#fg-reset', root).classList.remove('hidden');
        toast(res.demo_code ? `Демо-код: ${res.demo_code}` : res.message, 'success');
      } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    };
    $('#fg-form', root).onsubmit = async (e) => {
      e.preventDefault(); err.classList.add('hidden');
      try {
        const res = await api('/auth/forgot/reset', { method: 'POST', body: {
          email: $('#fg-email', root).value.trim(), code: $('#fg-code', root).value.trim(),
          new_password: $('#fg-new', root).value } });
        close(); toast(res.message, 'success');
      } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    };
  });
}

/* ==================== Панель владельца ==================== */

function renderAdminPanel(body) {
  const stats = state.adminStats || {};
  const isOwner = !!state.me?.is_owner;
  body.innerHTML = `
    <div class="panel-card">
      <h4 class="panel-card-title">👑 ${isOwner ? 'Панель владельца' : 'Панель администратора'}</h4>
      <div class="admin-stats">
        <span>Пользователей: <b>${stats.users ?? '…'}</b></span>
        <span>Чатов: <b>${stats.chats ?? '…'}</b></span>
        <span>Сообщений: <b>${stats.messages ?? '…'}</b></span>
        <span>Верифицированных: <b>${stats.verified ?? '…'}</b></span>
        <span>Писем: <b>${stats.mails ?? '…'}</b></span>
      </div>
      <small class="hint">Абсолютные права: переход на любые аккаунты без пароля, верификация, выдача доступа друзьям, блокировки, удаление профилей и журнал всех действий.</small>
    </div>
    <div class="panel-card">
      <h4 class="panel-card-title">Пользователи</h4>
      <div id="admin-users"><div class="empty-hint">Загрузка…</div></div>
    </div>
    ${isOwner ? `<div class="panel-card">
      <h4 class="panel-card-title">📜 Журнал действий (все логи сохраняются)</h4>
      <div class="log-tools">
        <input id="log-filter-action" placeholder="Действие (ban, login…)" />
        <button class="btn btn-ghost btn-sm" id="logs-reload">Обновить</button>
        <button class="btn btn-ghost btn-sm" id="logs-export">Экспорт .txt</button>
      </div>
      <div id="admin-logs"><div class="empty-hint">Загрузка…</div></div>
    </div>
    <div class="panel-card">
      <h4 class="panel-card-title">📬 Локальный ящик кодов (демо-режим)</h4>
      <div id="admin-outbox"><button class="btn btn-ghost btn-sm" id="admin-outbox-load">Показать письма</button></div>
    </div>` : ''}`;

  api('/admin/users').then(({ users }) => {
    const box = $('#admin-users');
    if (!box) return;
    const canVerify = isOwner || state.me.can_verify;
    const canModerate = isOwner || state.me.can_moderate;
    const canImpersonate = isOwner || state.me.can_impersonate;
    box.innerHTML = users.map((u) => `
      <div class="admin-user ${u.is_banned ? 'banned' : ''}">
        <div class="admin-user-top">${avatarHtml(u, 'sm')}
          <div class="user-result-info"><div class="user-result-name">${displayNameHtml(u)}${u.is_owner ? '<span class="creator-tag">владелец</span>' : ''}${bannedBadge(u)}</div>
            <div class="user-result-sub">ID ${u.id} · ${escapeHtml(formatPhone(u.phone))}${u.email ? ' · ' + escapeHtml(u.email) : ''}</div></div>
        </div>
        <div class="admin-user-actions">
          ${canVerify ? `<button class="btn btn-sm ${u.is_verified ? 'btn-primary' : 'btn-ghost'}" data-adm-verify="${u.id}" data-val="${u.is_verified ? 0 : 1}">${u.is_verified ? '✓ Верифицирован' : 'Выдать ✓'}</button>
            <button class="btn btn-sm ${u.can_verify ? 'btn-primary' : 'btn-ghost'}" data-adm-canverify="${u.id}" data-val="${u.can_verify ? 0 : 1}">Право ✓</button>` : ''}
          ${isOwner ? `<button class="btn btn-sm ${u.is_admin ? 'btn-primary' : 'btn-ghost'}" data-adm-admin="${u.id}" data-val="${u.is_admin ? 0 : 1}">Админ</button>
            <button class="btn btn-sm ${u.can_moderate ? 'btn-primary' : 'btn-ghost'}" data-adm-mod="${u.id}" data-val="${u.can_moderate ? 0 : 1}">Блокировки</button>
            <button class="btn btn-sm ${u.can_impersonate ? 'btn-primary' : 'btn-ghost'}" data-adm-imp="${u.id}" data-val="${u.can_impersonate ? 0 : 1}">Вход в аккаунты</button>` : ''}
          ${isOwner && !u.is_owner ? `<button class="btn btn-sm ${u.is_creator ? 'btn-primary' : 'btn-ghost'}" data-adm-creator="${u.id}" data-val="${u.is_creator ? 0 : 1}">Создатель</button>` : ''}
          ${isOwner && !u.is_owner ? `<button class="btn btn-ghost btn-sm" data-adm-diamonds="${u.id}">+💎</button>` : ''}
          ${canImpersonate && !u.is_owner && (!u.is_admin || isOwner) ? `<button class="btn btn-ghost btn-sm" data-adm-enter="${u.id}" data-name="${escapeHtml(u.nickname)}">Войти как</button>` : ''}
          ${canModerate && !u.is_owner ? `<button class="btn btn-sm ${u.is_banned ? 'btn-primary' : 'btn-danger'}" data-adm-ban="${u.id}" data-banned="${u.is_banned ? 1 : 0}">${u.is_banned ? 'Разбанить' : 'Забанить'}</button>
            <button class="btn btn-danger btn-sm" data-adm-delete="${u.id}" data-name="${escapeHtml(u.nickname)}">Удалить</button>` : ''}
        </div>
      </div>`).join('');
    const patch = async (id, payload) => {
      try {
        const { user } = await api(`/admin/users/${id}`, { method: 'PATCH', body: payload });
        state.cachedUsers.set(user.id, user);
        state.chats.forEach((c) => { if (c.direct_user?.id === user.id) c.direct_user = user; });
        if (user.id === state.me.id) syncMe(user); else { renderChatList(); renderMessages(false); }
        renderAdminPanel($('#right-body'));
        toast('Права обновлены', 'success');
      } catch (e) { toast(e.message, 'error'); }
    };
    const bind = (attr, key) => $$(`[${attr}]`, box).forEach((b) => b.onclick = () => patch(b.dataset[attr], { [key]: !!Number(b.dataset.val) }));
    bind('adm-verify', 'is_verified');
    bind('adm-canverify', 'can_verify');
    bind('adm-admin', 'is_admin');
    bind('adm-mod', 'can_moderate');
    bind('adm-imp', 'can_impersonate');
    bind('adm-creator', 'is_creator');

    $$('[data-adm-diamonds]', box).forEach((b) => b.onclick = () => {
      openModal('Начислить алмазы', `<form id="adm-d-form"><label class="field"><span>Количество алмазов</span>
        <input id="adm-d-amount" type="number" value="100" min="-100000" max="100000" required /></label>
        <div id="adm-d-error" class="form-error hidden"></div><button class="btn btn-primary btn-block" type="submit">Начислить</button></form>`, (r, close) => {
        $('#adm-d-form', r).onsubmit = async (ev) => {
          ev.preventDefault();
          try {
            await api(`/admin/users/${b.dataset.admDiamonds}/diamonds`, { method: 'POST', body: { amount: Number($('#adm-d-amount', r).value) } });
            close(); toast('Баланс обновлён', 'success');
          } catch (e) { $('#adm-d-error', r).textContent = e.message; $('#adm-d-error', r).classList.remove('hidden'); }
        };
      });
    });

    $$('[data-adm-ban]', box).forEach((b) => b.onclick = () => {
      const banned = b.dataset.banned === '1';
      openModal(banned ? 'Разблокировать аккаунт?' : 'Заблокировать аккаунт?', banned
        ? `<p style="color:var(--text-2)">Пользователь ID ${b.dataset.admBan} снова сможет входить и общаться.</p>`
        : `<label class="field"><span>Причина блокировки</span><input id="ban-reason" maxlength="240" placeholder="Нарушение правил" /></label>`, (r, close) => {
        const act = async () => {
          try {
            await api(`/admin/users/${b.dataset.admBan}/${banned ? 'unban' : 'ban'}`, {
              method: 'POST', body: banned ? {} : { reason: $('#ban-reason', r)?.value || '' },
            });
            close(); toast(banned ? 'Пользователь разблокирован' : 'Пользователь заблокирован', 'success');
            renderAdminPanel($('#right-body'));
          } catch (e) { toast(e.message, 'error'); }
        };
        if (banned) {
          const btn = document.createElement('button');
          btn.className = 'btn btn-primary btn-block'; btn.textContent = 'Разбанить'; btn.onclick = act;
          $('.modal-body', r).append(btn);
        } else {
          $('#ban-reason', r).addEventListener('keydown', (ev) => { if (ev.key === 'Enter') act(); });
          const btn = document.createElement('button');
          btn.className = 'btn btn-danger btn-block'; btn.textContent = 'Забанить'; btn.onclick = act;
          $('.modal-body', r).append(btn);
        }
      });
    });

    $$('[data-adm-delete]', box).forEach((b) => b.onclick = () => {
      openModal('Удалить профиль?', `<p style="color:var(--text-2);line-height:1.5">Аккаунт «${escapeHtml(b.dataset.name)}» (ID ${b.dataset.admDelete}) будет удалён навсегда вместе с сессиями, историями и личными чатами. Действие запишется в журнал.</p>
        <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-ghost" id="del-cancel">Отмена</button><button class="btn btn-danger" id="del-ok">Удалить профиль</button></div>`, (r, close) => {
        $('#del-cancel', r).onclick = close;
        $('#del-ok', r).onclick = async () => {
          try {
            await api(`/admin/users/${b.dataset.admDelete}`, { method: 'DELETE' });
            close(); toast('Профиль удалён', 'success'); renderAdminPanel($('#right-body'));
          } catch (e) { toast(e.message, 'error'); }
        };
      });
    });

    $$('[data-adm-enter]', box).forEach((b) => b.onclick = () => enterAccount(Number(b.dataset.admEnter), b.dataset.name));
  }).catch((e) => { const box = $('#admin-users'); if (box) box.innerHTML = `<div class="empty-hint">${escapeHtml(e.message)}</div>`; });

  if (isOwner) {
    const loadLogs = async () => {
      const action = $('#log-filter-action')?.value.trim() || '';
      try {
        const { logs } = await api(`/admin/logs?limit=200&action=${encodeURIComponent(action)}`);
        state.adminLogs = logs;
        const box = $('#admin-logs');
        if (!box) return;
        box.innerHTML = logs.length ? logs.map((l) => `
          <div class="log-row"><span class="log-time">${formatListTime(l.created_at)}</span>
            <span class="log-actor">${escapeHtml(l.actor_nickname)} <small>ID ${l.actor_id ?? '—'}</small></span>
            <span class="log-action">${escapeHtml(l.action)}</span>
            ${l.target_id ? `<span class="log-target">→ ${escapeHtml(l.target_type || '')} #${escapeHtml(l.target_id)}</span>` : ''}
            ${l.details ? `<div class="log-details">${escapeHtml(JSON.stringify(l.details))}</div>` : ''}
          </div>`).join('') : '<div class="empty-hint">Записей нет</div>';
      } catch (e) { toast(e.message, 'error'); }
    };
    $('#logs-reload').onclick = loadLogs;
    $('#log-filter-action').oninput = () => { clearTimeout(state._logTimer); state._logTimer = setTimeout(loadLogs, 300); };
    $('#logs-export').onclick = () => {
      const lines = (state.adminLogs || []).map((l) =>
        `${l.created_at} | ${l.actor_nickname} (ID ${l.actor_id ?? '-'}) | ${l.action} | ${l.target_type || ''}:${l.target_id || ''} | ${l.details ? JSON.stringify(l.details) : ''} | IP ${l.ip || '-'}`);
      const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `telega-logs-${new Date().toISOString().slice(0, 10)}.txt`;
      a.click(); URL.revokeObjectURL(a.href);
    };
    loadLogs();
  }

  $('#admin-outbox-load')?.addEventListener('click', async () => {
    try {
      const { mails, smtp } = await api('/admin/outbox?limit=30');
      const box = $('#admin-outbox');
      box.innerHTML = smtp
        ? '<div class="empty-hint">Используется реальная SMTP-отправка, локальный ящик пуст</div>'
        : (mails.length ? mails.map((m) => `<div class="mail-item"><b>${escapeHtml(m.to_email)}</b> · ${escapeHtml(m.subject)}
            <div class="hint">${escapeHtml(m.text)}</div><small>${formatListTime(m.created_at)}</small></div>`).join('')
          : '<div class="empty-hint">Писем пока нет</div>');
    } catch (e) { toast(e.message, 'error'); }
  });
}

async function enterAccount(userId, nickname) {
  openModal(`Войти как «${escapeHtml(nickname || 'пользователь')}»?`, `
    <p style="color:var(--text-2);line-height:1.5">Вы перейдёте на аккаунт ID ${userId} без пароля и без уведомления пользователя. Все действия будут записаны в журнал. В любой момент можно вернуться в аккаунт владельца кнопкой сверху.</p>
    <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-ghost" id="ea-cancel">Отмена</button><button class="btn btn-primary" id="ea-ok">Войти в аккаунт</button></div>`, (root, close) => {
    $('#ea-cancel', root).onclick = close;
    $('#ea-ok', root).onclick = async () => {
      try {
        if (!state.impersonatedBy && state.me?.is_owner) {
          localStorage.setItem('telega_owner_token', state.token);
          state.impersonatedBy = '@' + (state.me.username || 'admin');
          localStorage.setItem('telega_impersonated_by', state.impersonatedBy);
        }
        const { token, user } = await api('/admin/impersonate', { method: 'POST', body: { user_id: userId } });
        state.token = token;
        localStorage.setItem('telega_token', token);
        close();
        state.ws?.close(); state.ws = null;
        await bootstrap();
        toast(`Вы вошли в аккаунт ${user.nickname} (ID ${user.id})`, 'success');
      } catch (e) { toast(e.message, 'error'); }
    };
  });
}

async function saveSettings(patch) {
  try {
    const { user } = await api('/users/me', { method: 'PATCH', body: { settings: patch } });
    state.me = user;
    state.settings = { ...DEFAULT_SETTINGS, ...(user.settings || {}) };
    applySettings();
    renderRightPanel();
    renderNews();
  } catch (err) { toast(err.message, 'error'); }
}

/* ==================== Информация о чате ==================== */

function toggleInfo(force) {
  state.infoOpen = force ?? !state.infoOpen;
  $('#info-panel').classList.toggle('hidden', !state.infoOpen);
  if (state.infoOpen) { renderInfoPanel(); if (state.activeChatId) loadMembers(state.activeChatId); }
}

function renderInfoPanel() {
  const chat = activeChat();
  if (!state.infoOpen || !chat) return;
  const entity = chatAvatarEntity(chat);
  const membersHtml = chat.type === 'direct' || chat.system_key ? '' : `
    <div class="section"><div class="section-title">Участники · ${chat.members_count}</div>
      ${state.members.map((m) => `<div class="member-row">${avatarHtml(m, 'sm')}
        <div class="member-row-info"><div class="member-row-name">${displayNameHtml(m)}${m.role === 'owner' ? '<span class="role-tag">владелец</span>' : m.role === 'admin' ? '<span class="role-tag">админ</span>' : ''}</div>
        <div class="member-row-sub">ID ${m.id}${m.username ? ' · @' + escapeHtml(m.username) : ''}</div></div>
        ${canManage(chat) && m.role !== 'owner' && m.user_id !== state.me.id ? `<button class="icon-btn" data-remove-member="${m.user_id}" title="Удалить">✕</button>` : ''}
      </div>`).join('')}
    </div>`;
  $('#info-panel').innerHTML = `
    <div class="panel-header"><h3>Информация о чате</h3><button class="icon-btn" id="close-info">✕</button></div>
    <div class="panel-hero">${avatarHtml(entity, 'xl', { badge: chat.type !== 'direct' && !chat.system_key })}
      <h2>${chat.type === 'direct' ? displayNameHtml(chat.direct_user || { nickname: chat.display_title }) : escapeHtml(chat.display_title)}${chat.type !== 'direct' ? verifiedBadge(chat) : ''}</h2>
      <div class="handle">${chat.username ? '@' + escapeHtml(chat.username) : chat.direct_user?.id ? 'ID ' + chat.direct_user.id : 'без @username'}</div>
      <div class="sub">${chat.system_key?.startsWith('support:') ? 'Обязательный чат · ИИ' : chat.system_key?.startsWith('saved:') ? 'Обязательный чат · только вы' : chat.type === 'channel' ? 'Канал' : chat.type === 'group' ? 'Группа' : 'Личный чат'}</div>
      <div class="panel-actions">
        ${chat.direct_user?.id ? '<button class="btn btn-ghost btn-sm" id="info-gift">🎁 Подарок</button>' : ''}
        ${canManage(chat) && chat.type !== 'direct' && !chat.system_key ? '<button class="btn btn-ghost btn-sm" id="edit-chat">✎ Изменить</button>' : ''}
        ${canManage(chat) && chat.type !== 'direct' && !chat.system_key ? '<button class="btn btn-ghost btn-sm" id="add-member">＋ Добавить</button>' : ''}
        ${chat.role === 'owner' && !chat.system_key ? '<button class="btn btn-danger btn-sm" id="delete-chat">Удалить чат</button>' : ''}
        ${chat.type !== 'direct' && !chat.system_key && chat.role && chat.role !== 'owner' ? '<button class="btn btn-danger btn-sm" id="leave-chat">Выйти</button>' : ''}
      </div>
    </div>
    ${chat.description ? `<div class="section"><div class="section-title">Описание</div><p class="section-text">${escapeHtml(chat.description)}</p></div>` : ''}
    ${membersHtml}`;
  $('#close-info').onclick = () => toggleInfo(false);
  $('#info-gift')?.addEventListener('click', () => openGiftModal(chat.direct_user));
  $('#edit-chat')?.addEventListener('click', () => openChatEditModal(chat));
  $('#add-member')?.addEventListener('click', () => openAddMemberModal(chat));
  $('#delete-chat')?.addEventListener('click', () => confirmDeleteChat(chat));
  $('#leave-chat')?.addEventListener('click', () => leaveChat(chat));
  $$('[data-remove-member]').forEach((b) => b.onclick = () => removeMember(chat, Number(b.dataset.removeMember)));
}

/* ==================== Модальные окна ==================== */

function openModal(title, contentHtml, onMount) {
  closeModal();
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `<div class="modal"><div class="modal-header"><h3>${escapeHtml(title)}</h3><button class="icon-btn" id="modal-close">✕</button></div><div class="modal-body">${contentHtml}</div></div>`;
  $('#modal-root').append(backdrop);
  const close = () => backdrop.remove();
  $('#modal-close', backdrop).onclick = close;
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
  function onEsc(e) { if (e.key === 'Escape') close(); }
  document.addEventListener('keydown', onEsc);
  const origRemove = backdrop.remove.bind(backdrop);
  backdrop.remove = () => { document.removeEventListener('keydown', onEsc); origRemove(); };
  onMount?.(backdrop, close);
}
function closeModal() { $('#modal-root').innerHTML = ''; }

function openProfileModal() {
  const me = state.me;
  openModal('Мой профиль', `
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:18px">
      <div id="profile-avatar">${avatarHtml(me, 'lg')}</div>
      <div style="display:flex;flex-direction:column;gap:7px;align-items:flex-start">
        <span class="id-tag">ID ${me.id}</span>
        <label class="btn btn-ghost btn-sm" style="cursor:pointer">📷 Загрузить аватарку<input id="avatar-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden" /></label>
        ${me.avatar_url ? '<button class="btn btn-danger btn-sm" id="remove-avatar">Удалить аватарку</button>' : ''}
      </div>
    </div>
    <form id="profile-form">
      <label class="field"><span>Имя / никнейм <em>любой язык, эмодзи</em></span>
        <input id="p-nickname" value="${escapeHtml(me.nickname)}" maxlength="64" required /></label>
      <label class="field"><span>@username <em>уникальный, от 5 символов</em></span>
        <div class="input-prefix"><span>@</span><input id="p-username" value="${escapeHtml(me.username || '')}" placeholder="alice_chat" autocapitalize="off" spellcheck="false" /></div>
        <small class="hint">Только латиница a-z, цифры и «_», первым — буква. Один @username — у одного человека.</small>
      </label>
      <label class="field"><span>Регион для погоды</span><select id="p-region">
        ${regionsList.map((r) => `<option value="${escapeHtml(r.region)}" ${r.region === me.region ? 'selected' : ''}>${escapeHtml(r.region)} (${escapeHtml(r.city)})</option>`).join('')}
      </select></label>
      <label class="field"><span>О себе</span><textarea id="p-bio" rows="2" maxlength="240" placeholder="Расскажите немного о себе">${escapeHtml(me.bio || '')}</textarea></label>
      <div id="profile-error" class="form-error hidden"></div>
      <button class="btn btn-primary btn-block" type="submit">Сохранить</button>
    </form>
    <div class="profile-gifts-block">
      <div class="profile-gifts-head"><h4>🎁 Подарки и донаты</h4>
        <button class="btn btn-ghost btn-sm" id="profile-all-gifts">Все подарки →</button></div>
      <div id="profile-gifts-list" class="gift-log-list"><div class="hint">Загрузка…</div></div>
    </div>`, (root, close) => {
  $('#profile-all-gifts', root).onclick = () => { close(); openMyGiftsModal('in'); };
  api('/gifts?direction=in').then(({ gifts }) => {
    const box = $('#profile-gifts-list', root);
    if (!box) return;
    box.innerHTML = gifts.length
      ? gifts.slice(0, 12).map((g) => giftRowHtml(g, 'in')).join('')
        + (gifts.length > 12 ? `<div class="hint" style="margin-top:6px">И ещё ${gifts.length - 12} — нажмите «Все подарки»</div>` : '')
      : '<div class="hint">Вам пока никто не дарил подарки</div>';
  }).catch(() => {});
  $('#avatar-input', root).onchange = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      const { user } = await uploadFile(file, true);
      state.me = user; state.cachedUsers.set(user.id, user);
      $('#profile-avatar', root).innerHTML = avatarHtml(user, 'lg');
      renderMeCard(); renderChatList(); renderRightPanel(); if (state.infoOpen) renderInfoPanel();
      toast('Аватарка обновлена', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };
  $('#remove-avatar', root)?.addEventListener('click', async () => {
    const { user } = await api('/users/me/avatar', { method: 'DELETE' });
    state.me = user; close(); openProfileModal(); renderMeCard(); renderRightPanel(); toast('Аватарка удалена');
  });
  $('#profile-form', root).onsubmit = async (e) => {
    e.preventDefault();
    const error = $('#profile-error', root); error.classList.add('hidden');
    try {
      const { user } = await api('/users/me', { method: 'PATCH', body: {
        nickname: $('#p-nickname', root).value,
        username: $('#p-username', root).value.trim().replace(/^@/, '') || null,
        region: $('#p-region', root).value,
        bio: $('#p-bio', root).value,
      } });
      state.me = user; state.cachedUsers.set(user.id, user);
      renderMeCard(); renderChatList(); renderRightPanel(); renderMessages(false);
      close(); toast('Профиль сохранён', 'success');
    } catch (err) { error.textContent = err.message; error.classList.remove('hidden'); }
  };
});
}

async function startDirect(userId) {
  try {
    const { chat } = await api('/chats/direct', { method: 'POST', body: { user_id: userId } });
    updateChatInList(chat);
    selectChat(chat.id);
  } catch (err) { toast(err.message, 'error'); }
}

async function openSupportChat() {
  const { chat } = await api('/chats/support', { method: 'POST', body: {} });
  updateChatInList(chat);
  selectChat(chat.id);
}

function openNewChatModal() {
  let tab = 'direct';
  let closeFn = () => {};
  const render = (root) => {
    $$('.modal-tabs .tab', root).forEach((t) => t.classList.toggle('active', t.dataset.tab === tab));
    const body = $('#new-chat-body', root);
    if (tab === 'direct') {
      body.innerHTML = `
        <label class="field"><span>ID, @username или имя человека</span>
          <div class="input-prefix"><span>⌕</span><input id="find-user" placeholder="Например, 2 или alice_chat" /></div>
          <small class="hint">Каждый аккаунт имеет свой ID, начиная с 1.</small>
        </label><div id="user-results"><div class="empty-hint">Введите минимум 1 символ</div></div>`;
      const search = async () => {
        const q = $('#find-user', root).value.trim();
        const box = $('#user-results', root);
        if (!q) { box.innerHTML = '<div class="empty-hint">Введите ID, @username или имя</div>'; return; }
        const { users } = await api(`/users/search?q=${encodeURIComponent(q)}`);
        box.innerHTML = users.map((u) => `
          <button class="user-pick" data-pick-user="${u.id}">${avatarHtml(u, 'sm')}
            <div class="user-pick-info"><div class="user-pick-name">${escapeHtml(u.nickname)}</div>
            <div class="user-pick-sub">ID ${u.id} · ${u.username ? '@' + escapeHtml(u.username) : u.login || ''}</div></div>
            <span style="color:var(--accent)">→</span></button>`).join('') || '<div class="empty-hint">Никого не найдено</div>';
        $$('[data-pick-user]', box).forEach((b) => b.onclick = () => { closeFn(); startDirect(Number(b.dataset.pickUser)); });
      };
      $('#find-user', root).oninput = search;
      $('#find-user', root).focus();
    } else if (tab === 'group') {
      body.innerHTML = `<form id="create-group-form">
        <label class="field"><span>Название группы</span><input id="g-title" maxlength="80" placeholder="Например, Друзья" required /></label>
        <label class="field"><span>Описание <em>необязательно</em></span><textarea id="g-desc" rows="2" maxlength="240"></textarea></label>
        <label class="field"><span>Пригласить участников</span><div class="input-prefix"><span>⌕</span><input id="g-search" placeholder="ID, @username или имя" /></div></label>
        <div id="g-selected" class="chips"></div><div id="g-results" style="margin-top:8px;max-height:200px;overflow-y:auto"></div>
        <div id="g-error" class="form-error hidden"></div>
        <button class="btn btn-primary btn-block" type="submit" style="margin-top:14px">Создать группу</button></form>`;
      const selected = new Map();
      const updateChips = () => {
        $('#g-selected', root).innerHTML = [...selected.values()].map((u) =>
          `<span class="chip">${escapeHtml(u.nickname)} <button type="button" data-unpick="${u.id}" style="color:inherit">✕</button></span>`).join('');
        $$('[data-unpick]', root).forEach((b) => b.onclick = () => { selected.delete(Number(b.dataset.unpick)); updateChips(); showResults(); });
      };
      const showResults = async () => {
        const q = $('#g-search', root).value.trim();
        const box = $('#g-results', root);
        if (q.length < 1) { box.innerHTML = '<div class="empty-hint">Введите ID или имя</div>'; return; }
        const { users } = await api(`/users/search?q=${encodeURIComponent(q)}`);
        box.innerHTML = users.filter((u) => u.id !== state.me.id).map((u) => `
          <button type="button" class="user-pick ${selected.has(u.id) ? 'selected' : ''}" data-pick="${u.id}">${avatarHtml(u, 'sm')}
            <div class="user-pick-info"><div class="user-pick-name">${escapeHtml(u.nickname)}</div><div class="user-pick-sub">ID ${u.id}</div></div>
            <span>${selected.has(u.id) ? '✓' : '＋'}</span></button>`).join('') || '<div class="empty-hint">Никого не найдено</div>';
        $$('[data-pick]', box).forEach((b) => b.onclick = () => {
          const u = users.find((x) => x.id === Number(b.dataset.pick));
          if (selected.has(u.id)) selected.delete(u.id); else selected.set(u.id, u);
          updateChips(); showResults();
        });
      };
      $('#g-search', root).oninput = showResults;
      $('#create-group-form', root).onsubmit = async (e) => {
        e.preventDefault();
        try {
          const { chat } = await api('/chats/group', { method: 'POST', body: {
            title: $('#g-title', root).value, description: $('#g-desc', root).value, member_ids: [...selected.keys()] } });
          state.chats.unshift(chat); closeFn(); selectChat(chat.id); toast('Группа создана', 'success');
        } catch (err) { $('#g-error', root).textContent = err.message; $('#g-error', root).classList.remove('hidden'); }
      };
    } else {
      body.innerHTML = `<form id="create-channel-form">
        <label class="field"><span>Название канала</span><input id="c-title" maxlength="80" placeholder="Мой канал" required /></label>
        <label class="field"><span>@username канала <em>необязательно</em></span>
          <div class="input-prefix"><span>@</span><input id="c-username" placeholder="my_channel" autocapitalize="off" /></div>
          <small class="hint">От 5 символов, только латиница, цифры и «_».</small></label>
        <label class="field"><span>Описание</span><textarea id="c-desc" rows="2" maxlength="240"></textarea></label>
        <div id="c-error" class="form-error hidden"></div>
        <button class="btn btn-primary btn-block" type="submit">Создать канал</button></form>`;
      $('#create-channel-form', root).onsubmit = async (e) => {
        e.preventDefault();
        try {
          const { chat } = await api('/chats/channel', { method: 'POST', body: {
            title: $('#c-title', root).value, username: $('#c-username', root).value.trim().replace(/^@/, '') || null,
            description: $('#c-desc', root).value } });
          state.chats.unshift(chat); closeFn(); selectChat(chat.id);
          toast('Канал создан! Подписчиков можно добавить в информации чата', 'success');
        } catch (err) { $('#c-error', root).textContent = err.message; $('#c-error', root).classList.remove('hidden'); }
      };
    }
  };
  openModal('Новый чат', `
    <div class="modal-tabs">
      <button class="tab active" data-tab="direct">Личный чат</button>
      <button class="tab" data-tab="group">Группа</button>
      <button class="tab" data-tab="channel">Канал</button>
    </div><div id="new-chat-body"></div>`, (root, close) => {
    closeFn = close;
    $$('.modal-tabs .tab', root).forEach((t) => t.onclick = () => { tab = t.dataset.tab; render(root); });
    render(root);
  });
}

function openChatEditModal(chat) {
  openModal('Изменить ' + (chat.type === 'channel' ? 'канал' : 'группу'), `
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:18px">
      <div id="chat-avatar-preview">${avatarHtml(chat, 'lg', { badge: true })}</div>
      <div style="display:flex;flex-direction:column;gap:7px">
        <label class="btn btn-ghost btn-sm" style="cursor:pointer">📷 Загрузить аватарку<input id="chat-avatar-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden" /></label>
        ${chat.avatar_url ? '<button class="btn btn-danger btn-sm" id="chat-avatar-remove">Удалить</button>' : ''}
      </div>
    </div>
    <form id="chat-edit-form">
      <label class="field"><span>Название</span><input id="e-title" value="${escapeHtml(chat.title || '')}" maxlength="80" required /></label>
      ${chat.role === 'owner' ? `<label class="field"><span>@username <em>необязательно</em></span><div class="input-prefix"><span>@</span><input id="e-username" value="${escapeHtml(chat.username || '')}" placeholder="my_chat" /></div></label>` : ''}
      <label class="field"><span>Описание</span><textarea id="e-desc" rows="2" maxlength="240">${escapeHtml(chat.description || '')}</textarea></label>
      <div id="e-error" class="form-error hidden"></div>
      <button class="btn btn-primary btn-block" type="submit">Сохранить</button>
    </form>`, (root, close) => {
  $('#chat-avatar-input', root).onchange = async (ev) => {
    const file = ev.target.files?.[0]; if (!file) return;
    try {
      const fd = new FormData(); fd.append('avatar', file);
      const { chat: updated } = await api(`/chats/${chat.id}/avatar`, { method: 'POST', formData: fd });
      updateChatInList(updated); renderChatHeader(updated); renderInfoPanel();
      $('#chat-avatar-preview', root).innerHTML = avatarHtml(updated, 'lg', { badge: true });
      toast('Аватарка обновлена', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };
  $('#chat-avatar-remove', root)?.addEventListener('click', async () => {
    const { chat: updated } = await api(`/chats/${chat.id}/avatar`, { method: 'DELETE' });
    updateChatInList(updated); close(); openChatEditModal(updated);
  });
  $('#chat-edit-form', root).onsubmit = async (ev) => {
    ev.preventDefault();
    const body = { title: $('#e-title', root).value, description: $('#e-desc', root).value };
    if ($('#e-username', root)) body.username = $('#e-username', root).value.trim().replace(/^@/, '') || null;
    try {
      const { chat: updated } = await api(`/chats/${chat.id}`, { method: 'PATCH', body });
      updateChatInList(updated); renderChatHeader(updated); close(); renderInfoPanel(); toast('Сохранено', 'success');
    } catch (err) { $('#e-error', root).textContent = err.message; $('#e-error', root).classList.remove('hidden'); }
  };
});
}

function openAddMemberModal(chat) {
  openModal(chat.type === 'channel' ? 'Добавить подписчика' : 'Добавить участника', `
    <label class="field"><span>ID, @username или имя</span><div class="input-prefix"><span>⌕</span><input id="add-search" placeholder="Например, 2" /></div></label>
    <div id="add-results"><div class="empty-hint">Введите минимум 1 символ</div></div>`, (root, close) => {
  $('#add-search', root).oninput = async () => {
    const q = $('#add-search', root).value.trim();
    if (!q) return;
    const { users } = await api(`/users/search?q=${encodeURIComponent(q)}`);
    const box = $('#add-results', root);
    box.innerHTML = users.map((u) => `
      <button class="user-pick" data-add="${u.id}">${avatarHtml(u, 'sm')}
        <div class="user-pick-info"><div class="user-pick-name">${escapeHtml(u.nickname)}</div><div class="user-pick-sub">ID ${u.id}</div></div>
        <span style="color:var(--accent)">＋</span></button>`).join('') || '<div class="empty-hint">Никого не найдено</div>';
    $$('[data-add]', box).forEach((b) => b.onclick = async () => {
      try {
        await api(`/chats/${chat.id}/members`, { method: 'POST', body: { user_id: Number(b.dataset.add) } });
        await loadMembers(chat.id);
        await refreshChats();
        close(); toast('Участник добавлен', 'success');
      } catch (err) { toast(err.message, 'error'); }
    });
  };
  $('#add-search', root).focus();
});
}

function openNewsModal() {
  const accents = ['#e84855', '#2aabee', '#1f8a70', '#f2a93b', '#8b5cf6', '#e05a8a'];
  let accent = accents[0];
  openModal('Новый слайд новостей ❄️', `
    <form id="news-form">
      <label class="field"><span>Заголовок</span><input id="n-title" maxlength="80" placeholder="Заголовок слайда" required /></label>
      <label class="field"><span>Текст</span><textarea id="n-text" rows="4" maxlength="240" placeholder="Что нового в WioSfera?"></textarea></label>
      <label class="field"><span>Изображение <em>необязательно, до 5 МБ</em></span>
        <input id="n-image" type="file" accept="image/png,image/jpeg,image/webp,image/gif" /></label>
      <div class="field"><span>Цвет слайда</span><div class="accent-picker">
        ${accents.map((a, i) => `<button type="button" class="accent-dot ${i === 0 ? 'active' : ''}" data-accent="${a}" style="background:${a}"></button>`).join('')}
      </div></div>
      <div id="news-error" class="form-error hidden"></div>
      <button class="btn btn-primary btn-block" type="submit">Опубликовать слайд</button>
    </form>`, (root, close) => {
  $$('[data-accent]', root).forEach((b) => b.onclick = () => {
    accent = b.dataset.accent;
    $$('[data-accent]', root).forEach((x) => x.classList.toggle('active', x === b));
  });
  $('#news-form', root).onsubmit = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('title', $('#n-title', root).value);
      fd.append('text', $('#n-text', root).value);
      fd.append('accent', accent);
      const file = $('#n-image', root).files?.[0];
      if (file) fd.append('image', file);
      const { slide } = await api('/news', { method: 'POST', formData: fd });
      state.slides.push(slide);
      state.slideIndex = state.slides.length - 1;
      renderNews();
      close(); toast('Слайд опубликован ❄️', 'success');
    } catch (err) { $('#news-error', root).textContent = err.message; $('#news-error', root).classList.remove('hidden'); }
  };
});
}

function confirmDeleteChat(chat) {
  openModal('Удалить чат?', `
    <p style="margin:0 0 18px;color:var(--text-2);line-height:1.5">«${escapeHtml(chat.display_title)}» будет удалён для всех участников. Это нельзя отменить.</p>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button class="btn btn-ghost" id="cancel-del">Отмена</button><button class="btn btn-danger" id="confirm-del">Удалить</button>
    </div>`, (root, close) => {
  $('#cancel-del', root).onclick = close;
  $('#confirm-del', root).onclick = async () => {
    await api(`/chats/${chat.id}`, { method: 'DELETE' });
    state.chats = state.chats.filter((c) => c.id !== chat.id);
    close(); toggleInfo(false); selectChat(null); renderChatList(); toast('Чат удалён');
  };
});
}
async function leaveChat(chat) {
  if (!confirm(`Выйти из «${chat.display_title}»?`)) return;
  await api(`/chats/${chat.id}/members/${state.me.id}`, { method: 'DELETE' });
  state.chats = state.chats.filter((c) => c.id !== chat.id);
  toggleInfo(false); selectChat(null); renderChatList(); toast('Вы вышли из чата');
}
async function removeMember(chat, userId) {
  try { await api(`/chats/${chat.id}/members/${userId}`, { method: 'DELETE' }); await loadMembers(chat.id); await refreshChats(); toast('Участник удалён'); }
  catch (err) { toast(err.message, 'error'); }
}
async function toggleFavorite(chatId) {
  try {
    const { is_favorite } = await api(`/chats/${chatId}/favorite`, { method: 'POST', body: {} });
    const chat = state.chats.find((c) => c.id === chatId);
    if (chat) chat.is_favorite = is_favorite;
    renderChatList(); if (state.activeChatId) renderChatHeader(activeChat()); renderRightPanel();
  } catch (err) { toast(err.message, 'error'); }
}

/* ==================== Композер ==================== */

function sendTyping(active) {
  if (!state.activeChatId || !state.ws || state.ws.readyState !== WebSocket.OPEN) return;
  state.ws.send(JSON.stringify({ type: 'typing', chat_id: state.activeChatId, active }));
}
let typingTimer = null;
function onComposerInput() {
  const ta = $('#message-input');
  ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px';
  sendTyping(true);
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => sendTyping(false), 1800);
}
async function sendMessage() {
  const chat = activeChat();
  if (!chat || !canPost(chat)) return;
  const ta = $('#message-input'), text = ta.value, attachment = state.attachment;
  if (!text.trim() && !attachment) return;
  clearTimeout(typingTimer); sendTyping(false);
  try {
    const { message } = await api(`/chats/${chat.id}/messages`, { method: 'POST', body: {
      text, attachment_url: attachment?.url || null, reply_to_id: state.replyTo?.id || null } });
    ta.value = ''; ta.style.height = 'auto';
    state.replyTo = null; state.attachment = null;
    renderPendingAttachment(); appendMessage(message); ta.focus();
  } catch (err) { toast(err.message, 'error'); }
}

async function unpinChat(chatId) {
  try {
    await api(`/chats/${chatId}/pin`, { method: 'DELETE' });
    const chat = activeChat();
    if (chat) { chat.pinned_message = null; chat.pinned_message_id = null; renderPinnedBar(chat); renderMessages(false); }
    toast('Сообщение откреплено');
  } catch (err) { toast(err.message, 'error'); }
}

function openReactionPicker(msg) {
  const chat = activeChat();
  const free = state.catalog.free_reactions || ['👍', '❤️', '😂', '🔥', '🎉', '😮', '😢', '👏', '❄️', '✨'];
  const paid = chat?.type === 'channel' ? (state.catalog.channel_paid_reactions || []) : [];
  openModal('Реакция на сообщение', `
    <div class="reaction-picker">
      ${free.map((e) => `<button type="button" data-pick-react="${escapeHtml(e)}">${e}</button>`).join('')}
    </div>
    ${paid.length ? `<h4 class="panel-card-title" style="margin-top:14px">💎 Платные реакции в канале</h4>
      <div class="reaction-picker">${paid.map((r) => `<button type="button" data-pick-react="${escapeHtml(r.emoji)}" title="${escapeHtml(r.title)}">${r.emoji}<small>${r.cost}💎</small></button>`).join('')}</div>` : ''}
    <div id="react-error" class="form-error hidden"></div>`, (root, close) => {
    $$('[data-pick-react]', root).forEach((b) => b.onclick = async () => {
      try {
        const { balance } = await api(`/messages/${msg.id}/react`, { method: 'POST', body: { emoji: b.dataset.pickReact } });
        state.balance = { ...state.balance, ...balance };
        close(); renderMeCard(); if (state.rightTab === 'gifts') renderRightPanel();
      } catch (err) { $('#react-error', root).textContent = err.message; $('#react-error', root).classList.remove('hidden'); }
    });
  });
}

function openForwardModal(msg) {
  openModal('↪ Переслать сообщение', `
    <label class="field"><span>Выберите чат</span><input id="fwd-search" placeholder="Поиск по чатам" /></label>
    <div id="fwd-list" class="fwd-list"></div>`, (root, close) => {
    const render = () => {
      const q = ($('#fwd-search', root).value || '').trim().toLowerCase();
      const list = state.chats.filter((c) => !c.system_key && (!q ||
        (c.display_title || '').toLowerCase().includes(q)));
      $('#fwd-list', root).innerHTML = list.map((c) => `
        <button class="user-pick" data-fwd-chat="${c.id}">${avatarHtml(chatAvatarEntity(c), 'sm')}
          <div class="user-pick-info"><div class="user-pick-name">${escapeHtml(c.display_title)}</div>
          <div class="user-pick-sub">${c.type === 'direct' ? 'Личный чат' : c.type === 'channel' ? 'Канал' : 'Группа'}</div></div></button>`).join('')
        || '<div class="empty-hint">Чаты не найдены</div>';
      $$('[data-fwd-chat]', $('#fwd-list', root)).forEach((b) => b.onclick = async () => {
        try {
          const { message } = await api(`/chats/${b.dataset.fwdChat}/messages`, { method: 'POST', body: { forward_from_id: msg.id } });
          close(); appendMessage(message); toast('Сообщение переслано', 'success');
        } catch (err) { toast(err.message, 'error'); }
      });
    };
    $('#fwd-search', root).oninput = render;
    render();
  });
}

function handleMessageAction(act, id) {
  const msg = state.messages.find((m) => m.id === id); if (!msg) return;
  if (act === 'reply') { state.replyTo = msg; renderPendingAttachment(); $('#message-input').focus(); }
  else if (act === 'react') { openReactionPicker(msg); }
  else if (act === 'copy') {
    const text = msg.text || msg.attachment_url || '';
    if (!text) { toast('Нечего копировать'); return; }
    navigator.clipboard?.writeText(text).then(() => toast('Скопировано', 'success')).catch(() => toast('Не удалось скопировать', 'error'));
  }
  else if (act === 'forward') { openForwardModal(msg); }
  else if (act === 'pin') {
    const chat = activeChat();
    if (chat?.pinned_message_id === id) unpinChat(chat.id);
    else api(`/messages/${id}/pin`, { method: 'POST', body: {} })
      .then(({ pinned_message }) => {
        chat.pinned_message = pinned_message; chat.pinned_message_id = pinned_message.id;
        renderPinnedBar(chat); renderMessages(false); toast('Сообщение закреплено 📌', 'success');
      }).catch((err) => toast(err.message, 'error'));
  }
  else if (act === 'edit') {
    openModal('Изменить сообщение', `<form id="edit-msg-form">
      <label class="field"><span>Текст</span><textarea id="edit-msg-text" rows="3" maxlength="4096" required>${escapeHtml(msg.text)}</textarea></label>
      <div id="edit-msg-error" class="form-error hidden"></div><button class="btn btn-primary btn-block" type="submit">Сохранить</button></form>`, (root, close) => {
      $('#edit-msg-text', root).focus();
      $('#edit-msg-form', root).onsubmit = async (e) => {
        e.preventDefault();
        try { const { message } = await api(`/messages/${id}`, { method: 'PATCH', body: { text: $('#edit-msg-text', root).value } }); appendMessage(message); close(); }
        catch (err) { $('#edit-msg-error', root).textContent = err.message; $('#edit-msg-error', root).classList.remove('hidden'); }
      };
    });
  } else if (act === 'delete') {
    openModal('Удалить сообщение?', `<p style="margin:0 0 18px;color:var(--text-2)">Сообщение будет скрыто для всех участников чата.</p>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-ghost" id="dm-cancel">Отмена</button><button class="btn btn-danger" id="dm-confirm">Удалить</button></div>`, (root, close) => {
      $('#dm-cancel', root).onclick = close;
      $('#dm-confirm', root).onclick = async () => {
        try { const { message } = await api(`/messages/${id}`, { method: 'DELETE' }); appendMessage(message); close(); }
        catch (err) { toast(err.message, 'error'); }
      };
    });
  }
}

function renderPendingAttachment() {
  const box = $('#pending-attachment');
  $('#message-input').placeholder = state.replyTo ? `Ответ на: ${(state.replyTo.text || 'вложение').slice(0, 50)}` : 'Написать сообщение...';
  const parts = [];
  if (state.replyTo) parts.push(`<div class="attachment-chip" style="border-left:3px solid var(--accent)">
    <span style="color:var(--accent);font-weight:700">↩</span>
    <span><b>${escapeHtml(state.replyTo.sender?.nickname || 'Пользователь')}:</b> ${escapeHtml((state.replyTo.text || 'вложение').slice(0, 70))}</span>
    <button type="button" id="remove-reply">✕</button></div>`);
  if (state.attachment) {
    const a = state.attachment;
    parts.push(`<div class="attachment-chip">${/^image\//i.test(a.mime || '') ? `<img src="${escapeHtml(a.url)}" alt="" />` : '<span style="font-size:20px">📎</span>'}
      <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(a.name || 'Файл')}</span>
      <button type="button" id="remove-attachment">✕</button></div>`);
  }
  if (!parts.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  box.innerHTML = parts.join(' ');
  $('#remove-reply', box)?.addEventListener('click', () => { state.replyTo = null; renderPendingAttachment(); });
  $('#remove-attachment', box)?.addEventListener('click', () => { state.attachment = null; renderPendingAttachment(); });
  box.classList.remove('hidden');
}

/* ==================== WebSocket ==================== */

function setConnection(online, text) {
  $('#connection-bar').classList.toggle('offline', !online);
  $('#connection-text').textContent = text;
}

function connectWS() {
  if (!state.token) return;
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?token=${encodeURIComponent(state.token)}`;
  const ws = new WebSocket(url);
  state.ws = ws;
  ws.onopen = () => {
    state.wsRetry = 0; setConnection(true, 'Подключено');
    if (ws._reconnected) refreshChats().then(() => { if (state.activeChatId) loadMessages(state.activeChatId); });
    ws._reconnected = true;
  };
  ws.onmessage = (e) => { let ev; try { ev = JSON.parse(e.data); } catch { return; } handleRealtime(ev); };
  ws.onclose = () => {
    if (state.ws !== ws) return;
    setConnection(false, 'Переподключение…');
    state.wsRetry = Math.min(state.wsRetry + 1, 6);
    setTimeout(connectWS, Math.min(1000 * 1.6 ** state.wsRetry, 15000));
  };
}

function handleRealtime(ev) {
  switch (ev.type) {
    case 'ready':
      state.online = new Set(ev.online_user_ids || []);
      renderChatList(); if (state.activeChatId) renderChatHeader(activeChat());
      break;
    case 'presence':
      if (ev.online) state.online.add(ev.user_id); else state.online.delete(ev.user_id);
      renderChatList(); if (state.activeChatId) renderChatHeader(activeChat());
      break;
    case 'message:new': appendMessage(ev.message); break;
    case 'message:edit':
    case 'message:delete':
      if (state.activeChatId === ev.message.chat_id) appendMessage(ev.message, { onlyExisting: true });
      break;
    case 'chat:new': updateChatInList(ev.chat); break;
    case 'chat:update': {
      const prev = state.chats.find((c) => c.id === ev.chat.id);
      if (prev) {
        ev.chat.last_read_message_id = Math.max(prev.last_read_message_id || 0, ev.chat.last_read_message_id || 0);
        ev.chat.unread_count = ev.chat.id === state.activeChatId ? 0 : Math.max(prev.unread_count || 0, ev.chat.unread_count || 0);
      }
      updateChatInList(ev.chat);
      if (state.activeChatId === ev.chat.id) { renderChatHeader(ev.chat); renderComposer(); renderMessages(false); }
      if (state.infoOpen && state.activeChatId === ev.chat.id) renderInfoPanel();
      break;
    }
    case 'chat:deleted':
      state.chats = state.chats.filter((c) => c.id !== ev.chat_id);
      renderChatList(); renderRightPanel();
      if (state.activeChatId === ev.chat_id) selectChat(null);
      break;
    case 'read': {
      const chat = state.chats.find((c) => c.id === ev.chat_id);
      if (chat && ev.message_id > (chat.last_read_message_id || 0)) {
        chat.last_read_message_id = ev.message_id;
        if (state.activeChatId === chat.id) renderMessages(false);
      }
      break;
    }
    case 'typing': setTyping(ev.chat_id, ev.user_id, ev.active); break;
    case 'user:updated': {
      state.cachedUsers.set(ev.user.id, ev.user);
      if (ev.user.id === state.me.id && ev.user.is_banned) {
        logout('Ваш аккаунт заблокирован администратором'); return;
      }
      if (ev.user.id === state.me.id) syncMe(ev.user);
      state.chats.forEach((c) => { if (c.direct_user?.id === ev.user.id) c.direct_user = ev.user; });
      renderChatList(); if (state.activeChatId) { renderChatHeader(activeChat()); renderMessages(false); }
      break;
    }
    case 'user:banned': {
      if (ev.user_id === state.me?.id) { logout('Ваш аккаунт заблокирован администратором'); return; }
      toast('Пользователь заблокирован администратором');
      break;
    }
    case 'user:deleted': {
      state.cachedUsers.delete(ev.user_id);
      state.chats = state.chats.filter((c) => c.direct_user?.id !== ev.user_id);
      renderChatList();
      if (ev.user_id === state.me?.id) { logout('Ваш профиль удалён администратором'); return; }
      break;
    }
    case 'news:new': {
      if (!state.slides.some((s) => s.id === ev.slide.id)) state.slides.push(ev.slide);
      renderNews();
      if (state.settings.news_notify) toast('📰 Новая новость: ' + ev.slide.title);
      break;
    }
    case 'news:delete': {
      state.slides = state.slides.filter((s) => s.id !== ev.slide_id);
      renderNews();
      break;
    }
    case 'news:like': {
      const s = state.slides.find((x) => x.id === ev.slide_id);
      if (s) s.likes = ev.likes;
      renderNews();
      break;
    }
    case 'reaction:update': {
      const m = state.messages.find((x) => x.id === ev.message_id);
      if (m) { m.reactions = ev.reactions; renderMessages(false); }
      break;
    }
    case 'pin:update': {
      const chat = state.chats.find((c) => c.id === ev.chat_id);
      if (chat) {
        chat.pinned_message = ev.pinned_message;
        chat.pinned_message_id = ev.pinned_message?.id || null;
        if (state.activeChatId === chat.id) { renderPinnedBar(chat); renderMessages(false); }
      }
      break;
    }
    case 'story:new': {
      if (!state.stories.some((s) => s.id === ev.story.id)) state.stories.unshift(ev.story);
      renderStories();
      if (ev.story.user_id === state.me.id) toast('История опубликована 📖');
      break;
    }
    case 'story:delete': {
      state.stories = state.stories.filter((s) => s.id !== ev.story_id);
      renderStories();
      break;
    }
    case 'story:view': {
      const s = state.stories.find((x) => x.user_id === state.me.id && x.id === ev.story_id);
      if (s) s.views = ev.views;
      break;
    }
    case 'gift:new': {
      if (!state.myGifts.some((g) => g.id === ev.gift.id)) state.myGifts.unshift(ev.gift);
      if (ev.gift.to_user_id === state.me.id) {
        const info = giftInfo(ev.gift);
        toast(`${info.emoji} Вам подарили ${info.title} от ${ev.gift.from?.nickname || 'пользователя'} — смотрите чат и профиль!`, 'success');
      }
      if (state.rightTab === 'gifts') renderRightPanel();
      break;
    }
  }
}

/* ==================== Снегопад и время ==================== */

let snowAnim = null;
function updateClock() {
  const el = $('#phone-clock');
  if (el) el.textContent = '❄️ ' + new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}
function startSnow() {
  if (snowAnim) { cancelAnimationFrame(snowAnim); snowAnim = null; }
  const canvas = $('#snow-layer');
  if (!state.settings.snow) { canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); return; }
  const ctx = canvas.getContext('2d');
  let w, h, flakes;
  const resize = () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
    flakes = Array.from({ length: Math.min(90, Math.round(w / 16)) }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 1 + Math.random() * 2.6, v: 0.4 + Math.random() * 1.1,
      dx: (Math.random() - .5) * 0.5, a: 0.35 + Math.random() * 0.5,
    }));
  };
  resize();
  window.addEventListener('resize', resize);
  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.y += f.v; f.x += f.dx;
      if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
      if (f.x > w + 5) f.x = -5; if (f.x < -5) f.x = w + 5;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${f.a})`; ctx.fill();
    }
    snowAnim = requestAnimationFrame(draw);
  };
  draw();
}

/* ==================== Мобильная навигация ==================== */

function setMobileView(view) {
  state.mobileView = view;
  const app = $('#app');
  app.classList.toggle('mobile-news', view === 'news');
  app.classList.toggle('mobile-search', view === 'search');
  app.classList.toggle('mobile-settings', view === 'settings');
  $$('.mobile-nav button').forEach((b) => b.classList.toggle('active', b.dataset.mobile === view));
}

function logout(message = '') {
  api('/auth/logout', { method: 'POST' }).catch(() => {});
  state.token = ''; state.me = null; state.chats = []; state.activeChatId = null; state.slides = [];
  state.impersonatedBy = '';
  localStorage.removeItem('telega_token'); localStorage.removeItem('telega_chat');
  localStorage.removeItem('telega_owner_token'); localStorage.removeItem('telega_impersonated_by');
  renderOwnerBanner();
  if (message) toast(message, 'error');
  state.ws?.close(); state.ws = null;
  closeModal(); toggleInfo(false);
  $('#app').classList.add('hidden');
  $('#auth-screen').classList.remove('hidden');
}

/* ==================== Инициализация ==================== */

function init() {
  document.documentElement.dataset.theme = localStorage.getItem('telega_theme') || 'newyear';
  startSnow();
  setInterval(updateClock, 20_000);
  loadRegions();
  $('#auth-phone').addEventListener('input', (e) => maskPhoneInput(e.target));
  $$('.auth-tab').forEach((t) => t.onclick = () => setAuthMode(t.dataset.authTab));
  $('#auth-form').onsubmit = submitAuth;
  $('#btn-forgot').onclick = openForgotModal;
  $('#btn-story-add').onclick = openStoryCreateModal;

  // Новости
  $('#slide-prev').onclick = () => nextSlide(-1);
  $('#slide-next').onclick = () => nextSlide(1);
  $('#phone-frame').addEventListener('mouseenter', () => { state.slidePaused = true; $('#slide-progress').classList.add('paused'); });
  $('#phone-frame').addEventListener('mouseleave', () => { state.slidePaused = false; renderNews(); });
  $('#slide-stage').onclick = async (e) => {
    const like = e.target.closest('[data-like-slide]');
    if (like) {
      try {
        const { liked, likes } = await api(`/news/${like.dataset.likeSlide}/like`, { method: 'POST', body: {} });
        const s = state.slides.find((x) => x.id === Number(like.dataset.likeSlide));
        if (s) { s.liked = liked; s.likes = likes; renderNews(); }
      } catch (err) { toast(err.message, 'error'); }
      return;
    }
    const del = e.target.closest('[data-del-slide]');
    if (del && confirm('Удалить этот слайд новостей?')) {
      try {
        await api(`/news/${del.dataset.delSlide}`, { method: 'DELETE' });
        state.slides = state.slides.filter((s) => s.id !== Number(del.dataset.delSlide));
        renderNews();
      } catch (err) { toast(err.message, 'error'); }
    }
  };
  $('#btn-news-add').onclick = openNewsModal;

  // Правая панель
  $$('.right-tab').forEach((t) => t.onclick = () => {
    if (t.dataset.right === 'admin') loadAdminStats().catch(() => {});
    setRightTab(t.dataset.right);
  });
  $('#sidebar-me').onclick = () => openProfileModal();

  // Центр
  $('#btn-new-chat').onclick = openNewChatModal;
  $('#empty-create').onclick = openNewChatModal;
  $('#search-chats').oninput = (e) => { state.searchChats = e.target.value; renderChatList(); };
  $$('.filter-chip').forEach((c) => c.onclick = () => {
    state.chatFilter = c.dataset.filter;
    $$('.filter-chip').forEach((x) => x.classList.toggle('active', x === c));
    renderChatList();
  });
  $('#chat-list').onclick = (e) => {
    const star = e.target.closest('[data-star-chat]');
    if (star) { e.stopPropagation(); toggleFavorite(Number(star.dataset.starChat)); return; }
    const item = e.target.closest('[data-chat-id]');
    if (item) selectChat(Number(item.dataset.chatId));
  };
  $('#btn-back').onclick = () => { $('#app').classList.remove('in-chat'); setMobileView('chats'); };
  $('#btn-info').onclick = () => toggleInfo();
  $('#btn-star-chat').onclick = () => { if (state.activeChatId) toggleFavorite(state.activeChatId); };
  $('#btn-mobile-news').onclick = () => setMobileView('news');
  $$('.mobile-nav button').forEach((b) => b.onclick = () => setMobileView(b.dataset.mobile));

  // Сообщения
  $('#messages').onscroll = () => {
    updateScrollButton();
    const c = $('#messages');
    if (c.scrollTop < 60 && state.hasMore && state.activeChatId) {
      const firstId = state.messages[0]?.id;
      if (firstId) { state.hasMore = false; loadMessages(state.activeChatId, { before: firstId, prepend: true }).catch(() => {}); }
    }
  };
  $('#btn-scroll-bottom').onclick = scrollToBottomNow;
  $('#messages').onclick = (e) => {
    const lb = e.target.closest('[data-lightbox]');
    if (lb) { openModal('Просмотр изображения', `<img src="${escapeHtml(lb.dataset.lightbox)}" style="max-width:100%;border-radius:12px;display:block;margin:auto" />`); return; }
    const qr = e.target.closest('[data-quick]');
    if (qr) { $('#message-input').value = qr.dataset.quick; sendMessage(); return; }
    const chip = e.target.closest('[data-react]');
    if (chip) {
      api(`/messages/${chip.dataset.id}/react`, { method: 'POST', body: { emoji: chip.dataset.react } })
        .then(({ balance }) => { state.balance = { ...state.balance, ...balance }; renderMeCard(); })
        .catch((err) => toast(err.message, 'error'));
      return;
    }
    const btn = e.target.closest('[data-act]');
    if (btn) handleMessageAction(btn.dataset.act, Number(btn.dataset.id));
  };

  $('#message-input').addEventListener('input', onComposerInput);
  $('#message-input').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } });
  $('#composer').onsubmit = (e) => { e.preventDefault(); sendMessage(); };
  $('#btn-attach').onclick = () => $('#file-input').click();
  $('#file-input').onchange = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = '';
    if (!files.length) return;
    const chat = activeChat();
    if (!chat || !canPost(chat)) return;
    for (const file of files) {
      try {
        const saved = await uploadFile(file);
        const { message } = await api(`/chats/${chat.id}/messages`, { method: 'POST', body: {
          text: $('#message-input').value.trim(), attachment_url: saved.url } });
        $('#message-input').value = '';
        appendMessage(message);
      } catch (err) { toast(`${file.name}: ${err.message}`, 'error'); }
    }
  };
  $('#btn-emoji').onclick = (e) => {
    e.stopPropagation();
    const old = $('.emoji-pop'); if (old) { old.remove(); return; }
    const emojis = ['😀','😂','🥰','😍','😎','🤔','😢','😡','👍','👎','🔥','❤️','✨','🎉','🙏','💪','👏','🚀','💯','☕','🌙','⭐','😅','🤝','🍕','🎵','💡','🫶','🥳','😴','🐱','🌸','❄️','🎄','🎁','🧧'];
    const pop = document.createElement('div'); pop.className = 'emoji-pop';
    pop.innerHTML = emojis.map((x) => `<button type="button">${x}</button>`).join('');
    pop.onclick = (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      $('#message-input').value += b.textContent; $('#message-input').focus(); onComposerInput();
    };
    $('#composer').append(pop);
    setTimeout(() => document.addEventListener('click', () => pop.remove(), { once: true }), 0);
  };

  if (state.token) {
    $('#auth-screen').classList.add('hidden');
    $('#app').classList.remove('hidden');
    bootstrap().catch(() => {
      localStorage.removeItem('telega_token'); state.token = '';
      $('#app').classList.add('hidden'); $('#auth-screen').classList.remove('hidden');
    });
  }
}

init();
