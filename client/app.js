// WioSfera ❄️ — клиент (ES module)

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const I18N = {
  ru: {
    authSub: 'Мессенджер для России: чаты, каналы, истории, подарки и новости',
    login: 'Войти', register: 'Создать аккаунт', phoneLabel: 'Номер телефона <em>только Россия</em>',
    password: 'Пароль', nickname: 'Имя / никнейм <em>любой язык</em>', firstName: 'Имя', lastName: 'Фамилия',
    birthday: 'Дата рождения', region: 'Регион <em>по номеру, можно выбрать</em>',
    username: '@username <em>необязательно</em>',
    usernameHint: 'От 5 символов, только латиница, цифры и «_». Один @username — одному человеку или каналу.',
    forgot: 'Забыли пароль? Восстановить по почте', authFooter: 'Регистрация по номеру телефона · ID аккаунтов с 1',
    addSlide: '＋ Новость', story: 'История', newsTitle: 'Новости WioSfera', chats: 'Чаты', channel: 'Канал',
    all: 'Все', favorites: 'Избранное', unread: 'Непрочитанные', connected: 'Подключено',
    emptyHint: 'Выберите чат, создайте канал или найдите человека по ID, @username или имени.',
    newChat: 'Новый чат', settings: '⚙ Настройки', profile: '👤 Профиль',
    newsNav: 'Новости', chatsNav: 'Чаты', settingsNav: 'Настройки', profileNav: 'Профиль',
    write: 'Написать', gift: '🎁 Подарок', diamonds: '💎 Алмазы', openChannel: 'Перейти в канал',
  },
  en: {
    authSub: 'Messenger for Russia: chats, channels, stories, gifts and news',
    login: 'Sign in', register: 'Create account', phoneLabel: 'Phone number <em>Russia only</em>',
    password: 'Password', nickname: 'Nickname <em>any language</em>', firstName: 'First name', lastName: 'Last name',
    birthday: 'Birthday', region: 'Region', username: '@username <em>optional</em>',
    usernameHint: '5+ characters, Latin letters, digits and "_". One @username per person or channel.',
    forgot: 'Forgot password? Recover by email', authFooter: 'Phone registration · account IDs start at 1',
    addSlide: '＋ News', story: 'Story', newsTitle: 'WioSfera News', chats: 'Chats', channel: 'Channel',
    all: 'All', favorites: 'Favorites', unread: 'Unread', connected: 'Connected',
    emptyHint: 'Pick a chat, create a channel or find someone by ID, @username or name.',
    newChat: 'New chat', settings: '⚙ Settings', profile: '👤 Profile',
    newsNav: 'News', chatsNav: 'Chats', settingsNav: 'Settings', profileNav: 'Profile',
    write: 'Message', gift: '🎁 Gift', diamonds: '💎 Diamonds', openChannel: 'Open channel',
  },
  de: {
    authSub: 'Messenger für Russland: Chats, Kanäle, Storys, Geschenke und Neuigkeiten',
    login: 'Anmelden', register: 'Konto erstellen', phoneLabel: 'Telefonnummer <em>nur Russland</em>',
    password: 'Passwort', nickname: 'Spitzname <em>beliebige Sprache</em>', firstName: 'Vorname', lastName: 'Nachname',
    birthday: 'Geburtsdatum', region: 'Region', username: '@username <em>optional</em>',
    usernameHint: 'Mindestens 5 Zeichen, lateinisch, Zahlen und "_".',
    forgot: 'Passwort vergessen? Per E-Mail wiederherstellen', authFooter: 'Registrierung per Telefon · IDs ab 1',
    addSlide: '＋ News', story: 'Story', newsTitle: 'WioSfera Neuigkeiten', chats: 'Chats', channel: 'Kanal',
    all: 'Alle', favorites: 'Favoriten', unread: 'Ungelesen', connected: 'Verbunden',
    emptyHint: 'Chat auswählen, Kanal erstellen oder Person per ID/@username suchen.',
    newChat: 'Neuer Chat', settings: '⚙ Einstellungen', profile: '👤 Profil',
    newsNav: 'News', chatsNav: 'Chats', settingsNav: 'Einstellungen', profileNav: 'Profil',
    write: 'Schreiben', gift: '🎁 Geschenk', diamonds: '💎 Diamanten', openChannel: 'Kanal öffnen',
  },
};

// Полный словарь интерфейса: ключ — русский текст, значение — перевод.
// Пользовательский контент (ники, названия каналов, сообщения) никогда не переводится.
const DICT = {
  en: {
    'Номер телефона': 'Phone number', 'только Россия': 'Russia only', 'Пароль': 'Password',
    'Минимум 6 символов': 'At least 6 characters', 'Имя / никнейм': 'Name / nickname', 'любой язык': 'any language',
    'Например, Алиса ✨': 'e.g. Alice ✨', 'Имя': 'First name', 'Фамилия': 'Last name',
    'Дата рождения': 'Birthday', 'Регион': 'Region', 'по номеру, можно выбрать': 'from phone, or choose',
    'Определить по номеру телефона': 'Detect from phone number', '@username': '@username', 'необязательно': 'optional',
    'alice_chat': 'alice_chat', 'От 5 символов, только латиница, цифры и «_». Один @username — одному человеку или каналу.': '5+ characters, Latin letters, digits and "_". One @username per person or channel.',
    'Войти': 'Sign in', 'Создать аккаунт': 'Create account', 'Забыли пароль? Восстановить по почте': 'Forgot password? Recover by email',
    'Регистрация по номеру телефона · каждому аккаунту присваивается ID с 1': 'Phone registration · account IDs start at 1',
    'С телефона в той же Wi-Fi:': 'From phone on same Wi-Fi:', '«localhost» на телефоне — это сам телефон, поэтому открывайте адрес компьютера выше. Если не открывается, разрешите порт': '"localhost" on phone is the phone itself; open the computer address above. If it fails, allow port',
    'в Брандмауэре Windows.': 'in Windows Firewall.', '＋ Новость': '＋ News', 'История': 'Story',
    'Новости WioSfera': 'WioSfera News', 'Новостей пока нет': 'No news yet', 'Нажмите «＋ Новость»': 'Tap "＋ News"',
    'Назад': 'Back', 'Вперёд': 'Forward', 'Чаты': 'Chats', 'Канал': 'Channel', 'Создать канал (до 3)': 'Create channel (max 3)',
    'Новый чат': 'New chat', 'ID, @username, имя или канал': 'ID, @username, name or channel', 'Все': 'All',
    'Избранное': 'Favorites', 'Непрочитанные': 'Unread', 'Подключено': 'Connected', 'Переподключение…': 'Reconnecting…',
    'Начните общение': 'Start a conversation', 'Сообщение удалено': 'Message deleted', 'Вы: ': 'You: ',
    'Подарок': 'Gift', 'Донат': 'Donation', 'Фото': 'Photo', 'Аудио': 'Audio', 'Файл': 'File',
    'Отметьте чат звёздочкой': 'Star a chat to add it here', 'Нет чатов': 'No chats', 'Ничего не найдено': 'Nothing found',
    'Никого и ничего не найдено': 'No users or channels found', 'Люди': 'People', 'Каналы': 'Channels',
    'Выберите чат, создайте канал или найдите человека по ID, @username или имени.': 'Pick a chat, create a channel or find someone by ID, @username or name.',
    'Написать сообщение...': 'Type a message...', 'Сообщение': 'Message', 'Настройки': 'Settings', 'Профиль': 'Profile',
    'Новости': 'News', 'Настройки канала': 'Channel settings', 'Информация о чате': 'Chat info',
    'публичный канал': 'public channel', 'Трансляция': 'Broadcast', 'Звук': 'Sound', 'Новая история': 'New story',
    'Подписчики': 'Subscribers', 'Администраторы': 'Administrators', 'Общие материалы': 'Shared media',
    'Материалов пока нет': 'No media yet', 'Ссылка-приглашение': 'Invite link', 'Имя пользователя': 'Username',
    'О себе': 'About', 'Телефон': 'Phone', 'День рождения': 'Birthday', 'Имя и фамилия': 'Full name',
    'Выбрать фото': 'Set photo', 'Изменить': 'Edit', 'В сети': 'Online', 'был(а) недавно': 'seen recently',
    'Подарки': 'Gifts', 'Медиа': 'Media', 'Подарков пока нет': 'No gifts yet', 'Отправить подарок': 'Send gift',
    'Подарить алмазы': 'Gift diamonds', 'Все →': 'All →', 'Мои подарки и донаты': 'My gifts and donations',
    'Добавить фото': 'Add photo', 'Удалить фото': 'Remove photo', 'Изменить профиль': 'Edit profile',
    'Конфиденциальность': 'Privacy', 'Безопасность': 'Security', 'Язык и оформление': 'Language & appearance',
    'Язык приложения': 'App language', 'Снегопад': 'Snowfall', 'Автолистание новостей': 'Autoplay news',
    'Номер телефона в профиле': 'Phone number in profile', 'Все увидят ваш номер': 'Everyone can see your number',
    'Время последнего захода и онлайн': 'Last seen & online', 'Все увидят, когда вы были в сети': 'Everyone sees when you were online',
    'Фотография профиля': 'Profile photo', 'Все увидят вашу аватарку': 'Everyone sees your photo',
    'Все увидят дату рождения': 'Everyone sees your birthday',
    'Подарки в профиле': 'Gifts in profile', 'Все увидят полученные подарки': 'Everyone sees received gifts',
    'Пересылка ваших сообщений': 'Forwarding your messages', 'Если выключено — по пересланному сообщению нельзя перейти на ваш профиль': 'If off, nobody can open your profile from a forwarded message',
    'Звонки': 'Calls', 'Все или никто': 'Everyone or nobody', 'Голосовые сообщения': 'Voice messages',
    'Могут ли вам отправлять голосовые': 'Whether others can send you voice messages',
    'Приглашения в каналы и группы': 'Invites to channels & groups',
    'Сменить пароль': 'Change password', 'Сменить номер': 'Change phone', 'Привязать почту': 'Bind email',
    'Сменить почту': 'Change email', 'Мой канал': 'My channel', 'Не показывать канал': 'Do not show channel',
    'Быстрое переключение аккаунтов': 'Quick account switch',
    '＋ Привязать свой другой аккаунт': '＋ Link another account',
    '💻 Устройства подключены к аккаунту': '💻 Connected devices', 'Панель владельца': 'Owner panel',
    '👑 Панель владельца': '👑 Owner panel', 'Создать': 'Create', 'Отправить': 'Send',
    'Отправить подарок': 'Send gift', 'Осталось': 'Left', 'Подтверждаю отправку алмазов': 'I confirm sending diamonds',
    'Удалить чат для себя': 'Delete chat for me', 'Удалить для всех': 'Delete for everyone',
    'Удалить профиль': 'Delete profile', 'Забанить': 'Ban', 'Разбанить': 'Unban', 'Войти как': 'Sign in as',
    'Выйти': 'Log out', 'Отмена': 'Cancel', 'Сохранить': 'Save', 'Закрыть': 'Close',
    'Переслать сообщение': 'Forward message', 'Реакция': 'Reaction', 'Изменить сообщение': 'Edit message',
    'Удалить сообщение?': 'Delete message?', 'Закрепить': 'Pin', 'Открепить': 'Unpin',
    'Скопировано': 'Copied', 'Нечего копировать': 'Nothing to copy', 'Сообщение переслано': 'Message forwarded',
  },
  de: {
    'Чаты': 'Chats', 'Канал': 'Kanal', 'Новости': 'Neuigkeiten', 'Настройки': 'Einstellungen',
    'Профиль': 'Profil', 'Войти': 'Anmelden', 'Создать аккаунт': 'Konto erstellen',
    'Пароль': 'Passwort', 'Имя': 'Vorname', 'Фамилия': 'Nachname', 'Дата рождения': 'Geburtsdatum',
    'Конфиденциальность': 'Datenschutz', 'Безопасность': 'Sicherheit', 'Выбрать фото': 'Foto wählen',
    'Изменить': 'Bearbeiten', 'Подписчики': 'Abonnenten', 'Администраторы': 'Administratoren',
    'Подарки': 'Geschenke', 'Медиа': 'Medien', 'Звук': 'Ton', 'Сообщение': 'Nachricht',
    'Отправить': 'Senden', 'Отмена': 'Abbrechen', 'Сохранить': 'Speichern', 'Выйти': 'Abmelden',
    'Нет чатов': 'Keine Chats', 'Ничего не найдено': 'Nichts gefunden',
  },
};
function L(ru) { return (DICT[state.settings.language || 'ru'] || {})[ru] || ru; }
function locale() { return state.settings.language === 'en' ? 'en-US' : state.settings.language === 'de' ? 'de-DE' : 'ru-RU'; }

const DEFAULT_SETTINGS = {
  theme: 'newyear', snow: true, sound: true, news_notify: true, autoplay_news: true,
  language: 'ru', show_phone: false, show_last_seen: true, show_avatar: true,
  show_birthday: true, show_gifts: true, allow_forward: true, allow_calls: true,
  allow_voice: true, allow_invites: true,
};

const state = {
  token: localStorage.getItem('telega_token') || '',
  me: null,
  settings: { ...DEFAULT_SETTINGS },
  view: 'chats',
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
  globalQuery: '',
  globalResults: null,
  slides: [],
  slideIndex: 0,
  slideTimer: null,
  slidePaused: false,
  stories: [],
  catalog: { gifts: [], free_reactions: [], channel_paid_reactions: [], level_thresholds: [] },
  myGifts: [],
  balance: { diamonds: 0, unlimited: false, spent_diamonds: 0, level: 1 },
  regions: [],
  cachedUsers: new Map(),
  profileTarget: null,
  profileGifts: [],
  profileTab: 'gifts',
  devices: [],
  linkedAccounts: [],
  adminStats: null,
  impersonatedBy: localStorage.getItem('telega_impersonated_by') || '',
  call: null,
  pc: null,
  mediaStream: null,
  recorder: null,
};

function t(key) { return (I18N[state.settings.language || 'ru'] || I18N.ru)[key] ?? I18N.ru[key] ?? key; }
function applyI18n() {
  document.documentElement.lang = state.settings.language || 'ru';
  $$('[data-i18n]').forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
  $('#message-input').placeholder = state.settings.language === 'en' ? 'Message' : state.settings.language === 'de' ? 'Nachricht' : 'Сообщение';
}

function escapeHtml(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function linkify(value) {
  return escapeHtml(value).replace(/(https?:\/\/[^\s<>"']+)/g, (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
}
function formatTime(iso) { return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); }
function formatFullDate(iso) {
  return new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
function dayKey(iso) { return new Date(iso).toDateString(); }
function formatDateSep(iso) {
  const d = new Date(iso), today = new Date(), y = new Date(); y.setDate(today.getDate() - 1);
  if (dayKey(iso) === today.toDateString()) return 'Сегодня';
  if (dayKey(iso) === y.toDateString()) return 'Вчера';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}
function formatListTime(iso) {
  if (!iso) return '';
  const d = new Date(iso), today = new Date(), y = new Date(); y.setDate(today.getDate() - 1);
  if (dayKey(iso) === today.toDateString()) return formatTime(iso);
  if (dayKey(iso) === y.toDateString()) return 'Вчера';
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
}
function formatPhone(phone) {
  const d = String(phone || '').replace(/\D/g, '');
  if (d.length === 11 && d.startsWith('7')) return `+7 (${d.slice(1, 4)}) ${d.slice(4, 7)}-${d.slice(7, 9)}-${d.slice(9)}`;
  return phone || '';
}
function ageFromBirthday(b) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b || ''))) return null;
  const [y, m, d] = b.split('-').map(Number), now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age >= 0 && age < 130 ? age : null;
}
const PALETTE = [
  ['#43b1e8', '#3478d9'], ['#f29a5c', '#e86a7a'], ['#6ac98e', '#2aa58b'], ['#a97cf0', '#6d5ce0'],
  ['#f4c25b', '#e88b4b'], ['#5fc7d8', '#3a8fd1'], ['#ef7fa8', '#c65aa8'], ['#8fb3d9', '#5d82ba'],
];
function gradientFor(seed) {
  let sum = 0; for (const ch of String(seed || 'telega')) sum = (sum * 31 + ch.charCodeAt(0)) >>> 0;
  const [a, b] = PALETTE[sum % PALETTE.length];
  return `linear-gradient(135deg, ${a}, ${b})`;
}
function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] || '?').slice(0, 2)).toUpperCase();
}
function avatarHtml(entity, size = '', opts = {}) {
  const name = entity?.nickname || entity?.display_title || entity?.title || '?';
  const extraClass = entity?.is_ai ? 'ai' : '';
  const style = entity?.is_ai ? '' : `background:${gradientFor(entity?.id || name)}`;
  const img = entity?.avatar_url ? `<img src="${escapeHtml(entity.avatar_url)}" alt="" loading="lazy" />`
    : escapeHtml(entity?.is_ai ? '🤖' : initials(name));
  const badge = opts.badge && entity?.type !== 'direct'
    ? `<span class="type-badge">${entity.type === 'channel' ? '📢' : '👥'}</span>` : '';
  return `<div class="avatar ${size} ${extraClass}" style="${style}">${img}${badge}</div>`;
}
function accountBadges(u) {
  if (!u || u.is_ai) return '';
  const diamonds = u.unlimited_diamonds ? '∞' : (u.diamonds ?? 0);
  return `<span class="acct-stats" title="Уровень ${u.level || 1} · потрачено ${u.spent_diamonds ?? 0} 💎 · баланс ${diamonds} 💎">`
    + `<span class="lvl-badge">Lv.${u.level || 1}</span><span class="spent-badge">💎${u.spent_diamonds ?? 0}</span></span>`;
}
function verifiedBadge(u) { return u?.is_verified ? '<span class="verified-badge" title="Верифицированный аккаунт">✓</span>' : ''; }
function bannedBadge(u) { return u?.is_banned ? '<span class="banned-badge">🚫 заблокирован</span>' : ''; }
function displayNameHtml(u, extra = '') {
  return `${accountBadges(u)}<span class="display-name">${escapeHtml(u?.nickname || u?.display_title || u?.title || '?')}</span>${verifiedBadge(u)}${extra}`;
}
function diamondsText() { return state.balance.unlimited ? '∞ алмазов' : `${state.balance.diamonds ?? 0} 💎`; }
function fullName(u) { return [u?.first_name, u?.last_name].filter(Boolean).join(' ').trim(); }
function giftInfo(g) {
  if (g.gift_key === 'diamonds') return { emoji: '💎', title: `${g.cost} алмазов` };
  const item = (state.catalog.gifts || []).find((x) => x.key === g.gift_key);
  return { emoji: item?.emoji || '🎁', title: item?.title || L("Подарок") };
}
function toast(message, kind = '') {
  const el = document.createElement('div'); el.className = `toast ${kind}`; el.textContent = message;
  $('#toast-root').append(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; setTimeout(() => el.remove(), 260); }, 3400);
}
function activeChat() { return state.chats.find((c) => c.id === state.activeChatId) || null; }
function canPost(chat) {
  if (!chat) return false;
  if (chat.type === 'channel') return chat.role === 'owner' || chat.role === 'admin';
  return !!chat.role;
}
function canManage(chat) { return !!chat && (chat.role === 'owner' || chat.role === 'admin'); }
function chatAvatarEntity(chat) {
  if (chat.system_key?.startsWith('saved:')) return { id: state.me?.id, nickname: '★', avatar_url: state.me?.avatar_url };
  return chat.type === 'direct' ? (chat.direct_user || { id: chat.id, nickname: '?' }) : chat;
}

/* ==================== API ==================== */
async function api(path, { method = 'GET', body, formData } = {}) {
  const headers = { 'X-Lang': state.settings.language || 'ru' };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  let payload;
  if (formData) payload = formData;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(`/api${path}`, { method, headers, body: payload });
  let data = {}; try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) throw new Error(data.error || `Ошибка сервера (${res.status})`);
  return data;
}
async function uploadFile(file, imagesOnly = false) {
  if (imagesOnly && !/^image\/(png|jpe?g|webp|gif)$/i.test(file.type)) throw new Error('Аватарка должна быть JPG, PNG, WebP или GIF');
  const fd = new FormData(); fd.append(imagesOnly ? 'avatar' : 'file', file);
  return api(imagesOnly ? '/users/me/avatar' : '/uploads', { method: 'POST', formData: fd });
}

/* ==================== Авторизация ==================== */
let authMode = 'login';
function setAuthMode(mode) {
  authMode = mode;
  $$('.auth-tab').forEach((t) => t.classList.toggle('active', t.dataset.authTab === mode));
  $('#auth-register-fields').classList.toggle('hidden', mode !== 'register');
  $('#auth-password').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  $('#auth-submit').textContent = t(mode === 'login' ? 'login' : 'register');
  $('#auth-error').classList.add('hidden');
}
function loadRegions() {
  api('/regions').then(({ regions }) => {
    state.regions = regions;
    const sel = $('#reg-region');
    if (sel) sel.innerHTML = '<option value="">${L("Определить по номеру телефона")}</option>' +
      regions.map((r) => `<option value="${escapeHtml(r.region)}">${escapeHtml(r.region)} (${escapeHtml(r.city)})</option>`).join('');
  }).catch(() => {});
}
function loadLanHint() {
  api('/network').then(({ lan }) => {
    const box = $('#lan-hint');
    if (!box || !lan.length) return;
    box.innerHTML = `<b>${L("С телефона в той же Wi-Fi:")}</b> ${lan.map((x) => `<a href="${x.url}" target="_blank" rel="noopener">${x.url}</a>`).join(' · ')}
      <small>«localhost» на телефоне — это сам телефон. Откройте адрес компьютера выше; при необходимости разрешите порт 3000 в Брандмауэре Windows.</small>`;
    box.classList.remove('hidden');
  }).catch(() => {});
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
  const errEl = $('#auth-error'); errEl.classList.add('hidden');
  const body = { phone: '+7' + $('#auth-phone').value.replace(/\D/g, ''), password: $('#auth-password').value };
  if (authMode === 'register') {
    if ($('#reg-nickname').value.trim()) body.nickname = $('#reg-nickname').value.trim();
    if ($('#reg-first').value.trim()) body.first_name = $('#reg-first').value.trim();
    if ($('#reg-last').value.trim()) body.last_name = $('#reg-last').value.trim();
    if ($('#reg-birthday').value) body.birthday = $('#reg-birthday').value;
    if ($('#reg-region').value) body.region = $('#reg-region').value;
    const uname = $('#reg-username').value.trim().replace(/^@/, '');
    if (uname) body.username = uname;
  }
  try {
    const data = await api(`/auth/${authMode === 'login' ? 'login' : 'register'}`, { method: 'POST', body });
    state.token = data.token; state.me = data.user;
    localStorage.setItem('telega_token', state.token);
    $('#auth-screen').classList.add('hidden'); $('#app').classList.remove('hidden');
    await bootstrap();
  } catch (err) { errEl.textContent = err.message; errEl.classList.remove('hidden'); }
}

/* ==================== Загрузка и переключение вкладок ==================== */
function applySettings() {
  const s = state.settings;
  document.documentElement.dataset.theme = s.theme || 'newyear';
  document.querySelector('meta[name=theme-color]').content = s.theme === 'light' ? '#ffffff' : s.theme === 'dark' ? '#17212b' : '#0b1a30';
  document.body.classList.toggle('no-snow', !s.snow);
  applyI18n(); updateClock(); startSnow();
}
function setView(view) {
  state.view = view;
  $('#app').dataset.view = view;
  $$('[data-view-btn]').forEach((b) => b.classList.toggle('active', b.dataset.viewBtn === view));
  toggleInfo(false);
  if (view === 'news') renderNews();
  if (view === 'chats') { renderChatList(); $('#chat-fab').classList.toggle('hidden', $('#view-chats').classList.contains('in-chat') && window.innerWidth <= 860); }
  if (view === 'settings') renderSettings();
  if (view === 'profile') renderProfile();
}
async function bootstrap() {
  const meRes = await api('/auth/me');
  state.me = meRes.user;
  state.settings = { ...DEFAULT_SETTINGS, ...(state.me.settings || {}) };
  applySettings();
  const [chatsRes, newsRes, storiesRes, catalogRes, balanceRes, giftsRes] = await Promise.all([
    api('/chats'), api('/news'), api('/stories'), api('/gifts/catalog'), api('/gifts/balance'), api('/gifts'),
  ]);
  state.chats = chatsRes.chats; state.slides = newsRes.slides; state.slideIndex = 0;
  state.stories = storiesRes.stories; state.catalog = catalogRes; state.balance = balanceRes; state.myGifts = giftsRes.gifts;
  $('#btn-news-add').classList.toggle('hidden', !state.me.is_creator);
  renderOwnerBanner();
  renderMeCard(); renderChatList(); renderNews(); renderStories();
  if (state.activeChatId && !state.chats.some((c) => c.id === state.activeChatId)) state.activeChatId = null;
  await selectChat(state.activeChatId, { skipViewSwitch: true });
  setView(state.profileTarget ? 'profile' : state.view);
  connectWS();
}
function syncMe(user) {
  state.me = user; state.cachedUsers.set(user.id, user);
  state.balance = { diamonds: user.diamonds, unlimited: !!user.unlimited_diamonds, spent_diamonds: user.spent_diamonds, level: user.level };
  renderMeCard(); renderChatList();
  if (state.view === 'profile' && !state.profileTarget) renderProfile();
  if (state.view === 'settings') renderSettings();
  if (state.activeChatId) { renderChatHeader(activeChat()); renderMessages(false); }
}
async function loadAdminStats() { try { state.adminStats = await api('/admin/stats'); } catch { /* ignore */ } }

async function refreshChats() {
  const { chats } = await api('/chats');
  state.chats = chats;
  renderChatList();
  if (state.activeChatId) { const chat = activeChat(); if (chat) { renderChatHeader(chat); renderComposer(); } }
}
async function selectChat(chatId, { skipViewSwitch = false } = {}) {
  state.activeChatId = chatId;
  localStorage.setItem('telega_chat', String(chatId || ''));
  state.replyTo = null; state.attachment = null;
  renderPendingAttachment();
  if (!skipViewSwitch && chatId && state.view !== 'chats') setView('chats');
  if (!chatId) {
    $('#view-chats').classList.remove('in-chat');
    $('#chat-fab').classList.toggle('hidden', state.view !== 'chats');
    $('#chat-view').classList.add('hidden'); $('#empty-state').classList.remove('hidden');
    $('#info-panel').classList.add('hidden'); state.infoOpen = false;
    renderChatList(); return;
  }
  const chat = activeChat();
  if (!chat) { selectChat(null); return; }
  $('#view-chats').classList.add('in-chat');
  if (window.innerWidth <= 860) $('#chat-fab').classList.add('hidden');
  $('#empty-state').classList.add('hidden'); $('#chat-view').classList.remove('hidden');
  renderChatHeader(chat); renderComposer(); renderChatList();
  await loadMessages(chatId);
  markRead(chatId);
}
async function loadMessages(chatId, { before = null, prepend = false } = {}) {
  const query = new URLSearchParams({ limit: '50' });
  if (before) query.set('before', String(before));
  const { messages } = await api(`/chats/${chatId}/messages?${query}`);
  state.hasMore = messages.length === 50;
  state.messages = prepend ? [...messages, ...state.messages] : messages;
  renderMessages(!prepend);
}
async function markRead(chatId) { try { await api(`/chats/${chatId}/read`, { method: 'POST', body: {} }); } catch {} }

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

/* ==================== Профили (свой и чужие) ==================== */
function renderMeCard() {
  const me = state.me; if (!me) return;
  $('#sidebar-me').innerHTML = `${avatarHtml(me, 'sm')}
    <div class="me-card-info">
      <div class="me-card-name">${displayNameHtml(me)}${me.is_creator ? '<span class="creator-tag">владелец</span>' : ''}</div>
      <div class="me-card-sub">ID ${me.id} · ${me.username ? '@' + escapeHtml(me.username) : '@username'} · 💎 ${diamondsText()}</div>
    </div>`;
}
function renderOwnerBanner() {
  const el = $('#owner-banner');
  if (!state.impersonatedBy) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.innerHTML = `<span>👑 Режим владельца: вы в аккаунте <b>${escapeHtml(state.me?.nickname || '')} (ID ${state.me?.id})</b> от ${escapeHtml(state.impersonatedBy)}</span>
    <button class="btn btn-primary btn-sm" id="btn-return-owner">Вернуться в ${escapeHtml(state.impersonatedBy)}</button>`;
  el.classList.remove('hidden');
  $('#btn-return-owner').onclick = returnToOwner;
}
async function returnToOwner() {
  const ownerToken = localStorage.getItem('telega_owner_token');
  if (!ownerToken) { state.impersonatedBy = ''; localStorage.removeItem('telega_impersonated_by'); logout(); return; }
  state.token = ownerToken; state.impersonatedBy = '';
  localStorage.removeItem('telega_impersonated_by');
  state.ws?.close(); state.ws = null;
  await bootstrap();
  toast('Возврат в аккаунт владельца', 'success');
}
async function enterAccount(userId, nickname) {
  openModal(`Войти как «${escapeHtml(nickname || 'пользователь')}»?`, `
    <p style="color:var(--text-2);line-height:1.5">Переход на аккаунт ID ${userId} без пароля и без уведомления пользователя. Все действия сохраняются в журнале. Вернуться в @admin можно кнопкой в верхнем баннере.</p>
    <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-ghost" id="ea-cancel">Отмена</button><button class="btn btn-primary" id="ea-ok">Войти в аккаунт</button></div>`, (root, close) => {
    $('#ea-cancel', root).onclick = close;
    $('#ea-ok', root).onclick = async () => {
      try {
        if (!state.impersonatedBy && state.me?.is_owner) {
          localStorage.setItem('telega_owner_token', state.token);
          state.impersonatedBy = '@' + (state.me.username || 'admin');
          localStorage.setItem('telega_impersonated_by', state.impersonatedBy);
        }
        const data = await api('/admin/impersonate', { method: 'POST', body: { user_id: userId } });
        state.token = data.token; localStorage.setItem('telega_token', data.token);
        close(); state.ws?.close(); state.ws = null; state.activeChatId = null;
        await bootstrap(); toast(`Вы вошли в аккаунт ${data.user.nickname}`, 'success');
      } catch (err) { toast(err.message, 'error'); }
    };
  });
}
async function openUserProfile(userId) {
  if (userId === state.me.id) { state.profileTarget = null; setView('profile'); return; }
  try {
    const [{ user }, { gifts }] = await Promise.all([api(`/users/${userId}`), api(`/users/${userId}/gifts`)]);
    state.profileTarget = user; state.profileGifts = gifts;
    setView('profile');
  } catch (err) { toast(err.message, 'error'); }
}
function giftRowHtml(g, dir = 'in', { clickable = true } = {}) {
  const info = giftInfo(g);
  const other = dir === 'in' ? g.from : (g.to || g.to_chat);
  const otherHtml = g.to_chat ? `📢 ${escapeHtml(g.to_chat.title || 'канал')}` : displayNameHtml(other || { nickname: '?' });
  return `<div class="gift-log ${clickable ? 'clickable' : ''}" ${clickable ? `data-gift-id="${g.id}"` : ''}>
    <span class="gift-log-emoji">${info.emoji}</span>
    <div class="gift-log-body">
      <div><b>${dir === 'in' ? 'От' : 'Для'}</b> ${otherHtml} · <b>${escapeHtml(info.title)}</b> · ${g.cost} 💎</div>
      <div class="hint">${formatFullDate(g.created_at)}${g.text ? ' · ' + escapeHtml(g.text) : ''}</div>
    </div>
  </div>`;
}
function openGiftDetails(gift) {
  const info = giftInfo(gift);
  openModal(`${info.emoji} ${escapeHtml(info.title)}`, `
    <div class="gift-detail-hero">${info.emoji}</div>
    <div class="gift-detail-line"><span>Отправитель</span>
      <button class="link-person" data-open-person="${gift.from?.id || ''}">${displayNameHtml(gift.from || { nickname: '?' })}</button></div>
    <div class="gift-detail-line"><span>Получатель</span>
      <button class="link-person" data-open-person="${gift.to?.id || ''}">${displayNameHtml(gift.to || { nickname: '?' })}</button></div>
    <div class="gift-detail-line"><span>Стоимость</span><b>${gift.cost} 💎</b></div>
    <div class="gift-detail-line"><span>Дата отправки</span><b>${formatFullDate(gift.created_at)}</b></div>
    ${gift.text ? `<div class="gift-detail-note"><span>Подпись</span><p>${escapeHtml(gift.text)}</p></div>` : ''}`, (root, close) => {
    $$('[data-open-person]', root).forEach((b) => b.onclick = () => {
      const id = Number(b.dataset.openPerson);
      if (!id) return;
      close(); openUserProfile(id);
    });
  });
}
function bindGiftCards(root) {
  $$('[data-gift-id]', root).forEach((el) => el.onclick = () => {
    const g = state.profileGifts.find((x) => x.id === Number(el.dataset.giftId)) || state.myGifts.find((x) => x.id === Number(el.dataset.giftId));
    if (g) openGiftDetails(g);
  });
}
async function renderProfile() {
  const u = state.profileTarget || state.me;
  if (!u) return;
  const other = !!state.profileTarget;
  const gifts = other ? state.profileGifts : state.myGifts;
  $('#profile-back').classList.toggle('hidden', !other);
  $('#view-profile').classList.toggle('tg-mode', other);

  if (other) {
    const age = ageFromBirthday(u.birthday);
    const statusText = state.online.has(u.id) ? 'в сети' : (u.last_seen_at ? 'был(а) недавно' : 'был(а) давно');
    const tabsHtml = `<div class="tg-tabs">
      <button class="tg-tab ${state.profileTab === 'gifts' ? 'active' : ''}" data-ptab="gifts">Подарки 🧸🌹💎</button>
      <button class="tg-tab ${state.profileTab === 'media' ? 'active' : ''}" data-ptab="media">Медиа</button>
      <button class="tg-tab ${state.profileTab === 'favorites' ? 'active' : ''}" data-ptab="favorites">${L("Избранное")}</button>
    </div><div id="tg-tab-content"></div>`;
    $('#profile-body').innerHTML = `
      <div class="view-head"><button class="icon-btn" id="tg-back">←</button>
        <div style="flex:1"></div><button class="icon-btn" id="tg-profile-more">⋮</button></div>
      <div class="tg-profile">
        <div class="tg-profile-hero">
          <div class="tg-avatar-lg">${avatarHtml(u, 'xxl')}</div>
          <div class="tg-name">${escapeHtml(u.nickname)} ${verifiedBadge(u)}</div>
          <div class="tg-status"><span class="id-pill">${u.id}</span> ${statusText}</div>
          <div class="tg-actions">
            <button class="tg-action" id="profile-write"><i>💬</i>Чат</button>
            <button class="tg-action" id="profile-notify"><i>🔔</i>Звук</button>
            <button class="tg-action" id="profile-call"><i>📞</i>Звонок</button>
            <button class="tg-action" id="profile-video"><i>📹</i>Видео</button>
          </div>
          ${u.bio ? `<div class="tg-music-pill">♪ ${escapeHtml(u.bio)}</div>` : ''}
        </div>
        <div class="tg-info-card">
          ${u.phone ? `<div class="tg-info-row"><div class="tg-info-val">${escapeHtml(formatPhone(u.phone))}</div><div class="tg-info-label">Телефон</div></div>` : ''}
          ${u.bio ? `<div class="tg-info-row"><div class="tg-info-val">${escapeHtml(u.bio)}</div><div class="tg-info-label">${L("О себе")}</div></div>` : ''}
          <div class="tg-info-row"><div class="tg-handle-row"><div><div class="tg-info-val">${u.username ? '@' + escapeHtml(u.username) : 'не задан'}</div><div class="tg-info-label">Имя пользователя</div></div><span class="tg-qr">▦</span></div></div>
          ${u.birthday ? `<div class="tg-info-row"><div class="tg-info-val">${escapeHtml(new Date(u.birthday + 'T00:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }))}${age !== null ? ` (${age} ${age === 1 ? 'год' : age >= 2 && age <= 4 ? 'года' : 'лет'})` : ''}</div><div class="tg-info-label">День рождения</div></div>` : ''}
          ${fullName(u) ? `<div class="tg-info-row"><div class="tg-info-val">${escapeHtml(fullName(u))}</div><div class="tg-info-label">Имя и фамилия</div></div>` : ''}
          ${u.channel_username ? `<button class="btn btn-primary btn-block" id="profile-channel" style="margin-top:10px">📢 ${t('openChannel')}: @${escapeHtml(u.channel_username)}</button>` : ''}
        </div>
        ${tabsHtml}
      </div>
      <div class="tg-gift-send-bar">
        <button class="btn btn-primary" id="profile-gift">🎁 Отправить подарок ${escapeHtml((u.nickname || '').split(' ')[0])}</button>
        <button class="btn btn-primary" id="profile-diamonds" style="flex:0 0 auto;padding:12px 16px">💎</button>
      </div>`;
    const renderTab = async () => {
      $$('[data-ptab]').forEach((b) => b.classList.toggle('active', b.dataset.ptab === state.profileTab));
      const box = $('#tg-tab-content'); if (!box) return;
      if (state.profileTab === 'gifts') {
        box.innerHTML = gifts.length ? `<div class="tg-gift-grid">${gifts.map((g) => {
          const info = giftInfo(g);
          return `<button class="tg-gift-card" data-gift-id="${g.id}">
            <span class="tg-gift-from">${g.from?.id === state.me.id ? 'Вы' : escapeHtml((g.from?.nickname || '?').slice(0, 12))}</span>
            <span class="tg-gift-emoji">${info.emoji}</span><span class="tg-gift-cost">${g.cost} 💎</span></button>`;
        }).join('')}</div>` : '<div class="empty-hint">Подарков пока нет</div>';
        bindGiftCards(box);
      } else {
        const chat = state.chats.find((c) => c.type === 'direct' && c.direct_user?.id === u.id);
        const msgs = chat ? (await api(`/chats/${chat.id}/messages?limit=100`).catch(() => ({ messages: [] }))).messages : [];
        const media = msgs.filter((m) => !m.deleted_at && m.attachment_url);
        if (state.profileTab === 'media') {
          box.innerHTML = media.length ? `<div class="tg-media-grid">${media.map((m) => /^image\//i.test(m.attachment_mime || '')
            ? `<img src="${escapeHtml(m.attachment_url)}" data-lightbox="${escapeHtml(m.attachment_url)}" alt="" loading="lazy" />`
            : `<audio controls preload="metadata" src="${escapeHtml(m.attachment_url)}"></audio>`).join('')}</div>`
            : '<div class="empty-hint">Общих фото, музыки и файлов пока нет</div>';
        } else {
          const savedMessages = media.filter((m) => m.sender_id === u.id);
          box.innerHTML = savedMessages.length ? savedMessages.map((m) => `<div class="gift-log">${escapeHtml((m.text || m.attachment_name || 'Вложение').slice(0, 140))}</div>`).join('')
            : '<div class="empty-hint">Сообщений этого пользователя пока нет</div>';
        }
      }
    };
    renderTab();
    $$('[data-ptab]').forEach((b) => b.onclick = () => { state.profileTab = b.dataset.ptab; renderTab(); });
    $('#profile-write').onclick = () => startDirect(u.id);
    $('#profile-gift').onclick = () => openGiftModal(u);
    $('#profile-diamonds').onclick = () => openDiamondGiftModal(u);
    $('#profile-call').onclick = async () => { await startDirect(u.id); startCall(); };
    $('#profile-video').onclick = () => toast('Видеозвонки скоро появятся — сейчас доступны голосовые', '');
    $('#profile-notify').onclick = () => toast('Уведомления для этого чата включены', '');
    $('#profile-more')?.addEventListener('click', () => {});
    $('#tg-profile-more').onclick = () => openModal('Действия', `<button class="btn btn-ghost btn-block" id="tg-write">✉ Написать</button>
      <button class="btn btn-ghost btn-block" id="tg-gift">🎁 Подарок</button>
      <button class="btn btn-ghost btn-block" id="tg-diamonds">💎 Алмазы</button>
      ${state.me.is_owner ? `<button class="btn btn-danger btn-block" id="tg-ban">🚫 Забанить</button>` : ''}`, (r, close) => {
      $('#tg-write', r).onclick = () => { close(); startDirect(u.id); };
      $('#tg-gift', r).onclick = () => { close(); openGiftModal(u); };
      $('#tg-diamonds', r).onclick = () => { close(); openDiamondGiftModal(u); };
      $('#tg-ban', r)?.addEventListener('click', async () => {
        try { await api(`/admin/users/${u.id}/ban`, { method: 'POST', body: {} }); close(); toast('Пользователь заблокирован', 'success'); }
        catch (err) { toast(err.message, 'error'); }
      });
    });
    $('#profile-channel')?.addEventListener('click', () => openChannelByUsername(u.channel_username));
    $('#tg-back').onclick = () => { state.profileTarget = null; state.profileTab = 'gifts'; setView('chats'); };
    return;
  }

  // Свой профиль — в стиле «Мой профиль» Telegram
  const age = ageFromBirthday(u.birthday);
  const birthdayLabel = u.birthday
    ? `${escapeHtml(new Date(u.birthday + 'T00:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }))}${age !== null ? ` (${age} ${age === 1 ? 'год' : age >= 2 && age <= 4 ? 'года' : 'лет'})` : ''}`
    : 'Не указана';
  const myChannel = u.channel_username
    ? state.chats.find((c) => c.type === 'channel' && c.username === u.channel_username) : null;
  $('#profile-body').innerHTML = `
    <div class="view-head my-profile-head"><button class="icon-btn" id="mp-qr" title="Мой QR">▦</button>
      <div style="flex:1"></div><button class="icon-btn" id="mp-more" title="Ещё">⋮</button></div>
    <div class="tg-profile my-profile">
      <div class="tg-profile-hero">
        <label class="my-avatar-wrap" title="Выбрать фото">${avatarHtml(u, 'xxl')}
          <span class="my-camera-badge">📷</span>
          <input id="avatar-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden" /></label>
        <div class="tg-name">${escapeHtml(u.nickname)} ${verifiedBadge(u)}</div>
        <div class="tg-status"><span class="id-pill">${u.id}</span> в сети</div>
        <div class="tg-actions my-actions">
          <label class="tg-action" style="cursor:pointer"><i>📷</i><span>${L("Выбрать фото")}</span><input id="avatar-input-2" type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="hidden" /></label>
          <button class="tg-action" id="profile-edit"><i>✎</i><span>Изменить</span></button>
          <button class="tg-action" id="profile-to-settings"><i>⚙</i><span>Настройки</span></button>
        </div>
        <div class="tg-music-pill" id="my-balance-pill">💎 Баланс: ${diamondsText()} · потрачено ${u.spent_diamonds ?? 0} 💎</div>
      </div>
      ${myChannel ? `<div class="tg-info-card my-channel-card"><div class="tg-info-label" style="color:var(--accent);font-weight:700">Мой канал · ${myChannel.members_count} подписчика</div>
        <button class="user-pick" id="profile-channel" style="margin-top:8px">${avatarHtml(myChannel, 'sm', { badge: true })}
          <div class="user-pick-info"><div class="user-pick-name">${escapeHtml(myChannel.display_title)}</div>
          <div class="user-pick-sub">${myChannel.username ? '@' + escapeHtml(myChannel.username) : ''}</div></div><span>→</span></button>
      </div>` : ''}
      <div class="tg-info-card">
        ${u.phone ? `<div class="tg-info-row" id="my-phone-row"><div class="tg-info-val">${escapeHtml(formatPhone(u.phone))}</div><div class="tg-info-label">Телефон · нажмите, чтобы изменить</div></div>` : ''}
        <div class="tg-info-row" id="my-username-row"><div class="tg-info-val">${u.username ? '@' + escapeHtml(u.username) : 'не задан'}</div><div class="tg-info-label">Имя пользователя</div></div>
        ${fullName(u) ? `<div class="tg-info-row"><div class="tg-info-val">${escapeHtml(fullName(u))}</div><div class="tg-info-label">Имя и фамилия</div></div>` : ''}
        <div class="tg-info-row clickable-row" id="my-birthday-row"><div class="tg-info-val">🎂 ${birthdayLabel}</div><div class="tg-info-label">День рождения · нажмите, чтобы изменить</div></div>
        ${u.bio ? `<div class="tg-info-row"><div class="tg-info-val">${escapeHtml(u.bio)}</div><div class="tg-info-label">О себе · видят все</div></div>` : ''}
      </div>
      <div class="profile-gifts-head" style="margin-top:18px"><h4>🎁 Подарки и донаты</h4>
        <button class="btn btn-ghost btn-sm" id="profile-all-gifts">Все →</button></div>
      ${gifts.length ? `<div class="tg-gift-grid">${gifts.slice(0, 12).map((g) => {
        const info = giftInfo(g);
        return `<button class="tg-gift-card" data-gift-id="${g.id}"><span class="tg-gift-from">${escapeHtml((g.from?.nickname || '?').slice(0, 12))}</span>
          <span class="tg-gift-emoji">${info.emoji}</span><span class="tg-gift-cost">${g.cost} 💎</span></button>`;
      }).join('')}</div>` : '<div class="empty-hint">Подарков пока нет</div>'}
    </div>`;
  bindGiftCards($('#profile-body'));
  const onAvatar = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    try { const { user } = await uploadFile(file, true); syncMe(user); toast('Фото профиля обновлено', 'success'); }
    catch (err) { toast(err.message, 'error'); }
  };
  $('#avatar-input', $('#profile-body')).onchange = onAvatar;
  $('#avatar-input-2', $('#profile-body')).onchange = onAvatar;
  $('#profile-edit').onclick = openProfileEditModal;
  $('#profile-to-settings').onclick = () => setView('settings');
  $('#profile-all-gifts').onclick = () => openMyGiftsModal('in');
  $('#my-birthday-row').onclick = openBirthdayModal;
  $('#my-phone-row')?.addEventListener('click', openChangePhoneModal);
  $('#my-username-row').onclick = openProfileEditModal;
  $('#profile-channel')?.addEventListener('click', () => openChannelByUsername(u.channel_username));
  $('#my-balance-pill').onclick = () => setView('settings');
  $('#mp-more').onclick = () => openModal('Мой профиль', `<button class="btn btn-ghost btn-block" id="mp-edit">✎ Изменить профиль</button>
    <button class="btn btn-ghost btn-block" id="mp-bday">🎂 Изменить день рождения</button>
    <button class="btn btn-ghost btn-block" id="mp-settings">⚙ Настройки</button>
    <button class="btn btn-danger btn-block" id="mp-logout">${L("Выйти")}</button>`, (r, close) => {
    $('#mp-edit', r).onclick = () => { close(); openProfileEditModal(); };
    $('#mp-bday', r).onclick = () => { close(); openBirthdayModal(); };
    $('#mp-settings', r).onclick = () => { close(); setView('settings'); };
    $('#mp-logout', r).onclick = () => { close(); logout(); };
  });
  $('#mp-qr').onclick = () => openModal('Мой ID и @username', `<div style="text-align:center;font-size:20px;font-weight:700">ID ${u.id}<br />${u.username ? '@' + escapeHtml(u.username) : ''}</div>
    <p class="section-text" style="text-align:center">Поделитесь этим ID или @username — человек сможет найти вас и открыть профиль.</p>`);
  $('#profile-back').onclick = () => { state.profileTarget = null; setView('chats'); };
}

function openBirthdayModal() {
  const parts = String(state.me?.birthday || '').split('-');
  const curY = Number(parts[0]) || 2000, curM = Number(parts[1]) || 1, curD = Number(parts[2]) || 1;
  const years = Array.from({ length: 130 }, (_, i) => new Date().getFullYear() - i);
  const months = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  openModal('🎂 День рождения', `
    <p class="section-text">Раздел «День рождения» виден всем (можно скрыть в настройках конфиденциальности).</p>
    <div class="bday-selects">
      <label class="field"><span>День</span><select id="bd-day">${Array.from({ length: 31 }, (_, i) =>
        `<option value="${i + 1}" ${i + 1 === curD ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label>
      <label class="field"><span>Месяц</span><select id="bd-month">${months.map((m, i) =>
        `<option value="${i + 1}" ${i + 1 === curM ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
      <label class="field"><span>Год</span><select id="bd-year">${years.map((y) =>
        `<option value="${y}" ${y === curY ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
    </div>
    <div id="bd-error" class="form-error hidden"></div>
    <button class="btn btn-primary btn-block" id="bd-save" type="button">Сохранить дату</button>
    ${state.me?.birthday ? '<button class="btn btn-ghost btn-block" id="bd-clear" type="button" style="margin-top:8px">Убрать дату</button>' : ''}`, (root, close) => {
    $('#bd-save', root).onclick = async () => {
      const y = $('#bd-year', root).value, m = String($('#bd-month', root).value).padStart(2, '0'), d = String($('#bd-day', root).value).padStart(2, '0');
      const birthday = `${y}-${m}-${d}`;
      const dt = new Date(Number(y), Number(m) - 1, Number(d));
      if (dt.getFullYear() !== Number(y) || dt.getMonth() !== Number(m) - 1 || dt.getDate() !== Number(d)) {
        $('#bd-error', root).textContent = 'Такой даты не существует (например, 31 февраля)';
        $('#bd-error', root).classList.remove('hidden'); return;
      }
      try { const { user } = await api('/users/me', { method: 'PATCH', body: { birthday } }); syncMe(user); close(); toast('День рождения сохранён', 'success'); }
      catch (err) { $('#bd-error', root).textContent = err.message; $('#bd-error', root).classList.remove('hidden'); }
    };
    $('#bd-clear', root)?.addEventListener('click', async () => {
      try { const { user } = await api('/users/me', { method: 'PATCH', body: { birthday: null } }); syncMe(user); close(); toast('Дата удалена'); }
      catch (err) { toast(err.message, 'error'); }
    });
  });
}

/* ==================== Настройки ==================== */
function renderSettings() {
  const me = state.me, s = state.settings;
  const isOwner = !!me.is_owner;
  const toggleRow = (key, icon, label, sub = '') => `
    <div class="setting-row"><div><div class="setting-label">${icon} ${label}</div>${sub ? `<div class="setting-sub">${sub}</div>` : ''}</div>
      <button class="toggle ${s[key] ? 'on' : ''}" data-toggle="${key}"></button></div>`;
  $('#settings-body').innerHTML = `
    <div class="panel-card settings-card">
      <h4 class="panel-card-title">👤 Профиль</h4>
      <div class="balance-line"><span>💎 ${diamondsText()}</span><span>Lv.${me.level} · потрачено ${me.spent_diamonds} 💎</span></div>
      <div class="profile-actions">
        <button class="btn btn-primary btn-sm" id="s-edit-profile">✎ Изменить профиль</button>
        <button class="btn btn-ghost btn-sm" id="s-my-profile">Открыть профиль</button>
        <button class="btn btn-danger btn-sm" id="logout-btn">${L("Выйти")}</button>
      </div>
    </div>

    <div class="panel-card settings-card">
      <h4 class="panel-card-title">🌐 Язык и оформление</h4>
      <label class="field"><span>${L("Язык приложения")}</span><select id="lang-select">
        <option value="ru" ${s.language === 'ru' ? 'selected' : ''}>🇷🇺 Русский</option>
        <option value="en" ${s.language === 'en' ? 'selected' : ''}>🇬🇧 English</option>
        <option value="de" ${s.language === 'de' ? 'selected' : ''}>🇩🇪 Deutsch</option>
      </select></label>
      <div class="theme-grid">
        <button class="theme-card ${s.theme === 'newyear' ? 'active' : ''}" data-theme-pick="newyear"><span class="swatch" style="background:linear-gradient(135deg,#0b1d36,#e84855,#f6c96b)"></span>❄️ Новогодняя</button>
        <button class="theme-card ${s.theme === 'dark' ? 'active' : ''}" data-theme-pick="dark"><span class="swatch" style="background:linear-gradient(135deg,#0e1621,#2b5278)"></span>🌙 Тёмная</button>
        <button class="theme-card ${s.theme === 'light' ? 'active' : ''}" data-theme-pick="light"><span class="swatch" style="background:linear-gradient(135deg,#ffffff,#cfe6f8)"></span>☀️ Светлая</button>
      </div>
      ${toggleRow('snow', '❄️', 'Снегопад')}
      ${toggleRow('autoplay_news', '📰', 'Автолистание новостей')}
    </div>

    <div class="panel-card settings-card">
      <h4 class="panel-card-title">🔒 Конфиденциальность</h4>
      ${toggleRow('show_phone', '📱', L("Номер телефона в профиле"), 'Все увидят ваш номер')}
      ${toggleRow('show_last_seen', '🕒', L("Время последнего захода и онлайн"), 'Все увидят, когда вы были в сети')}
      ${toggleRow('show_avatar', '🖼', L("Фотография профиля"), 'Все увидят вашу аватарку')}
      ${toggleRow('show_birthday', '🎂', L("Дата рождения"), L("Все увидят дату рождения"))}
      ${toggleRow('show_gifts', '🎁', L("Подарки в профиле"), 'Все увидят полученные подарки')}
      ${toggleRow('allow_forward', '↪', L("Пересылка ваших сообщений"), 'Если выключено — по пересланному сообщению нельзя перейти на ваш профиль')}
      ${toggleRow('allow_calls', '📞', L("Звонки"), 'Все или никто')}
      ${toggleRow('allow_voice', '🎙', 'Голосовые сообщения', L("Могут ли вам отправлять голосовые"))}
      ${toggleRow('allow_invites', '👥', L("Приглашения в каналы и группы"))}
    </div>

    <div class="panel-card settings-card">
      <h4 class="panel-card-title">🔐 Безопасность</h4>
      <div class="meta" style="margin-bottom:10px"><span>${me.email_verified ? `✉️ ${escapeHtml(me.email)} ✓` : '✉️ Почта не привязана'}</span></div>
      <div class="profile-actions">
        <button class="btn btn-ghost btn-sm" id="btn-change-password">${L("Сменить пароль")}</button>
        <button class="btn btn-ghost btn-sm" id="btn-change-phone">Сменить номер</button>
        <button class="btn btn-ghost btn-sm" id="btn-bind-email">${me.email_verified ? L("Сменить почту") : 'Привязать почту'}</button>
      </div>
    </div>

    <div class="panel-card settings-card">
      <h4 class="panel-card-title">📢 Мой канал</h4>
      <small class="hint">Выберите свой канал — его увидят все в вашем профиле и смогут перейти по кнопке.</small>
      <select id="featured-channel" style="margin-top:8px">
        <option value="">Не показывать канал</option>
        ${state.chats.filter((c) => c.type === 'channel' && !c.system_key && (c.role === 'owner' || c.role === 'admin') && c.username)
          .map((c) => `<option value="${escapeHtml(c.username)}" ${me.channel_username === c.username ? 'selected' : ''}>@${escapeHtml(c.username)} — ${escapeHtml(c.display_title)}</option>`).join('')}
      </select>
      <button class="btn btn-primary btn-sm" id="btn-create-channel-settings" style="margin-top:10px">＋ Создать канал (до 3)</button>
    </div>

    <div class="panel-card settings-card">
      <h4 class="panel-card-title">🔄 Быстрое переключение аккаунтов</h4>
      <div id="linked-accounts"><div class="hint">Загрузка…</div></div>
      <button class="btn btn-ghost btn-sm" id="btn-link-account" style="margin-top:8px">${L("＋ Привязать свой другой аккаунт")}</button>
    </div>

    <div class="panel-card settings-card">
      <h4 class="panel-card-title">${L("💻 Устройства подключены к аккаунту")}</h4>
      <div id="devices-list"><div class="hint">Загрузка…</div></div>
    </div>

    ${isOwner ? `<div class="panel-card settings-card" id="owner-card">
      <h4 class="panel-card-title">${L("👑 Панель владельца")}</h4>
      <div id="owner-admin"></div>
    </div>` : ''}

    <div class="panel-card settings-card">
      <h4 class="panel-card-title">📦 Подарки</h4>
      <div class="profile-actions">
        <button class="btn btn-primary btn-sm" id="s-open-gifts">🎁 Подарок</button>
        <button class="btn btn-ghost btn-sm" id="s-donate">💎 Подарить алмазы</button>
        <button class="btn btn-ghost btn-sm" id="s-my-gifts">Все мои подарки</button>
      </div>
    </div>`;

  $('#s-edit-profile').onclick = openProfileEditModal;
  $('#s-my-profile').onclick = () => { state.profileTarget = null; setView('profile'); };
  $('#logout-btn').onclick = () => logout();
  $('#lang-select').onchange = (e) => saveSettings({ language: e.target.value });
  $$('[data-theme-pick]', $('#settings-body')).forEach((b) => b.onclick = () => saveSettings({ theme: b.dataset.themePick }));
  $$('[data-toggle]', $('#settings-body')).forEach((b) => b.onclick = () => saveSettings({ [b.dataset.toggle]: !state.settings[b.dataset.toggle] }));
  $('#featured-channel').onchange = (e) => api('/users/me', { method: 'PATCH', body: { channel_username: e.target.value || null } })
    .then(({ user }) => { syncMe(user); toast('Канал в профиле обновлён', 'success'); }).catch((err) => toast(err.message, 'error'));
  $('#btn-create-channel-settings').onclick = openCreateChannelModal;
  $('#btn-link-account').onclick = openLinkAccountModal;
  $('#btn-change-password').onclick = openChangePasswordModal;
  $('#btn-change-phone').onclick = openChangePhoneModal;
  $('#btn-bind-email').onclick = openBindEmailModal;
  $('#s-open-gifts').onclick = () => openGiftModal();
  $('#s-donate').onclick = () => openDiamondGiftModal();
  $('#s-my-gifts').onclick = () => openMyGiftsModal('in');
  loadDevices(); loadLinkedAccounts();
  if (isOwner) loadAdminPanel();
}
async function saveSettings(patch) {
  try {
    const { user } = await api('/users/me', { method: 'PATCH', body: { settings: patch } });
    state.settings = { ...DEFAULT_SETTINGS, ...(user.settings || {}) };
    syncMe(user); applySettings(); renderNews();
  } catch (err) { toast(err.message, 'error'); }
}
async function loadDevices() {
  try {
    const { devices } = await api('/users/me/devices'); state.devices = devices;
    const box = $('#devices-list'); if (!box) return;
    box.innerHTML = devices.map((d) => `<div class="device-row"><div><b>${escapeHtml(d.name)}</b>${d.current ? ' <span class="role-tag">это устройство</span>' : ''}
      <div class="hint">${formatFullDate(d.created_at)}</div></div>
      ${!d.current ? `<button class="btn btn-danger btn-sm" data-del-device="${d.id}">Удалить</button>` : ''}</div>`).join('');
    $$('[data-del-device]', box).forEach((b) => b.onclick = async () => {
      try { await api(`/users/me/devices/${b.dataset.delDevice}`, { method: 'DELETE' }); loadDevices(); toast('Устройство отключено'); }
      catch (err) { toast(err.message, 'error'); }
    });
  } catch (err) { const box = $('#devices-list'); if (box) box.innerHTML = `<div class="hint">${escapeHtml(err.message)}</div>`; }
}
async function loadLinkedAccounts() {
  try {
    const { accounts } = await api('/users/me/linked'); state.linkedAccounts = accounts;
    const box = $('#linked-accounts'); if (!box) return;
    box.innerHTML = accounts.length ? accounts.map((a) => `<div class="user-result">${avatarHtml(a, 'sm')}
      <div class="user-result-info"><div class="user-result-name">${displayNameHtml(a)}</div><div class="user-result-sub">ID ${a.id} · ${a.username ? '@' + escapeHtml(a.username) : ''}</div></div>
      <button class="btn btn-primary btn-sm" data-switch-account="${a.id}">Перейти</button></div>`).join('')
      : '<div class="hint">Других связанных аккаунтов нет</div>';
    $$('[data-switch-account]', box).forEach((b) => b.onclick = async () => {
      try {
        const data = await api('/users/me/switch', { method: 'POST', body: { user_id: Number(b.dataset.switchAccount) } });
        state.token = data.token; localStorage.setItem('telega_token', data.token);
        state.ws?.close(); state.ws = null; state.activeChatId = null;
        await bootstrap(); toast('Аккаунт переключён', 'success');
      } catch (err) { toast(err.message, 'error'); }
    });
  } catch {}
}

/* ==================== Чаты и поиск над чатами ==================== */
function previewText(chat) {
  const m = chat.last_message;
  if (!m) return L("Начните общение");
  if (m.deleted_at) return 'Сообщение удалено';
  if (m.gift_key) { const info = giftInfo({ gift_key: m.gift_key, cost: m.gift_cost }); return `${info.emoji} ${m.gift_key === 'diamonds' ? 'Донат' : L("Подарок")}: ${info.title}`; }
  if (!m.sender_id) return m.text;
  const prefix = m.sender_id === state.me?.id ? 'Вы: ' : '';
  const body = m.text || (m.attachment_url ? (/^image\//i.test(m.attachment_mime || '') ? '📷 Фото' : /^audio\//i.test(m.attachment_mime || '') ? '🎵 Аудио' : '📎 Файл') : '');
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
  box.innerHTML = list.length ? list.map((c) => {
    const entity = chatAvatarEntity(c);
    const isSaved = c.system_key?.startsWith('saved:');
    const dot = c.type === 'direct' && c.direct_user && state.online.has(c.direct_user.id) ? '<span class="chat-item-dot"></span>' : '';
    const marker = isSaved ? '⭐' : '';
    return `<div class="chat-item ${c.id === state.activeChatId ? 'active' : ''}" data-chat-id="${c.id}" role="button" tabindex="0">
      ${avatarHtml(entity, '', { badge: c.type !== 'direct' && !c.system_key })}${dot}
      <div class="chat-item-body">
        <div class="chat-item-top">
          <span class="chat-item-title">${marker} ${c.type === 'direct' ? displayNameHtml(c.direct_user || { nickname: c.display_title }) : `${escapeHtml(c.display_title)}${verifiedBadge(c)}`}</span>
          <span class="chat-item-time">${formatListTime(c.last_message?.created_at || c.updated_at)}</span>
        </div>
        <div class="chat-item-bottom">
          <span class="chat-item-preview">${c.is_favorite ? '<span class="chat-pin">📌</span>' : ''}${escapeHtml(previewText(c))}${c.last_message?.sender_id === state.me.id ? `<span class="chat-checks">${(c.others_read_message_id ?? c.last_read_message_id) >= c.last_message.id ? '✓✓' : '✓'}</span>` : ''}</span>
          ${c.unread_count > 0 ? `<span class="badge">${c.unread_count > 99 ? '99+' : c.unread_count}</span>` : ''}
        </div>
      </div>
      <button class="chat-star ${c.is_favorite ? 'on' : ''}" data-star-chat="${c.id}" title="В избранное">${c.is_favorite ? '★' : '☆'}</button>
    </div>`;
  }).join('') : `<div class="empty-hint">${q ? 'Ничего не найдено' : state.chatFilter === 'favorites' ? L("Отметьте чат звёздочкой") : 'Нет чатов'}</div>`;
}
function renderPinnedBar(chat) {
  const bar = $('#pinned-bar');
  const pinned = chat?.pinned_message;
  if (!pinned || pinned.deleted_at) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
  bar.innerHTML = `<span class="pin-icon">📌</span><div class="pin-text"><b>${escapeHtml(pinned.sender?.nickname || 'Сообщение')}</b><span>${escapeHtml((pinned.text || 'Вложение').slice(0, 120))}</span></div>
    <button class="icon-btn" id="btn-pin-goto" title="Перейти">→</button>
    ${canManage(chat) || chat.type === 'direct' ? '<button class="icon-btn" id="btn-pin-remove" title="Открепить">✕</button>' : ''}`;
  bar.classList.remove('hidden');
  $('#btn-pin-goto').onclick = () => $(`[data-msg-id="${pinned.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  $('#btn-pin-remove')?.addEventListener('click', () => unpinChat(chat.id));
}
function renderChatHeader(chat) {
  $('#chat-header-avatar').innerHTML = avatarHtml(chatAvatarEntity(chat), 'sm', { badge: chat.type !== 'direct' && !chat.system_key });
  let sub = chat.system_key?.startsWith('saved:') ? 'только вы видите этот чат'
    : chat.type === 'direct'
      ? (state.online.has(chat.direct_user?.id) ? '<span class="online">в сети</span>' : `был(а) ${chat.direct_user?.last_seen_at ? formatListTime(chat.direct_user.last_seen_at) : 'недавно'}`)
      : `${chat.type === 'channel' ? 'канал' : 'группа'} · ${chat.members_count} участн.` + (chat.username ? ` · @${escapeHtml(chat.username)}` : '');
  const typing = getTypingUsers(chat.id);
  if (typing.length) sub = `<span class="typing">${escapeHtml(typing.join(', '))} печатает…</span>`;
  const nameHtml = chat.type === 'direct'
    ? displayNameHtml(chat.direct_user || { nickname: chat.display_title })
    : `${escapeHtml(chat.display_title)}${verifiedBadge(chat)}`;
  $('#chat-header-info').innerHTML = `<div class="chat-header-title">${nameHtml}
      ${chat.direct_user?.id ? `<span class="id-tag">ID ${chat.direct_user.id}</span>` : ''}
      ${chat.username ? `<span class="role-tag">@${escapeHtml(chat.username)}</span>` : ''}
      ${chat.direct_user?.id ? '<button class="icon-btn btn-gift-mini" id="btn-header-gift" title="Подарок">🎁</button>' : ''}
    </div><div class="chat-header-sub">${sub}</div>`;
  $('#btn-header-gift')?.addEventListener('click', () => openGiftModal(chat.direct_user));
  $('#btn-call').classList.toggle('hidden', chat.type !== 'direct' || !!chat.system_key);
  renderPinnedBar(chat);
  const star = $('#btn-star-chat');
  star.textContent = chat.is_favorite ? '★' : '☆';
  star.classList.toggle('active', !!chat.is_favorite);
  star.classList.toggle('hidden', !!chat.system_key);
}
function renderComposer() {
  const chat = activeChat(), allowed = canPost(chat);
  ['#message-input', '#btn-send', '#btn-attach', '#btn-emoji', '#btn-voice', '#btn-composer-gift'].forEach((s) => { $(s).disabled = !allowed || !chat; });
  const note = $('#composer-note');
  if (chat && !allowed) { note.textContent = chat.type === 'channel' ? 'Публиковать посты могут только администраторы' : 'Нет прав на отправку сообщений'; note.classList.remove('hidden'); }
  else note.classList.add('hidden');
}
function renderMessages(scrollBottom = true) {
  const container = $('#messages'), chat = activeChat();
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
    const fwd = m.forwarded_from_name ? `<div class="msg-forward" ${m.forwarded_from_user_id ? `data-forward-user="${m.forwarded_from_user_id}"` : ''}>↪ Переслано от ${escapeHtml(m.forwarded_from_name)}</div>` : '';
    let attachment = '';
    if (m.attachment_url) {
      const mime = m.attachment_mime || '', url = escapeHtml(m.attachment_url), name = escapeHtml(m.attachment_name || 'Файл');
      if (/^image\//i.test(mime) || /\.(png|jpe?g|webp|gif|svg|bmp|heic)(\?|$)/i.test(m.attachment_url)) {
        attachment = `<div class="msg-attachment"><img src="${url}" data-lightbox="${url}" alt="${name}" loading="lazy" /></div>`;
      } else if (/^audio\//i.test(mime) || /\.(mp3|m4a|ogg|wav|aac|flac|opus|webm)(\?|$)/i.test(m.attachment_url)) {
        attachment = `<div class="msg-attachment msg-audio"><div class="media-caption">🎵 ${name}</div><audio controls preload="metadata" src="${url}"></audio></div>`;
      } else if (/^video\//i.test(mime) || /\.(mp4|webm|mov|avi|mkv|ogv)(\?|$)/i.test(m.attachment_url)) {
        attachment = `<div class="msg-attachment msg-video"><video controls preload="metadata" src="${url}"></video><div class="media-caption">🎬 ${name}</div></div>`;
      } else {
        attachment = `<div class="msg-attachment"><a class="msg-file" href="${url}" download="${name}" target="_blank" rel="noopener"><span class="msg-file-icon">📎</span><span class="msg-file-name">${name}</span><span class="msg-file-download">↓</span></a></div>`;
      }
    }
    const giftMeta = m.gift_key ? giftInfo({ gift_key: m.gift_key, cost: m.gift_cost }) : null;
    const giftCard = giftMeta ? `<div class="msg-gift-card"><span class="gift-card-emoji">${giftMeta.emoji}</span>
      <div><div class="gift-card-title">${m.gift_key === 'diamonds' ? '💎 Донат алмазами' : '🎁 Подарок'}</div>
      <div class="gift-card-sub">${escapeHtml(giftMeta.title)} · ${m.gift_cost} 💎</div></div></div>` : '';
    const noteText = m.gift_key && m.text ? (m.text.includes('\n') ? m.text.split('\n').slice(1).join('\n') : '') : m.text;
    const reactions = (m.reactions || []).map((r) =>
      `<button class="reaction-chip ${r.mine ? 'mine' : ''}" data-react="${escapeHtml(r.emoji)}" data-id="${m.id}">${escapeHtml(r.emoji)} <span>${r.count}</span>${r.total_cost ? `<small>💎${r.total_cost}</small>` : ''}</button>`).join('');
    const isRead = out && (chat.others_read_message_id ?? chat.last_read_message_id) >= m.id;
    const own = out;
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
        ${showSender ? `<div class="msg-sender" data-open-user="${senderUser.id}">${displayNameHtml(senderUser)}</div>` : ''}
        ${fwd}${reply}${attachment}${giftCard}
        ${noteText ? `<div class="msg-text">${linkify(noteText)}</div>` : ''}
        <div class="msg-meta">${m.edited_at ? '<span class="msg-edited">изм.</span>' : ''}<span>${formatTime(m.created_at)}</span>
          ${out ? `<span class="msg-checks ${isRead ? 'read' : ''}">${isRead ? '✓✓' : '✓'}</span>` : ''}</div>
      </div>${reactions ? `<div class="msg-reactions">${reactions}</div>` : ''}</div>`;
    if (Array.isArray(m.quick_replies) && m.quick_replies.length) {
      html += `<div class="quick-replies">${m.quick_replies.map((qr) => `<button class="quick-reply" data-quick="${escapeHtml(qr)}">${escapeHtml(qr)}</button>`).join('')}</div>`;
    }
  }
  container.innerHTML = html;
  if (scrollBottom || nearBottom) scrollToBottomNow();
  updateScrollButton();
}
function scrollToBottomNow() { const c = $('#messages'); c.scrollTop = c.scrollHeight; }
function updateScrollButton() { const c = $('#messages'); $('#btn-scroll-bottom').classList.toggle('hidden', c.scrollHeight - c.scrollTop - c.clientHeight <= 160); }
function updateChatInList(chat) {
  const idx = state.chats.findIndex((c) => c.id === chat.id);
  if (idx >= 0) state.chats[idx] = chat; else state.chats.unshift(chat);
  state.chats.sort((a, b) => (a.is_favorite ? 0 : 1) - (b.is_favorite ? 0 : 1)
    || (a.is_system ? 0 : 1) - (b.is_system ? 0 : 1)
    || (b.last_message?.id || b.id) - (a.last_message?.id || a.id));
  renderChatList();
}
function appendMessage(msg, { onlyExisting = false } = {}) {
  if (onlyExisting && !state.messages.some((m) => m.id === msg.id)) return;
  const chat = state.chats.find((c) => c.id === msg.chat_id);
  if (chat) {
    if (!chat.last_message || msg.id > chat.last_message.id) chat.last_message = msg;
    if (chat.id !== state.activeChatId && msg.sender_id !== state.me.id && !msg.deleted_at) chat.unread_count = (chat.unread_count || 0) + 1;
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
  const m = state.typing.get(chatId); if (!m) return [];
  return [...m.keys()].map((uid) => uid === 0 ? 'ИИ' : (state.cachedUsers.get(uid)?.nickname || 'Кто-то'));
}
function setTyping(chatId, userId, active) {
  if (!state.typing.has(chatId)) state.typing.set(chatId, new Map());
  const map = state.typing.get(chatId), prev = map.get(userId);
  if (prev) clearTimeout(prev);
  if (active) map.set(userId, setTimeout(() => { map.delete(userId); if (state.activeChatId === chatId) renderChatHeader(activeChat()); }, 3500));
  else map.delete(userId);
  if (state.activeChatId === chatId) renderChatHeader(activeChat());
}

/* ==================== Поиск людей и каналов (над чатами) ==================== */
let globalTimer = null;
async function doGlobalSearch() {
  const q = state.globalQuery.trim();
  const box = $('#global-search-results');
  $('#clear-global-search').classList.toggle('hidden', !q);
  if (!q) { box.classList.add('hidden'); box.innerHTML = ''; state.globalResults = null; renderChatList(); return; }
  try {
    const [{ users }, { chats }] = await Promise.all([
      api(`/users/search?q=${encodeURIComponent(q)}`), api(`/chats/search?q=${encodeURIComponent(q)}`),
    ]);
    state.globalResults = { users, chats };
    box.classList.remove('hidden');
    box.innerHTML = `
      ${users.length ? `<div class="global-section">Люди</div>${users.map((u) => `<button class="user-pick" data-search-user="${u.id}">${avatarHtml(u, 'sm')}
        <div class="user-pick-info"><div class="user-pick-name">${displayNameHtml(u)}${bannedBadge(u)}</div>
        <div class="user-pick-sub">ID ${u.id} · ${u.username ? '@' + escapeHtml(u.username) : ''}</div></div>
        <span>→</span></button>`).join('')}` : ''}
      ${chats.length ? `<div class="global-section">Каналы</div>${chats.map((c) => `<button class="user-pick" data-search-channel="${escapeHtml(c.username || '')}">${avatarHtml(c, 'sm', { badge: true })}
        <div class="user-pick-info"><div class="user-pick-name">${escapeHtml(c.display_title)}</div>
        <div class="user-pick-sub">${c.username ? '@' + escapeHtml(c.username) : 'без @username'} · ${c.members_count} подписч.</div></div>
        <span>→</span></button>`).join('')}` : ''}
      ${!users.length && !chats.length ? '<div class="empty-hint">${L("Никого и ничего не найдено")}</div>' : ''}`;
    $$('[data-search-user]', box).forEach((b) => b.onclick = () => { box.classList.add('hidden'); openUserProfile(Number(b.dataset.searchUser)); });
    $$('[data-search-channel]', box).forEach((b) => b.onclick = () => { if (b.dataset.searchChannel) { box.classList.add('hidden'); openChannelByUsername(b.dataset.searchChannel); } });
  } catch (err) { box.innerHTML = `<div class="empty-hint">${escapeHtml(err.message)}</div>`; box.classList.remove('hidden'); }
}

/* ==================== Новости и истории ==================== */
function renderNews() {
  const stage = $('#slide-stage'), progress = $('#slide-progress'), counter = $('#slide-counter');
  clearTimeout(state.slideTimer);
  progress.classList.toggle('paused', state.slidePaused || !state.settings.autoplay_news);
  if (!state.slides.length) {
    progress.innerHTML = ''; counter.textContent = '0 / 0';
    stage.innerHTML = `<div class="slide-empty">❄️<br />Новостей пока нет${state.me?.is_creator ? '.<br />Нажмите «＋ Новость»' : ''}</div>`;
    return;
  }
  state.slideIndex = ((state.slideIndex % state.slides.length) + state.slides.length) % state.slides.length;
  const slide = state.slides[state.slideIndex];
  stage.style.background = `linear-gradient(160deg, ${slide.accent || '#2aabee'}, #1b2a4a)`;
  stage.innerHTML = `${slide.image_url ? `<img class="slide-img" src="${escapeHtml(slide.image_url)}" alt="" />` : ''}
    ${state.me?.is_creator ? `<button class="slide-del" data-del-slide="${slide.id}" title="Удалить слайд">✕</button>` : ''}
    <div class="slide-content"><h3 class="slide-title">${escapeHtml(slide.title)}</h3>
      ${slide.text ? `<p class="slide-text">${escapeHtml(slide.text)}</p>` : ''}
      <div class="slide-author"><span>✦ ${escapeHtml(slide.author)} · ${formatListTime(slide.created_at)}</span>
        <button class="slide-like ${slide.liked ? 'liked' : ''}" data-like-slide="${slide.id}">❤️ ${slide.likes}</button></div>
    </div>`;
  progress.innerHTML = state.slides.map((_, i) => `<span class="${i < state.slideIndex ? 'done' : i === state.slideIndex ? 'active' : ''}"><i></i></span>`).join('');
  counter.textContent = `${state.slideIndex + 1} / ${state.slides.length}`;
  if (state.settings.autoplay_news && !state.slidePaused && state.slides.length > 1) {
    state.slideTimer = setTimeout(() => { state.slideIndex++; renderNews(); }, 8000);
  }
}
function nextSlide(step) { if (state.slides.length) { state.slideIndex += step; renderNews(); } }
function renderStories() {
  const box = $('#stories-scroll'); if (!box) return;
  const byUser = new Map();
  for (const s of state.stories) { if (!byUser.has(s.user_id)) byUser.set(s.user_id, []); byUser.get(s.user_id).push(s); }
  const entries = [...byUser.values()].map((list) => [...list].sort((a, b) => a.id - b.id));
  entries.sort((a, b) => (a[0].viewed ? 1 : 0) - (b[0].viewed ? 1 : 0) || b[b.length - 1].id - a[a.length - 1].id);
  box.innerHTML = entries.map((list) => {
    const first = list[0], author = first.author, mine = author.id === state.me?.id;
    return `<button class="story-avatar ${first.viewed && !mine ? 'viewed' : ''}" data-story-user="${author.id}">
      <span class="story-ring" style="--ring:${escapeHtml(first.accent || '#2aabee')}">${avatarHtml(author, 'md')}</span>
      <small>${mine ? 'Вы' : escapeHtml((author.nickname || '').split(' ')[0])}</small>
      ${list.length > 1 ? `<em>${list.length}</em>` : ''}</button>`;
  }).join('') || '<span class="stories-empty">Истории появятся здесь</span>';
  $$('[data-story-user]', box).forEach((b) => b.onclick = () => openStoryViewer(Number(b.dataset.storyUser)));
}
function openStoryViewer(userId) {
  const list = state.stories.filter((s) => s.user_id === userId).sort((a, b) => a.id - b.id);
  if (!list.length) return;
  let idx = 0;
  openModal('История 📖', '', (root, close) => {
    const body = $('.modal-body', root);
    const show = async () => {
      const s = list[idx];
      body.innerHTML = `<div class="story-view-card" style="background:${s.image_url ? '#0e1621' : `linear-gradient(160deg, ${escapeHtml(s.accent || '#2aabee')}, #152741)`}">
        ${s.image_url ? `<img src="${escapeHtml(s.image_url)}" alt="" />` : ''}
        <div class="story-view-progress">${Array.from({ length: list.length }, (_, i) => `<i class="${i <= idx ? 'on' : ''}"></i>`).join('')}</div>
        <div class="story-view-head">${avatarHtml(s.author, 'sm')}
          <div><div class="story-view-name">${displayNameHtml(s.author)}</div><div>${formatFullDate(s.created_at)}</div></div>
          ${s.user_id === state.me?.id || state.me?.is_owner ? `<button class="icon-btn" data-del-story="${s.id}">✕</button>` : ''}</div>
        ${s.text ? `<div class="story-view-text">${escapeHtml(s.text)}</div>` : ''}
        <div class="story-view-foot"><span>👁 ${s.views} просмотров</span>
          ${s.user_id !== state.me?.id ? `<button class="btn btn-primary btn-sm" data-story-gift="${s.author.id}">🎁 Подарок</button>` : ''}</div>
      </div><div class="story-nav"><button class="btn btn-ghost btn-sm" id="story-prev" ${idx === 0 ? 'disabled' : ''}>‹ Назад</button>
        <button class="btn btn-ghost btn-sm" id="story-next" ${idx === list.length - 1 ? 'disabled' : ''}>Вперёд ›</button></div>`;
      if (!s.viewed) { s.viewed = true; api(`/stories/${s.id}/view`, { method: 'POST', body: {} }).then(({ views }) => { s.views = views; renderStories(); }).catch(() => {}); }
      $('#story-prev', root).onclick = () => { if (idx > 0) { idx--; show(); } };
      $('#story-next', root).onclick = () => { if (idx < list.length - 1) { idx++; show(); } };
      $('[data-del-story]', root)?.addEventListener('click', async () => {
        await api(`/stories/${s.id}`, { method: 'DELETE' });
        state.stories = state.stories.filter((x) => x.id !== s.id); renderStories();
        list.splice(idx, 1); if (!list.length) close(); else { idx = Math.min(idx, list.length - 1); show(); }
      });
      $('[data-story-gift]', root)?.addEventListener('click', () => openGiftModal(s.author));
    };
    show();
  });
}
function openStoryCreateModal() {
  const accents = ['#2aabee', '#e84855', '#1f8a70', '#f2a93b', '#8b5cf6', '#e05a8a'];
  let accent = accents[0];
  openModal('Новая история 📖', `<form id="story-form">
    <label class="field"><span>Текст</span><textarea id="s-text" rows="3" maxlength="500"></textarea></label>
    <label class="field"><span>Фото <em>до 5 МБ</em></span><input id="s-image" type="file" accept="image/png,image/jpeg,image/webp,image/gif" /></label>
    <div class="field"><span>Цвет фона</span><div class="accent-picker">
      ${accents.map((a, i) => `<button type="button" class="accent-dot ${i === 0 ? 'active' : ''}" data-saccent="${a}" style="background:${a}"></button>`).join('')}</div></div>
    <small class="hint">История видна 24 часа.</small><div id="story-error" class="form-error hidden"></div>
    <button class="btn btn-primary btn-block" type="submit" style="margin-top:12px">Опубликовать</button></form>`, (root, close) => {
    $$('[data-saccent]', root).forEach((b) => b.onclick = () => { accent = b.dataset.saccent; $$('[data-saccent]', root).forEach((x) => x.classList.toggle('active', x === b)); });
    $('#story-form', root).onsubmit = async (e) => {
      e.preventDefault();
      try {
        const fd = new FormData(); fd.append('text', $('#s-text', root).value); fd.append('accent', accent);
        const file = $('#s-image', root).files?.[0]; if (file) fd.append('image', file);
        const { story } = await api('/stories', { method: 'POST', formData: fd });
        state.stories.unshift(story); renderStories(); close(); toast('История опубликована ✨', 'success');
      } catch (err) { $('#story-error', root).textContent = err.message; $('#story-error', root).classList.remove('hidden'); }
    };
  });
}
function openNewsModal() {
  const accents = ['#e84855', '#2aabee', '#1f8a70', '#f2a93b', '#8b5cf6', '#e05a8a'];
  let accent = accents[0];
  openModal('Новый слайд новостей ❄️', `<form id="news-form">
    <label class="field"><span>Заголовок</span><input id="n-title" maxlength="80" required /></label>
    <label class="field"><span>Текст</span><textarea id="n-text" rows="4" maxlength="240"></textarea></label>
    <label class="field"><span>Изображение</span><input id="n-image" type="file" accept="image/png,image/jpeg,image/webp,image/gif" /></label>
    <div class="field"><span>Цвет</span><div class="accent-picker">${accents.map((a, i) => `<button type="button" class="accent-dot ${i === 0 ? 'active' : ''}" data-accent="${a}" style="background:${a}"></button>`).join('')}</div></div>
    <div id="news-error" class="form-error hidden"></div><button class="btn btn-primary btn-block" type="submit">Опубликовать слайд</button></form>`, (root, close) => {
    $$('[data-accent]', root).forEach((b) => b.onclick = () => { accent = b.dataset.accent; $$('[data-accent]', root).forEach((x) => x.classList.toggle('active', x === b)); });
    $('#news-form', root).onsubmit = async (e) => {
      e.preventDefault();
      try {
        const fd = new FormData(); fd.append('title', $('#n-title', root).value); fd.append('text', $('#n-text', root).value); fd.append('accent', accent);
        const file = $('#n-image', root).files?.[0]; if (file) fd.append('image', file);
        const { slide } = await api('/news', { method: 'POST', formData: fd });
        state.slides.push(slide); state.slideIndex = state.slides.length - 1; renderNews(); close(); toast('Слайд опубликован ❄️', 'success');
      } catch (err) { $('#news-error', root).textContent = err.message; $('#news-error', root).classList.remove('hidden'); }
    };
  });
}

/* ==================== Подарки и алмазы ==================== */
function openMyGiftsModal(initialDir = 'in') {
  let dir = initialDir;
  openModal('🎁 Мои подарки', `<div class="modal-tabs"><button class="tab active" data-gdir="in">Полученные</button><button class="tab" data-gdir="out">Отправленные</button></div>
    <div id="my-gifts-list" class="gift-log-list"><div class="hint">Загрузка…</div></div>`, (root) => {
    const load = async () => {
      $$('[data-gdir]', root).forEach((t) => t.classList.toggle('active', t.dataset.gdir === dir));
      try {
        const { gifts } = await api(`/gifts?direction=${dir}`);
        state.myGifts = gifts;
        const box = $('#my-gifts-list', root);
        box.innerHTML = gifts.length ? gifts.map((g) => giftRowHtml(g, dir)).join('') : '<div class="empty-hint">Подарков пока нет</div>';
        bindGiftCards(box);
      } catch (err) { $('#my-gifts-list', root).textContent = err.message; }
    };
    $$('[data-gdir]', root).forEach((t) => t.onclick = () => { dir = t.dataset.gdir; load(); });
    load();
  });
}
function giftTargetHtml(entity, isChat) {
  return `<div class="user-result">${avatarHtml(entity, 'sm', { badge: isChat })}<div class="user-result-info">
    <div class="user-result-name">${isChat ? escapeHtml(entity.display_title || entity.title) : displayNameHtml(entity)}</div>
    <div class="user-result-sub">${isChat ? L("публичный канал") : 'ID ' + entity.id}</div></div></div>`;
}
function openGiftModal(targetUser = null, presetKey = null, targetChat = null) {
  const gifts = state.catalog.gifts || [];
  let giftKey = presetKey || gifts[0]?.key, toUser = targetUser, toChat = targetChat;
  openModal('🎁 Отправить подарок', `
    <div id="gift-target">${toChat ? giftTargetHtml(toChat, true) : toUser ? giftTargetHtml(toUser, false)
      : `<label class="field"><span>Кому <em>ID, @username, имя или канал</em></span><div class="input-prefix"><span>⌕</span><input id="gift-search" placeholder="Например, 2, admin или @канал" /></div></label><div id="gift-results" class="gift-results"></div>`}</div>
    <div class="gift-grid-modal" id="gift-grid"></div><div id="gift-summary" style="margin:10px 0"></div>
    <label class="field"><span>Подпись</span><input id="gift-note" maxlength="240" placeholder="С праздником! ❄️" /></label>
    <div id="gift-error" class="form-error hidden"></div>
    <button class="btn btn-primary btn-block" id="gift-send" type="button">${L("Отправить подарок")}</button>
    <button class="btn btn-ghost btn-block" id="gift-diamonds-instead" type="button" style="margin-top:8px">💎 Подарить алмазы вместо сувенира</button>`, (root, close) => {
    const render = () => {
      const gift = gifts.find((g) => g.key === giftKey);
      $('#gift-grid', root).innerHTML = gifts.map((g) => `<button type="button" class="gift-choice ${g.key === giftKey ? 'active' : ''}" data-g="${g.key}">
        <span>${g.emoji}</span><small>${escapeHtml(g.title)}</small><em>${g.cost} 💎</em>
        ${g.limited ? `<small style="color:var(--accent)">осталось ${g.remaining ?? 0}/${g.limit}</small>` : ''}</button>`).join('');
      $$('[data-g]', root).forEach((b) => b.onclick = () => { giftKey = b.dataset.g; render(); });
      $('#gift-summary', root).innerHTML = gift ? `<div class="gift-preview">${gift.emoji} <b>${escapeHtml(gift.title)}</b> · ${gift.cost} 💎${gift.limited ? ` · осталось ${gift.remaining ?? 0}` : ''}</div><div class="hint">Баланс: ${diamondsText()}</div>` : '';
    };
    render();
    $('#gift-diamonds-instead', root).onclick = () => { close(); openDiamondGiftModal(toUser, toChat); };
    if (!toUser && !toChat) {
      $('#gift-search', root).oninput = async () => {
        const q = $('#gift-search', root).value.trim(), box = $('#gift-results', root);
        if (!q) { box.innerHTML = ''; return; }
        const [{ users }, { chats }] = await Promise.all([
          api(`/users/search?q=${encodeURIComponent(q)}`), api(`/chats/search?q=${encodeURIComponent(q)}`),
        ]);
        box.innerHTML = `${users.filter((u) => u.id !== state.me.id).map((u) => `<button type="button" class="user-pick" data-gift-to="${u.id}">${avatarHtml(u, 'sm')}
            <div class="user-pick-info"><div class="user-pick-name">${displayNameHtml(u)}</div><div class="user-pick-sub">ID ${u.id}</div></div></button>`).join('')}
          ${chats.map((c) => `<button type="button" class="user-pick" data-gift-chat="${c.id}">${avatarHtml(c, 'sm', { badge: true })}
            <div class="user-pick-info"><div class="user-pick-name">${escapeHtml(c.display_title)}</div><div class="user-pick-sub">канал ${c.username ? '@' + escapeHtml(c.username) : ''}</div></div></button>`).join('')}`
          || '<div class="empty-hint">${L("Никого и ничего не найдено")}</div>';
        $$('[data-gift-to]', box).forEach((b) => b.onclick = () => {
          toUser = users.find((u) => u.id === Number(b.dataset.giftTo)); toChat = null;
          $('#gift-target', root).innerHTML = giftTargetHtml(toUser, false);
        });
        $$('[data-gift-chat]', box).forEach((b) => b.onclick = () => {
          toChat = chats.find((c) => c.id === Number(b.dataset.giftChat)); toUser = null;
          $('#gift-target', root).innerHTML = giftTargetHtml(toChat, true);
        });
      };
      $('#gift-search', root).focus();
    }
    $('#gift-send', root).onclick = async () => {
      const err = $('#gift-error', root); err.classList.add('hidden');
      if (!toUser && !toChat) { err.textContent = 'Выберите получателя'; err.classList.remove('hidden'); return; }
      try {
        const body = { gift_key: giftKey, text: $('#gift-note', root).value,
          ...(toChat ? { to_chat_id: toChat.id } : { to_user_id: toUser.id }) };
        const { balance } = await api('/gifts', { method: 'POST', body });
        state.balance = { ...state.balance, ...balance }; close(); renderMeCard();
        if (state.view === 'profile' && state.profileTarget?.id === toUser?.id) openUserProfile(toUser.id);
        toast(`🎁 Подарок отправлен для ${toChat ? toChat.display_title : toUser.nickname}!`, 'success');
      } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    };
  });
}
function openDiamondGiftModal(presetUser = null, presetChat = null) {
  let toUser = presetUser, toChat = presetChat;
  openModal('💎 Подарить алмазы', `
    <div id="dg-target">${toChat ? giftTargetHtml(toChat, true) : toUser ? giftTargetHtml(toUser, false)
      : `<label class="field"><span>Кому <em>ID, @username, имя или канал</em></span><div class="input-prefix"><span>⌕</span><input id="dg-search" placeholder="Например, 2, admin или @канал" /></div></label><div id="dg-results" class="gift-results"></div>`}</div>
    <label class="field"><span>Количество алмазов</span><input id="dg-amount" type="number" min="1" max="100000" value="10" required /></label>
    <div class="hint" style="margin-bottom:10px">Ваш баланс: ${diamondsText()}</div>
    <label class="field"><span>Подпись</span><input id="dg-note" maxlength="240" placeholder="С праздником! ❄️" /></label>
    <label class="confirm-check"><input type="checkbox" id="dg-confirm" /> <span>Подтверждаю отправку алмазов</span></label>
    <div id="dg-error" class="form-error hidden"></div>
    <button class="btn btn-primary btn-block" id="dg-send" type="button">Отправить алмазы</button>`, (root, close) => {
    if (!toUser) {
      $('#dg-search', root).oninput = async () => {
        const q = $('#dg-search', root).value.trim(), box = $('#dg-results', root);
        if (!q) { box.innerHTML = ''; return; }
        const [{ users }, { chats }] = await Promise.all([
          api(`/users/search?q=${encodeURIComponent(q)}`), api(`/chats/search?q=${encodeURIComponent(q)}`),
        ]);
        box.innerHTML = `${users.filter((u) => u.id !== state.me.id).map((u) => `<button type="button" class="user-pick" data-dg-to="${u.id}">${avatarHtml(u, 'sm')}
            <div class="user-pick-info"><div class="user-pick-name">${displayNameHtml(u)}</div><div class="user-pick-sub">ID ${u.id}</div></div></button>`).join('')}
          ${chats.map((c) => `<button type="button" class="user-pick" data-dg-chat="${c.id}">${avatarHtml(c, 'sm', { badge: true })}
            <div class="user-pick-info"><div class="user-pick-name">${escapeHtml(c.display_title)}</div><div class="user-pick-sub">канал</div></div></button>`).join('')}`
          || '<div class="empty-hint">${L("Никого и ничего не найдено")}</div>';
        $$('[data-dg-to]', box).forEach((b) => b.onclick = () => {
          toUser = users.find((u) => u.id === Number(b.dataset.dgTo)); toChat = null;
          $('#dg-target', root).innerHTML = giftTargetHtml(toUser, false);
        });
        $$('[data-dg-chat]', box).forEach((b) => b.onclick = () => {
          toChat = chats.find((c) => c.id === Number(b.dataset.dgChat)); toUser = null;
          $('#dg-target', root).innerHTML = giftTargetHtml(toChat, true);
        });
      };
      $('#dg-search', root).focus();
    }
    $('#dg-send', root).onclick = async () => {
      const err = $('#dg-error', root); err.classList.add('hidden');
      if (!toUser && !toChat) { err.textContent = 'Выберите получателя'; err.classList.remove('hidden'); return; }
      if (!$('#dg-confirm', root).checked) { err.textContent = 'Поставьте галочку подтверждения'; err.classList.remove('hidden'); return; }
      try {
        const amount = Number($('#dg-amount', root).value);
        const { balance } = await api('/gifts/diamonds', { method: 'POST', body: {
          ...(toChat ? { to_chat_id: toChat.id } : { to_user_id: toUser.id }),
          amount, text: $('#dg-note', root).value, confirm: true } });
        state.balance = { ...state.balance, ...balance }; close(); renderMeCard();
        toast(`💎 Отправлено ${amount} алмазов для ${toChat ? toChat.display_title : toUser.nickname}!`, 'success');
      } catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    };
  });
}

/* ==================== Профиль, безопасность, каналы ==================== */
function openProfileEditModal() {
  const me = state.me;
  openModal('Изменить профиль', `
    <form id="profile-form">
      <label class="field"><span>Имя / никнейм <em>любой язык</em></span><input id="p-nickname" value="${escapeHtml(me.nickname)}" maxlength="64" required /></label>
      <div class="two-fields">
        <label class="field"><span>Имя</span><input id="p-first" value="${escapeHtml(me.first_name || '')}" maxlength="64" /></label>
        <label class="field"><span>Фамилия</span><input id="p-last" value="${escapeHtml(me.last_name || '')}" maxlength="64" /></label>
      </div>
      <div class="field"><span>День рождения</span>
        <button type="button" class="btn btn-ghost btn-block" id="p-birthday-btn">🎂 ${me.birthday ? escapeHtml(me.birthday) : 'Указать дату'} →</button></div>
      <label class="field"><span>@username <em>от 5 символов</em></span>
        <div class="input-prefix"><span>@</span><input id="p-username" value="${escapeHtml(me.username || '')}" autocapitalize="off" spellcheck="false" /></div></label>
      <label class="field"><span>Регион для погоды</span><select id="p-region">
        ${state.regions.map((r) => `<option value="${escapeHtml(r.region)}" ${r.region === me.region ? 'selected' : ''}>${escapeHtml(r.region)} (${escapeHtml(r.city)})</option>`).join('')}
      </select></label>
      <label class="field"><span>О себе <em>видят все</em></span><textarea id="p-bio" rows="3" maxlength="240">${escapeHtml(me.bio || '')}</textarea></label>
      <div id="profile-error" class="form-error hidden"></div><button class="btn btn-primary btn-block" type="submit">Сохранить</button>
    </form>`, (root, close) => {
    $('#p-birthday-btn', root).onclick = () => { close(); openBirthdayModal(); };
    $('#profile-form', root).onsubmit = async (e) => {
      e.preventDefault(); const err = $('#profile-error', root); err.classList.add('hidden');
      try {
        const { user } = await api('/users/me', { method: 'PATCH', body: {
          nickname: $('#p-nickname', root).value, first_name: $('#p-first', root).value,
          last_name: $('#p-last', root).value,
          username: $('#p-username', root).value.trim().replace(/^@/, '') || null,
          region: $('#p-region', root).value, bio: $('#p-bio', root).value,
        } });
        syncMe(user); close(); toast('Профиль сохранён', 'success');
      } catch (e2) { err.textContent = e2.message; err.classList.remove('hidden'); }
    };
  });
}
function openChangePasswordModal() {
  openModal('🔐 Смена пароля', `<form id="cp-form">
    <label class="field"><span>Текущий пароль</span><input id="cp-current" type="password" required /></label>
    <label class="field"><span>Новый пароль</span><input id="cp-new" type="password" required /></label>
    <label class="field"><span>Повторите</span><input id="cp-repeat" type="password" required /></label>
    <div id="cp-error" class="form-error hidden"></div><button class="btn btn-primary btn-block" type="submit">Изменить</button></form>`, (root, close) => {
    $('#cp-form', root).onsubmit = async (e) => {
      e.preventDefault(); const err = $('#cp-error', root); err.classList.add('hidden');
      if ($('#cp-new', root).value !== $('#cp-repeat', root).value) { err.textContent = 'Пароли не совпадают'; err.classList.remove('hidden'); return; }
      try { await api('/users/me/password', { method: 'POST', body: { current_password: $('#cp-current', root).value, new_password: $('#cp-new', root).value } }); close(); toast('Пароль изменён', 'success'); }
      catch (e2) { err.textContent = e2.message; err.classList.remove('hidden'); }
    };
  });
}
function openChangePhoneModal() {
  openModal('📱 Смена номера', `<form id="cph-form">
    <label class="field"><span>Пароль</span><input id="cph-pass" type="password" required /></label>
    <label class="field"><span>Новый номер</span><div class="input-prefix"><span>🇷🇺 +7</span><input id="cph-phone" type="tel" required /></div></label>
    <div id="cph-error" class="form-error hidden"></div><button class="btn btn-primary btn-block" type="submit">Сменить</button></form>`, (root, close) => {
    $('#cph-phone', root).addEventListener('input', (e) => maskPhoneInput(e.target));
    $('#cph-form', root).onsubmit = async (e) => {
      e.preventDefault(); const err = $('#cph-error', root); err.classList.add('hidden');
      try {
        const res = await api('/users/me/phone', { method: 'POST', body: { password: $('#cph-pass', root).value, new_phone: '+7' + $('#cph-phone', root).value.replace(/\D/g, '') } });
        syncMe(res.user); close(); toast(res.message, 'success');
      } catch (e2) { err.textContent = e2.message; err.classList.remove('hidden'); }
    };
  });
}
function openBindEmailModal() {
  let email = state.me.email || '';
  openModal('✉️ Привязка почты', `<form id="be-form">
    <label class="field"><span>Электронная почта</span><input id="be-email" type="email" value="${escapeHtml(email)}" required /></label>
    <button class="btn btn-primary btn-block" id="be-request" type="button">Отправить код</button>
    <div id="be-code-wrap" class="hidden"><label class="field"><span>Код</span><input id="be-code" inputmode="numeric" maxlength="6" /></label>
      <button class="btn btn-primary btn-block" type="submit">Подтвердить</button></div>
    <div id="be-error" class="form-error hidden"></div></form>`, (root, close) => {
    const err = $('#be-error', root);
    $('#be-request', root).onclick = async () => {
      err.classList.add('hidden'); email = $('#be-email', root).value.trim();
      try { const res = await api('/users/me/email/request', { method: 'POST', body: { email } }); $('#be-code-wrap', root).classList.remove('hidden'); toast(res.demo_code ? `Демо-код: ${res.demo_code}` : res.message, 'success'); }
      catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    };
    $('#be-form', root).onsubmit = async (e) => {
      e.preventDefault(); err.classList.add('hidden');
      try { const res = await api('/users/me/email/verify', { method: 'POST', body: { email, code: $('#be-code', root).value.trim() } }); syncMe(res.user); close(); toast(res.message, 'success'); }
      catch (e2) { err.textContent = e2.message; err.classList.remove('hidden'); }
    };
  });
}
function openForgotModal() {
  openModal('🔑 Забыли пароль?', `<form id="fg-form">
    <label class="field"><span>Почта</span><input id="fg-email" type="email" required /></label>
    <button class="btn btn-primary btn-block" id="fg-request" type="button">Отправить код</button>
    <div id="fg-reset" class="hidden">
      <label class="field"><span>Код</span><input id="fg-code" inputmode="numeric" maxlength="6" /></label>
      <label class="field"><span>Новый пароль</span><input id="fg-new" type="password" required /></label>
      <button class="btn btn-primary btn-block" type="submit">Сбросить пароль</button></div>
    <div id="fg-error" class="form-error hidden"></div></form>`, (root, close) => {
    const err = $('#fg-error', root);
    $('#fg-request', root).onclick = async () => {
      err.classList.add('hidden');
      try { const res = await api('/auth/forgot/request', { method: 'POST', body: { email: $('#fg-email', root).value.trim() } }); $('#fg-reset', root).classList.remove('hidden'); toast(res.demo_code ? `Демо-код: ${res.demo_code}` : res.message, 'success'); }
      catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
    };
    $('#fg-form', root).onsubmit = async (e) => {
      e.preventDefault(); err.classList.add('hidden');
      try { const res = await api('/auth/forgot/reset', { method: 'POST', body: { email: $('#fg-email', root).value.trim(), code: $('#fg-code', root).value.trim(), new_password: $('#fg-new', root).value } }); close(); toast(res.message, 'success'); }
      catch (e2) { err.textContent = e2.message; err.classList.remove('hidden'); }
    };
  });
}
function openLinkAccountModal() {
  openModal('🔄 Связать аккаунты', `
    <p class="section-text">Создайте новый аккаунт или привяжите существующий — и переключайтесь между ними в один клик в настройках.</p>
    <div class="link-choices">
      <button class="btn btn-primary" id="la-create" type="button">＋ Создать новый аккаунт</button>
      <button class="btn btn-ghost" id="la-existing" type="button">🔑 Войти в существующий</button>
    </div>
    <div id="la-form-wrap"></div>`, (root, close) => {
    const showForm = (mode) => {
      const isNew = mode === 'create';
      $('#la-form-wrap', root).innerHTML = `<form id="la-form" style="margin-top:16px">
        <label class="field"><span>Номер телефона <em>Россия</em></span>
          <div class="input-prefix"><span>🇷🇺 +7</span><input id="la-phone" type="tel" required /></div></label>
        <label class="field"><span>Пароль</span><input id="la-pass" type="password" required autocomplete=${isNew ? 'new-password' : 'current-password'} /></label>
        ${isNew ? `<label class="field"><span>Имя <em>необязательно</em></span><input id="la-nickname" maxlength="64" placeholder="Например, Влад" /></label>` : ''}
        <div id="la-error" class="form-error hidden"></div>
        <button class="btn btn-primary btn-block" type="submit">${isNew ? 'Создать и привязать' : 'Войти и привязать'}</button>
      </form>`;
      $$('#la-create, #la-existing', root).forEach((b) => b.classList.toggle('btn-primary', b.id === (isNew ? 'la-create' : 'la-existing')));
      $$('#la-create, #la-existing', root).forEach((b) => b.classList.toggle('btn-ghost', b.id !== (isNew ? 'la-create' : 'la-existing')));
      $('#la-phone', root).addEventListener('input', (e) => maskPhoneInput(e.target));
      $('#la-form', root).onsubmit = async (e) => {
        e.preventDefault(); const err = $('#la-error', root); err.classList.add('hidden');
        const phone = '+7' + $('#la-phone', root).value.replace(/\D/g, '');
        const password = $('#la-pass', root).value;
        try {
          if (isNew) {
            const body = { phone, password };
            const nick = $('#la-nickname', root).value.trim();
            if (nick) body.nickname = nick;
            await api('/auth/register', { method: 'POST', body });
          }
          await api('/users/me/link', { method: 'POST', body: { phone, password } });
          close(); loadLinkedAccounts(); toast(isNew ? 'Новый аккаунт создан и привязан' : 'Аккаунт привязан', 'success');
        } catch (err2) { err.textContent = err2.message; err.classList.remove('hidden'); }
      };
      $('#la-phone', root).focus();
    };
    $('#la-create', root).onclick = () => showForm('create');
    $('#la-existing', root).onclick = () => showForm('existing');
    showForm('create');
  });
}

/* ==================== Каналы и чаты ==================== */
function openCreateChannelModal() {
  openModal('📢 Создать канал', `<form id="cc-form">
    <label class="field"><span>Название</span><input id="cc-title" maxlength="80" required placeholder="Мой канал" /></label>
    <label class="field"><span>@username <em>уникальный для Profiles и каналов</em></span><div class="input-prefix"><span>@</span><input id="cc-username" autocapitalize="off" spellcheck="false" placeholder="my_channel" /></div>
      <small class="hint">От 5 символов, латиница, цифры и «_». Не более 3 каналов на аккаунт.</small></label>
    <label class="field"><span>Описание</span><textarea id="cc-desc" rows="2" maxlength="240"></textarea></label>
    <div id="cc-error" class="form-error hidden"></div><button class="btn btn-primary btn-block" type="submit">Создать канал</button></form>`, (root, close) => {
    $('#cc-form', root).onsubmit = async (e) => {
      e.preventDefault(); const err = $('#cc-error', root); err.classList.add('hidden');
      try {
        const { chat } = await api('/chats/channel', { method: 'POST', body: {
          title: $('#cc-title', root).value, username: $('#cc-username', root).value.trim().replace(/^@/, '') || null,
          description: $('#cc-desc', root).value } });
        updateChatInList(chat); close(); selectChat(chat.id); toast('Канал создан 📢', 'success');
      } catch (e2) { err.textContent = e2.message; err.classList.remove('hidden'); }
    };
  });
}
async function openChannelByUsername(username) {
  try { const { chat } = await api(`/chats/by-channel/${encodeURIComponent(username)}`); updateChatInList(chat); selectChat(chat.id); }
  catch (err) { toast(err.message, 'error'); }
}
function openNewChatModal() {
  openModal(L("Новый чат"), `<div class="modal-tabs"><button class="tab active" data-tab="direct">Личный чат</button><button class="tab" data-tab="group">Группа</button></div><div id="new-chat-body"></div>`, (root, close) => {
    const render = () => {
      $$('.modal-tabs .tab', root).forEach((t) => t.classList.toggle('active', t.dataset.tab === root.dataset.tab));
      const tab = $('.modal-tabs .tab.active', root).dataset.tab;
      const body = $('#new-chat-body', root);
      if (tab === 'direct') {
        body.innerHTML = `<label class="field"><span>ID, @username или имя</span><div class="input-prefix"><span>⌕</span><input id="find-user" placeholder="Например, 2 или admin" /></div></label><div id="user-results"><div class="empty-hint">Введите запрос</div></div>`;
        $('#find-user', root).oninput = async () => {
          const q = $('#find-user', root).value.trim(), box = $('#user-results', root);
          if (!q) return;
          const { users } = await api(`/users/search?q=${encodeURIComponent(q)}`);
          box.innerHTML = users.map((u) => `<button class="user-pick" data-pick-user="${u.id}">${avatarHtml(u, 'sm')}
            <div class="user-pick-info"><div class="user-pick-name">${displayNameHtml(u)}</div><div class="user-pick-sub">ID ${u.id} · ${u.username ? '@' + escapeHtml(u.username) : ''}</div></div><span>→</span></button>`).join('') || '<div class="empty-hint">Никого не найдено</div>';
          $$('[data-pick-user]', box).forEach((b) => b.onclick = () => { close(); startDirect(Number(b.dataset.pickUser)); });
        };
        $('#find-user', root).focus();
      } else {
        body.innerHTML = `<form id="create-group-form">
          <label class="field"><span>Название группы</span><input id="g-title" maxlength="80" required /></label>
          <label class="field"><span>Описание</span><textarea id="g-desc" rows="2" maxlength="240"></textarea></label>
          <label class="field"><span>Пригласить</span><div class="input-prefix"><span>⌕</span><input id="g-search" placeholder="ID, @username или имя" /></div></label>
          <div id="g-selected" class="chips"></div><div id="g-results" style="max-height:200px;overflow-y:auto"></div>
          <div id="g-error" class="form-error hidden"></div><button class="btn btn-primary btn-block" type="submit" style="margin-top:12px">Создать группу</button></form>`;
        const selected = new Map();
        const updateChips = () => {
          $('#g-selected', root).innerHTML = [...selected.values()].map((u) => `<span class="chip">${escapeHtml(u.nickname)} <button type="button" data-unpick="${u.id}" style="color:inherit">✕</button></span>`).join('');
          $$('[data-unpick]', root).forEach((b) => b.onclick = () => { selected.delete(Number(b.dataset.unpick)); updateChips(); showResults(); });
        };
        const showResults = async () => {
          const q = $('#g-search', root).value.trim(), box = $('#g-results', root);
          if (!q) { box.innerHTML = ''; return; }
          const { users } = await api(`/users/search?q=${encodeURIComponent(q)}`);
          box.innerHTML = users.filter((u) => u.id !== state.me.id).map((u) => `<button type="button" class="user-pick" data-pick="${u.id}">${avatarHtml(u, 'sm')}
            <div class="user-pick-info"><div class="user-pick-name">${displayNameHtml(u)}</div><div class="user-pick-sub">ID ${u.id}</div></div><span>${selected.has(u.id) ? '✓' : '＋'}</span></button>`).join('');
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
            const { chat } = await api('/chats/group', { method: 'POST', body: { title: $('#g-title', root).value, description: $('#g-desc', root).value, member_ids: [...selected.keys()] } });
            updateChatInList(chat); close(); selectChat(chat.id); toast('Группа создана', 'success');
          } catch (err) { $('#g-error', root).textContent = err.message; $('#g-error', root).classList.remove('hidden'); }
        };
      }
    };
    root.dataset.tab = 'direct'; render();
    $$('.modal-tabs .tab', root).forEach((t) => t.onclick = () => { root.dataset.tab = t.dataset.tab; render(); });
  });
}
async function startDirect(userId) {
  try { const { chat } = await api('/chats/direct', { method: 'POST', body: { user_id: userId } }); updateChatInList(chat); selectChat(chat.id); }
  catch (err) { toast(err.message, 'error'); }
}
async function toggleFavorite(chatId) {
  try {
    const { is_favorite } = await api(`/chats/${chatId}/favorite`, { method: 'POST', body: {} });
    const chat = state.chats.find((c) => c.id === chatId); if (chat) chat.is_favorite = is_favorite;
    state.chats.sort((a, b) => (a.is_favorite ? 0 : 1) - (b.is_favorite ? 0 : 1)
      || (a.is_system ? 0 : 1) - (b.is_system ? 0 : 1)
      || (b.last_message?.id || b.id) - (a.last_message?.id || a.id));
    renderChatList(); if (state.activeChatId) renderChatHeader(activeChat());
  } catch (err) { toast(err.message, 'error'); }
}
async function deleteChatForMe(chatId) {
  if (!confirm('Удалить этот чат из вашего списка?')) return;
  try {
    await api(`/chats/${chatId}/for-me`, { method: 'DELETE' });
    state.chats = state.chats.filter((c) => c.id !== chatId);
    toggleInfo(false); selectChat(null); toast('Чат удалён');
  } catch (err) { toast(err.message, 'error'); }
}

/* ==================== Информация о чате / настройки канала ==================== */
function toggleInfo(force) {
  state.infoOpen = force ?? !state.infoOpen;
  $('#info-panel').classList.toggle('hidden', !state.infoOpen);
  if (state.infoOpen && state.activeChatId) { renderInfoPanel(); loadMembers(state.activeChatId, { rerender: false }); }
}
async function loadMembers(chatId, { rerender = true } = {}) {
  try { const { members } = await api(`/chats/${chatId}`); state.members = members; if (rerender && state.infoOpen) renderInfoPanel(); } catch {}
}
function renderInfoPanel() {
  const chat = activeChat(); if (!state.infoOpen || !chat) return;
  const entity = chatAvatarEntity(chat);
  const isChannel = chat.type === 'channel' && !chat.system_key;
  const chLink = chat.username ? `${location.host}/@${chat.username}` : '';

  if (isChannel) {
    $('#info-panel').innerHTML = `
      <div class="panel-header ch-head">
        <button class="icon-btn" id="close-info" title="Закрыть">✕</button>
        <div style="flex:1"></div>
        ${canManage(chat) ? '<button class="icon-btn" id="edit-chat" title="Изменить канал">✎</button>' : ''}
        <button class="icon-btn" id="ch-more" title="Ещё">⋮</button>
      </div>
      <div class="view-scroll ch-info-scroll">
        <div class="ch-hero">
          <div class="ch-avatar">${avatarHtml(entity, 'xl')}</div>
          <h2>${escapeHtml(chat.display_title)}${verifiedBadge(chat)}</h2>
          <div class="ch-sub">${L("публичный канал")}</div>
        </div>
        <div class="ch-quick-actions">
          <button class="tg-action" id="ch-broadcast"><i>📊</i><span>Трансляция</span></button>
          <button class="tg-action" id="ch-mute"><i>🔇</i><span>Звук</span></button>
          <button class="tg-action" id="ch-story"><i>➕</i><span>Новая история</span></button>
          <button class="tg-action" id="ch-gift"><i>🎁</i><span>${L("Подарок")}</span></button>
        </div>
        <div class="tg-info-card ch-desc-card">
          <div class="tg-info-val">${chat.description || chat.display_title}</div>
          ${chLink ? `<div class="tg-handle-row" style="margin-top:12px"><div><div class="tg-info-val" style="color:var(--accent);font-size:14px">${escapeHtml(chLink)}</div><div class="tg-info-label">Ссылка-приглашение</div></div><span class="tg-qr">▦</span></div>` : ''}
        </div>
        <div class="tg-info-card ch-rows" style="padding:0 16px">
          <button class="ch-row" id="ch-subscribers"><span>👥 Подписчики</span><b>${chat.members_count} →</b></button>
          <button class="ch-row" id="ch-admins"><span>🛡 Администраторы</span><b id="ch-admins-count">… →</b></button>
          ${canManage(chat) ? '<button class="ch-row" id="ch-settings"><span>⚙ Настройки канала</span><b>→</b></button>' : ''}
        </div>
        <div id="ch-list-box"></div>
        <div style="text-align:center;margin:18px 0 10px"><span class="ch-media-pill">Общие материалы</span></div>
        <div id="ch-media-grid" class="tg-media-grid"></div>
      </div>`;
    $('#close-info').onclick = () => toggleInfo(false);
    $('#edit-chat')?.addEventListener('click', () => openChatEditModal(chat));
    $('#ch-more').onclick = () => openModal('Канал', `<button class="btn btn-ghost btn-block" id="cm2-add">＋ Добавить подписчика</button>
      ${canManage(chat) ? '<button class="btn btn-danger btn-block" id="cm2-del">🗑 Удалить канал для всех</button>' : ''}
      <button class="btn btn-danger btn-block" id="cm2-delme">Выйти из канала</button>`, (r, close) => {
      $('#cm2-add', r).onclick = () => { close(); openAddMemberModal(chat); };
      $('#cm2-del', r)?.addEventListener('click', () => { close(); confirmDeleteChat(chat); });
      $('#cm2-delme', r).onclick = () => { close(); deleteChatForMe(chat.id); };
    });
    $('#ch-broadcast').onclick = () => loadChannelTools(chat, 'stats');
    $('#ch-mute').onclick = () => toast('Уведомления канала переключены');
    $('#ch-story').onclick = () => { toast('Загрузите фото/текст поста в чат канала'); };
    $('#ch-gift').onclick = () => openGiftModal(null, null, chat);
    $('#ch-subscribers').onclick = () => loadChannelTools(chat, 'subscribers');
    $('#ch-admins').onclick = () => loadChannelTools(chat, 'admins');
    $('#ch-settings')?.addEventListener('click', () => openChannelSettingsModal(chat));
    api(`/chats/${chat.id}/stats`).then((s) => { const el = $('#ch-admins-count'); if (el) el.textContent = `${s.admins} →`; }).catch(() => {});
    api(`/chats/${chat.id}/messages?limit=100`).then(({ messages }) => {
      const grid = $('#ch-media-grid'); if (!grid) return;
      const media = messages.filter((m) => !m.deleted_at && m.attachment_url);
      grid.innerHTML = media.length ? media.map((m) => /^image\//i.test(m.attachment_mime || '')
        ? `<img src="${escapeHtml(m.attachment_url)}" data-lightbox="${escapeHtml(m.attachment_url)}" alt="" loading="lazy" />`
        : `<audio controls preload="metadata" src="${escapeHtml(m.attachment_url)}"></audio>`).join('')
        : '<div class="empty-hint" style="grid-column:1/-1">${L("Материалов пока нет")}</div>';
    }).catch(() => {});
    return;
  }

  $('#info-panel').innerHTML = `
    <div class="panel-header"><h3>Информация о чате</h3><button class="icon-btn" id="close-info">✕</button></div>
    <div class="view-scroll">
      <div class="panel-hero">${avatarHtml(entity, 'xl', { badge: chat.type !== 'direct' && !chat.system_key })}
        <h2>${chat.type === 'direct' ? displayNameHtml(chat.direct_user || { nickname: chat.display_title }) : escapeHtml(chat.display_title)}${verifiedBadge(chat)}</h2>
        <div class="handle">${chat.username ? '@' + escapeHtml(chat.username) : chat.direct_user?.id ? 'ID ' + chat.direct_user.id : 'без @username'}</div>
        ${chat.description ? `<p class="section-text">${escapeHtml(chat.description)}</p>` : ''}
        <div class="panel-actions">
          ${chat.direct_user?.id ? `<button class="btn btn-ghost btn-sm" id="info-open-profile">👤 Профиль</button>` : ''}
          ${canManage(chat) && chat.type !== 'direct' && !chat.system_key ? '<button class="btn btn-ghost btn-sm" id="edit-chat">✎ Изменить</button>' : ''}
          ${canManage(chat) && chat.type !== 'direct' && !chat.system_key ? '<button class="btn btn-ghost btn-sm" id="add-member">＋ Добавить</button>' : ''}
          ${!chat.system_key ? '<button class="btn btn-danger btn-sm" id="delete-chat-me">Удалить для себя</button>' : ''}
          ${chat.role === 'owner' && !chat.system_key ? '<button class="btn btn-danger btn-sm" id="delete-chat-all">Удалить для всех</button>' : ''}
        </div>
      </div>
      ${chat.type !== 'direct' && !chat.system_key ? `<div class="section"><div class="section-title">Участники · ${chat.members_count}</div>
        ${state.members.map((m) => `<div class="member-row">${avatarHtml(m, 'sm')}
          <div class="member-row-info"><div class="member-row-name">${displayNameHtml(m)}${m.role === 'owner' ? '<span class="role-tag">владелец</span>' : m.role === 'admin' ? '<span class="role-tag">админ</span>' : ''}</div>
            <div class="member-row-sub">ID ${m.id}</div></div>
          ${canManage(chat) && m.role !== 'owner' && m.user_id !== state.me.id ? `<button class="icon-btn" data-remove-member="${m.user_id}" title="Удалить">✕</button>` : ''}
        </div>`).join('')}</div>` : ''}
    </div>`;
  $('#close-info').onclick = () => toggleInfo(false);
  $('#info-open-profile')?.addEventListener('click', () => { toggleInfo(false); openUserProfile(chat.direct_user.id); });
  $('#edit-chat')?.addEventListener('click', () => openChatEditModal(chat));
  $('#add-member')?.addEventListener('click', () => openAddMemberModal(chat));
  $('#delete-chat-me')?.addEventListener('click', () => deleteChatForMe(chat.id));
  $('#delete-chat-all')?.addEventListener('click', () => confirmDeleteChat(chat));
  $$('[data-remove-member]').forEach((b) => b.onclick = () => removeMember(chat, Number(b.dataset.removeMember)));
}
async function loadChannelTools(chat, section = 'subscribers') {
  const box = $('#ch-list-box'); if (!box) return;
  try {
    await loadMembers(chat.id, { rerender: false });
    if (section === 'stats') {
      const s = await api(`/chats/${chat.id}/stats`);
      box.innerHTML = `<div class="tg-info-card" style="margin-top:12px"><div class="admin-stats">
        <span>Подписчиков: <b>${s.subscribers}</b></span><span>Админов: <b>${s.admins}</b></span>
        <span>Постов: <b>${s.posts}</b></span><span>Реакций: <b>${s.reactions}</b></span>
        <span>Платных реакций: <b>${s.paid_reactions} 💎</b></span><span>В бан-листе: <b>${s.bans}</b></span></div></div>`;
    } else if (section === 'admins') {
      const admins = state.members.filter((m) => m.role === 'owner' || m.role === 'admin');
      box.innerHTML = `<div class="tg-info-card" style="margin-top:12px">${admins.map((m) => `<div class="member-row">${avatarHtml(m, 'sm')}
        <div class="member-row-info"><div class="member-row-name">${displayNameHtml(m)}</div><div class="member-row-sub">${m.role === 'owner' ? 'владелец' : 'администратор'} · ID ${m.id}</div></div>
        ${chat.role === 'owner' && m.role === 'admin' ? `<button class="btn btn-ghost btn-sm" data-demote="${m.user_id}">Снять</button>` : ''}</div>`).join('')}
        ${canManage(chat) ? '<button class="btn btn-ghost btn-block" id="ch-add-admin" style="margin-top:8px">＋ Назначить администратора</button>' : ''}</div>`;
      $$('[data-demote]', box).forEach((b) => b.onclick = async () => {
        await api(`/chats/${chat.id}/members/${b.dataset.demote}`, { method: 'PATCH', body: { role: 'subscriber' } });
        loadChannelTools(chat, 'admins'); toast('Администратор снят');
      });
      $('#ch-add-admin', box)?.addEventListener('click', () => openAddMemberModal(chat, 'admin'));
    } else {
      box.innerHTML = `<div class="tg-info-card" style="margin-top:12px">${state.members.map((m) => `<div class="member-row">${avatarHtml(m, 'sm')}
        <div class="member-row-info"><div class="member-row-name">${displayNameHtml(m)}</div><div class="member-row-sub">ID ${m.id}${m.role === 'admin' ? ' · админ' : m.role === 'owner' ? ' · владелец' : ''}</div></div>
        ${chat.role === 'owner' && m.role !== 'owner' ? `<button class="btn btn-ghost btn-sm" data-promote="${m.user_id}">Админ</button>` : ''}</div>`).join('')}</div>`;
      $$('[data-promote]', box).forEach((b) => b.onclick = async () => {
        await api(`/chats/${chat.id}/members/${b.dataset.promote}`, { method: 'PATCH', body: { role: 'admin' } });
        loadChannelTools(chat, 'subscribers'); toast('Назначен администратором', 'success');
      });
    }
  } catch (err) { box.innerHTML = `<div class="hint">${escapeHtml(err.message)}</div>`; }
}

function openChannelSettingsModal(chat) {
  openModal('Настройки канала ⚙', `
    <div class="modal-tabs"><button class="tab active" data-ctab="stats">Статистика</button><button class="tab" data-ctab="bans">Чёрный список</button><button class="tab" data-ctab="actions">Действия</button></div>
    <div id="ch-set-body"><div class="hint">Загрузка…</div></div>
    <button class="btn btn-danger btn-block" id="ch-set-del" style="margin-top:14px">🗑 Удалить канал для всех</button>`, (root, close) => {
    let tab = 'stats';
    const load = async () => {
      $$('[data-ctab]', root).forEach((t) => t.classList.toggle('active', t.dataset.ctab === tab));
      const body = $('#ch-set-body', root);
      try {
        if (tab === 'stats') {
          const s = await api(`/chats/${chat.id}/stats`);
          body.innerHTML = `<div class="admin-stats"><span>Подписчиков: <b>${s.subscribers}</b></span><span>Админов: <b>${s.admins}</b></span>
            <span>Постов: <b>${s.posts}</b></span><span>Реакций: <b>${s.reactions}</b></span>
            <span>Платных реакций: <b>${s.paid_reactions} 💎</b></span><span>Бан-лист: <b>${s.bans}</b></span></div>`;
        } else if (tab === 'bans') {
          const { bans } = await api(`/chats/${chat.id}/bans`);
          body.innerHTML = bans.length ? bans.map((b) => `<div class="member-row"><div class="member-row-info"><div class="member-row-name">${escapeHtml(b.nickname)}</div>
            <div class="member-row-sub">ID ${b.user_id} · ${escapeHtml(b.reason || 'без причины')}</div></div>
            <button class="btn btn-ghost btn-sm" data-unban="${b.user_id}">Разбанить</button></div>`).join('')
            : '<div class="empty-hint">Чёрный список пуст. Забанить подписчика можно в списке участников канала.</div>';
          $$('[data-unban]', body).forEach((btn) => btn.onclick = async () => { await api(`/chats/${chat.id}/bans/${btn.dataset.unban}`, { method: 'DELETE' }); load(); });
        } else {
          const { actions } = await api(`/chats/${chat.id}/actions`);
          body.innerHTML = actions.length ? actions.map((a) => `<div class="log-row"><span class="log-time">${formatListTime(a.created_at)}</span>
            <span class="log-actor">${escapeHtml(a.actor_nickname)}</span><span class="log-action">${escapeHtml(a.action)}</span>
            ${a.details ? `<div class="log-details">${escapeHtml(JSON.stringify(a.details))}</div>` : ''}</div>`).join('')
            : '<div class="empty-hint">Действий пока нет</div>';
        }
      } catch (err) { body.innerHTML = `<div class="hint">${escapeHtml(err.message)}</div>`; }
    };
    $$('[data-ctab]', root).forEach((t) => t.onclick = () => { tab = t.dataset.ctab; load(); });
    $('#ch-set-del', root).onclick = () => { close(); confirmDeleteChat(chat); };
    load();
  });
}
function openChatEditModal(chat) {
  openModal('Изменить ' + (chat.type === 'channel' ? 'канал' : 'группу'), `
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:18px">
      <div id="chat-avatar-preview">${avatarHtml(chat, 'lg', { badge: true })}</div>
      <label class="btn btn-ghost btn-sm" style="cursor:pointer">📷 Аватарка<input id="chat-avatar-input" type="file" accept="image/*" class="hidden" /></label>
      ${chat.avatar_url ? '<button class="btn btn-danger btn-sm" id="chat-avatar-remove">Удалить</button>' : ''}
    </div>
    <form id="chat-edit-form">
      <label class="field"><span>Название</span><input id="e-title" value="${escapeHtml(chat.title || '')}" maxlength="80" required /></label>
      ${chat.role === 'owner' ? `<label class="field"><span>@username</span><div class="input-prefix"><span>@</span><input id="e-username" value="${escapeHtml(chat.username || '')}" /></div></label>` : ''}
      <label class="field"><span>Описание</span><textarea id="e-desc" rows="2" maxlength="240">${escapeHtml(chat.description || '')}</textarea></label>
      <div id="e-error" class="form-error hidden"></div><button class="btn btn-primary btn-block" type="submit">Сохранить</button></form>`, (root, close) => {
    $('#chat-avatar-input', root).onchange = async (ev) => {
      const file = ev.target.files?.[0]; if (!file) return;
      const fd = new FormData(); fd.append('avatar', file);
      try { const { chat: updated } = await api(`/chats/${chat.id}/avatar`, { method: 'POST', formData: fd }); updateChatInList(updated); renderChatHeader(updated); $('#chat-avatar-preview', root).innerHTML = avatarHtml(updated, 'lg', { badge: true }); toast('Аватарка обновлена', 'success'); }
      catch (err) { toast(err.message, 'error'); }
    };
    $('#chat-avatar-remove', root)?.addEventListener('click', async () => { const { chat: updated } = await api(`/chats/${chat.id}/avatar`, { method: 'DELETE' }); updateChatInList(updated); close(); openChatEditModal(updated); });
    $('#chat-edit-form', root).onsubmit = async (ev) => {
      ev.preventDefault(); const body = { title: $('#e-title', root).value, description: $('#e-desc', root).value };
      if ($('#e-username', root)) body.username = $('#e-username', root).value.trim().replace(/^@/, '') || null;
      try { const { chat: updated } = await api(`/chats/${chat.id}`, { method: 'PATCH', body }); updateChatInList(updated); renderChatHeader(updated); close(); renderInfoPanel(); toast('Сохранено', 'success'); }
      catch (err) { $('#e-error', root).textContent = err.message; $('#e-error', root).classList.remove('hidden'); }
    };
  });
}
function openAddMemberModal(chat, role = null) {
  openModal(role === 'admin' ? 'Назначить администратора' : (chat.type === 'channel' ? 'Добавить подписчика' : 'Добавить участника'), `
    <label class="field"><span>ID, @username или имя</span><div class="input-prefix"><span>⌕</span><input id="add-search" /></div></label>
    <div id="add-results"><div class="empty-hint">Введите запрос</div></div>`, (root, close) => {
    $('#add-search', root).oninput = async () => {
      const q = $('#add-search', root).value.trim(); if (!q) return;
      const { users } = await api(`/users/search?q=${encodeURIComponent(q)}`);
      $('#add-results', root).innerHTML = users.map((u) => `<button class="user-pick" data-add="${u.id}">${avatarHtml(u, 'sm')}
        <div class="user-pick-info"><div class="user-pick-name">${displayNameHtml(u)}</div><div class="user-pick-sub">ID ${u.id}</div></div><span>＋</span></button>`).join('') || '<div class="empty-hint">Никого не найдено</div>';
      $$('[data-add]', root).forEach((b) => b.onclick = async () => {
        try { await api(`/chats/${chat.id}/members`, { method: 'POST', body: { user_id: Number(b.dataset.add), role: role || undefined } }); loadMembers(chat.id); await refreshChats(); close(); toast('Добавлен', 'success'); }
        catch (err) { toast(err.message, 'error'); }
      });
    };
    $('#add-search', root).focus();
  });
}
function confirmDeleteChat(chat) {
  openModal('Удалить чат для всех?', `<p style="color:var(--text-2)">«${escapeHtml(chat.display_title)}» будет удалён у всех участников.</p>
    <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-ghost" id="cancel-del">Отмена</button><button class="btn btn-danger" id="confirm-del">Удалить</button></div>`, (root, close) => {
    $('#cancel-del', root).onclick = close;
    $('#confirm-del', root).onclick = async () => {
      try { await api(`/chats/${chat.id}`, { method: 'DELETE' }); state.chats = state.chats.filter((c) => c.id !== chat.id); close(); toggleInfo(false); selectChat(null); toast('Чат удалён'); }
      catch (err) { toast(err.message, 'error'); }
    };
  });
}
async function removeMember(chat, userId) {
  try { await api(`/chats/${chat.id}/members/${userId}`, { method: 'DELETE' }); loadMembers(chat.id); await refreshChats(); toast('Участник удалён'); }
  catch (err) { toast(err.message, 'error'); }
}

/* ==================== Сообщения: действия, реакции, закрепление ==================== */
function renderPendingAttachment() {
  const box = $('#pending-attachment');
  $('#message-input').placeholder = state.replyTo ? `Ответ на: ${(state.replyTo.text || 'вложение').slice(0, 50)}` : (state.settings.language === 'en' ? 'Message' : 'Сообщение');
  const parts = [];
  if (state.replyTo) parts.push(`<div class="attachment-chip" style="border-left:3px solid var(--accent)"><span style="color:var(--accent);font-weight:700">↩</span>
    <span><b>${escapeHtml(state.replyTo.sender?.nickname || 'Пользователь')}:</b> ${escapeHtml((state.replyTo.text || 'вложение').slice(0, 70))}</span>
    <button type="button" id="remove-reply">✕</button></div>`);
  if (!parts.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }
  box.innerHTML = parts.join(' ');
  $('#remove-reply', box)?.addEventListener('click', () => { state.replyTo = null; renderPendingAttachment(); });
  box.classList.remove('hidden');
}
function sendTyping(active) {
  if (!state.activeChatId || !state.ws || state.ws.readyState !== WebSocket.OPEN) return;
  state.ws.send(JSON.stringify({ type: 'typing', chat_id: state.activeChatId, active }));
}
let typingTimer = null;
function onComposerInput() {
  const ta = $('#message-input'); ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px';
  sendTyping(true); clearTimeout(typingTimer); typingTimer = setTimeout(() => sendTyping(false), 1800);
}
async function sendMessage() {
  const chat = activeChat(); if (!chat || !canPost(chat)) return;
  const ta = $('#message-input'), text = ta.value;
  if (!text.trim()) return;
  clearTimeout(typingTimer); sendTyping(false);
  try {
    const { message } = await api(`/chats/${chat.id}/messages`, { method: 'POST', body: { text, reply_to_id: state.replyTo?.id || null } });
    ta.value = ''; ta.style.height = 'auto'; state.replyTo = null; renderPendingAttachment(); appendMessage(message); ta.focus();
  } catch (err) { toast(err.message, 'error'); }
}
async function unpinChat(chatId) {
  try {
    await api(`/chats/${chatId}/pin`, { method: 'DELETE' });
    const chat = activeChat(); if (chat) { chat.pinned_message = null; chat.pinned_message_id = null; renderPinnedBar(chat); renderMessages(false); }
    toast('Откреплено');
  } catch (err) { toast(err.message, 'error'); }
}
function openReactionPicker(msg) {
  const chat = activeChat();
  const free = state.catalog.free_reactions || [];
  const paid = chat?.type === 'channel' ? (state.catalog.channel_paid_reactions || []) : [];
  openModal('Реакция', `<div class="reaction-picker">${free.map((e) => `<button type="button" data-pick-react="${escapeHtml(e)}">${e}</button>`).join('')}</div>
    ${paid.length ? `<h4 class="panel-card-title" style="margin-top:14px">💎 Платные реакции в канале</h4><div class="reaction-picker">${paid.map((r) => `<button type="button" data-pick-react="${escapeHtml(r.emoji)}">${r.emoji}<small>${r.cost}💎</small></button>`).join('')}</div>` : ''}
    <div id="react-error" class="form-error hidden"></div>`, (root, close) => {
    $$('[data-pick-react]', root).forEach((b) => b.onclick = async () => {
      try { const { balance } = await api(`/messages/${msg.id}/react`, { method: 'POST', body: { emoji: b.dataset.pickReact } }); state.balance = { ...state.balance, ...balance }; close(); renderMeCard(); }
      catch (err) { $('#react-error', root).textContent = err.message; $('#react-error', root).classList.remove('hidden'); }
    });
  });
}
function openForwardModal(msg) {
  openModal('↪ Переслать сообщение', `<label class="field"><span>Выберите чат</span><input id="fwd-search" placeholder="Поиск по чатам" /></label><div id="fwd-list" class="fwd-list"></div>`, (root, close) => {
    const render = () => {
      const q = ($('#fwd-search', root).value || '').trim().toLowerCase();
      const list = state.chats.filter((c) => !c.system_key && (!q || (c.display_title || '').toLowerCase().includes(q)));
      $('#fwd-list', root).innerHTML = list.map((c) => `<button class="user-pick" data-fwd-chat="${c.id}">${avatarHtml(chatAvatarEntity(c), 'sm')}
        <div class="user-pick-info"><div class="user-pick-name">${escapeHtml(c.display_title)}</div><div class="user-pick-sub">${c.type === 'direct' ? 'Личный чат' : c.type === 'channel' ? 'Канал' : 'Группа'}</div></div></button>`).join('') || '<div class="empty-hint">Чаты не найдены</div>';
      $$('[data-fwd-chat]', $('#fwd-list', root)).forEach((b) => b.onclick = async () => {
        try { const { message } = await api(`/chats/${b.dataset.fwdChat}/messages`, { method: 'POST', body: { forward_from_id: msg.id } }); close(); appendMessage(message); toast('Сообщение переслано', 'success'); }
        catch (err) { toast(err.message, 'error'); }
      });
    };
    $('#fwd-search', root).oninput = render; render();
  });
}
function handleMessageAction(act, id) {
  const msg = state.messages.find((m) => m.id === id); if (!msg) return;
  if (act === 'reply') { state.replyTo = msg; renderPendingAttachment(); $('#message-input').focus(); }
  else if (act === 'react') openReactionPicker(msg);
  else if (act === 'copy') {
    const text = msg.text || msg.attachment_url || '';
    if (!text) { toast('Нечего копировать'); return; }
    navigator.clipboard?.writeText(text).then(() => toast(L("Скопировано"), 'success')).catch(() => toast('Не удалось скопировать', 'error'));
  }
  else if (act === 'forward') openForwardModal(msg);
  else if (act === 'pin') {
    const chat = activeChat();
    if (chat?.pinned_message_id === id) unpinChat(chat.id);
    else api(`/messages/${id}/pin`, { method: 'POST', body: {} }).then(({ pinned_message }) => {
      chat.pinned_message = pinned_message; chat.pinned_message_id = pinned_message.id;
      renderPinnedBar(chat); renderMessages(false); toast('Закреплено 📌', 'success');
    }).catch((err) => toast(err.message, 'error'));
  }
  else if (act === 'edit') {
    openModal('Изменить сообщение', `<form id="edit-msg-form"><label class="field"><span>Текст</span><textarea id="edit-msg-text" rows="3" required>${escapeHtml(msg.text)}</textarea></label>
      <div id="edit-msg-error" class="form-error hidden"></div><button class="btn btn-primary btn-block" type="submit">Сохранить</button></form>`, (root, close) => {
      $('#edit-msg-form', root).onsubmit = async (e) => {
        e.preventDefault();
        try { const { message } = await api(`/messages/${id}`, { method: 'PATCH', body: { text: $('#edit-msg-text', root).value } }); appendMessage(message); close(); }
        catch (err) { $('#edit-msg-error', root).textContent = err.message; $('#edit-msg-error', root).classList.remove('hidden'); }
      };
    });
  }
  else if (act === 'delete') {
    openModal(L("Удалить сообщение?"), `<p style="color:var(--text-2)">Сообщение будет скрыто для всех участников.</p>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-ghost" id="dm-cancel">Отмена</button><button class="btn btn-danger" id="dm-confirm">Удалить</button></div>`, (root, close) => {
      $('#dm-cancel', root).onclick = close;
      $('#dm-confirm', root).onclick = async () => { try { const { message } = await api(`/messages/${id}`, { method: 'DELETE' }); appendMessage(message); close(); } catch (err) { toast(err.message, 'error'); } };
    });
  }
}

/* ==================== Голосовые сообщения и звонки ==================== */
let recording = false;
async function toggleVoiceRecord() {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast('Запись голосовых не поддерживается браузером', 'error'); return; }
  if (recording) { state.recorder.stop(); recording = false; $('#btn-voice').classList.remove('recording'); return; }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    state.mediaStream = stream;
    const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
    const rec = new MediaRecorder(stream, { mimeType: mime });
    state.recorder = rec;
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      if (!chunks.length) return;
      const file = new File(chunks, `voice.${mime.includes('webm') ? 'webm' : 'm4a'}`, { type: mime });
      const chat = activeChat(); if (!chat) return;
      try {
        const saved = await uploadFile(file);
        const { message } = await api(`/chats/${chat.id}/messages`, { method: 'POST', body: { text: '', attachment_url: saved.url } });
        appendMessage(message);
      } catch (err) { toast(err.message, 'error'); }
    };
    rec.start(); recording = true; $('#btn-voice').classList.add('recording'); toast('Идёт запись… нажмите 🎙 ещё раз для отправки');
  } catch (err) { toast('Нет доступа к микрофону: ' + err.message, 'error'); }
}
function wsSend(payload) { if (state.ws?.readyState === WebSocket.OPEN) state.ws.send(JSON.stringify(payload)); }
function renderCallOverlay() {
  const el = $('#call-overlay');
  const c = state.call;
  if (!c) { el.classList.add('hidden'); el.innerHTML = ''; return; }
  el.classList.remove('hidden');
  el.innerHTML = `<div class="call-card">
    ${avatarHtml(c.user || { nickname: 'Пользователь' }, 'xl')}
    <h3>${escapeHtml(c.user?.nickname || 'Звонок')}</h3>
    <p class="call-status">${c.status === 'incoming' ? 'Входящий голосовой звонок…' : c.status === 'calling' ? 'Вызов…' : 'Соединение…'}</p>
    <div class="call-actions">
      ${c.status === 'incoming' ? '<button class="btn btn-primary" id="call-accept">✓ Принять</button>' : ''}
      <button class="btn btn-danger" id="call-hangup">✕ Завершить</button>
    </div>
    <audio id="call-remote-audio" autoplay playsinline></audio>
  </div>`;
  $('#call-accept')?.addEventListener('click', acceptCall);
  $('#call-hangup').onclick = hangUp;
}
async function startCall() {
  const chat = activeChat(); if (!chat?.direct_user?.id) return;
  const toId = chat.direct_user.id;
  state.call = { user: chat.direct_user, toId, status: 'calling', initiator: true };
  renderCallOverlay();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    state.mediaStream = stream;
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    state.pc = pc;
    stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));
    pc.onicecandidate = (e) => { if (e.candidate) wsSend({ type: 'call:signal', to_user_id: toId, payload: { candidate: e.candidate } }); };
    pc.ontrack = (e) => { const a = $('#call-remote-audio'); if (a) a.srcObject = e.streams[0]; };
    const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
    wsSend({ type: 'call:invite', to_user_id: toId, chat_id: chat.id, payload: { offer } });
  } catch (err) {
    wsSend({ type: 'call:hangup', to_user_id: toId });
    state.call = null; renderCallOverlay(); toast('Не удалось начать звонок: ' + err.message, 'error');
  }
}
async function acceptCall() {
  const c = state.call; if (!c) return;
  c.status = 'active'; renderCallOverlay();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    state.mediaStream = stream;
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    state.pc = pc;
    stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));
    pc.onicecandidate = (e) => { if (e.candidate) wsSend({ type: 'call:signal', to_user_id: c.toId, payload: { candidate: e.candidate } }); };
    pc.ontrack = (e) => { const a = $('#call-remote-audio'); if (a) a.srcObject = e.streams[0]; };
    await pc.setRemoteDescription(new RTCSessionDescription(c.offer));
    const answer = await pc.createAnswer(); await pc.setLocalDescription(answer);
    wsSend({ type: 'call:signal', to_user_id: c.toId, payload: { answer } });
  } catch (err) { toast('Ошибка звонка: ' + err.message, 'error'); hangUp(); }
}
function hangUp() {
  if (state.call?.toId) wsSend({ type: 'call:hangup', to_user_id: state.call.toId });
  state.pc?.close(); state.pc = null;
  state.mediaStream?.getTracks().forEach((t) => t.stop()); state.mediaStream = null;
  state.call = null; renderCallOverlay();
}
async function handleCallEvent(ev) {
  if (ev.type === 'call:invite') {
    if (state.call) { wsSend({ type: 'call:reject', to_user_id: ev.from_user_id }); return; }
    const { user } = await api(`/users/${ev.from_user_id}`).catch(() => ({ user: { id: ev.from_user_id, nickname: 'Пользователь' } }));
    state.call = { user, toId: ev.from_user_id, status: 'incoming', offer: ev.payload?.offer };
    renderCallOverlay();
  } else if (ev.type === 'call:signal' && state.pc) {
    try {
      const p = ev.payload || {};
      if (p.candidate) await state.pc.addIceCandidate(new RTCIceCandidate(p.candidate));
      if (p.answer) { await state.pc.setRemoteDescription(new RTCSessionDescription(p.answer)); if (state.call) { state.call.status = 'active'; renderCallOverlay(); } }
      if (p.offer) { /* повторный offer не ожидается */ }
    } catch {}
  } else if (ev.type === 'call:reject' || ev.type === 'call:hangup' || ev.type === 'call:denied') {
    if (ev.reason) toast(ev.reason, 'error');
    hangUp();
  }
}

/* ==================== Панель владельца (без лишних прав) ==================== */
async function loadAdminPanel() {
  const box = $('#owner-admin'); if (!box) return;
  try {
    const [stats, { users }, { logs }] = await Promise.all([
      api('/admin/stats'), api('/admin/users'), api('/admin/logs?limit=40'),
    ]);
    box.innerHTML = `<div class="admin-stats"><span>Пользователей: <b>${stats.users}</b></span><span>Верифицированных: <b>${stats.verified}</b></span><span>Писем: <b>${stats.mails}</b></span></div>
      <div id="adm-users">${users.map((u) => `<div class="admin-user"><div class="admin-user-top">${avatarHtml(u, 'sm')}
        <div class="user-result-info"><div class="user-result-name">${displayNameHtml(u)}${bannedBadge(u)}</div>
          <div class="user-result-sub">ID ${u.id} · ${escapeHtml(formatPhone(u.phone))}</div></div></div>
        <div class="admin-user-actions">
          ${u.is_verified ? '<span class="verified-badge" title="Верифицирован">✓</span>' : ''}
          <button class="btn btn-ghost btn-sm" data-setuname="${u.id}" data-uname="${escapeHtml(u.username || '')}">@username</button>
          ${!u.is_owner ? `<button class="btn btn-sm ${u.is_banned ? 'btn-primary' : 'btn-danger'}" data-ban="${u.id}" data-banned="${u.is_banned ? 1 : 0}">${u.is_banned ? 'Разбанить' : 'Забанить'}</button>
            <button class="btn btn-danger btn-sm" data-deluser="${u.id}" data-name="${escapeHtml(u.nickname)}">Удалить</button>` : ''}
          <button class="btn btn-ghost btn-sm" data-enter="${u.id}" data-name="${escapeHtml(u.nickname)}">Войти как</button>
        </div></div>`).join('')}</div>
      <button class="btn btn-ghost btn-sm" id="adm-outbox-load" style="margin-top:8px">📬 Локальная почта (коды)</button>
      <div id="adm-outbox"></div>
      <h4 class="panel-card-title" style="margin-top:16px">📜 Последние действия</h4>
      <div id="adm-logs">${logs.map((l) => `<div class="log-row"><span class="log-time">${formatListTime(l.created_at)}</span><span class="log-actor">${escapeHtml(l.actor_nickname)}</span><span class="log-action">${escapeHtml(l.action)}</span></div>`).join('')}</div>`;
    $$('[data-enter]', box).forEach((b) => b.onclick = () => enterAccount(Number(b.dataset.enter), b.dataset.name));
    $$('[data-setuname]', box).forEach((b) => b.onclick = () => {
      openModal('Выдать @username (владелец)', `<p class="section-text">Можно задать абсолютно любой уникальный @username без ограничений по длине и алфавиту.</p>
        <label class="field"><span>@username</span><div class="input-prefix"><span>@</span><input id="au-name" value="${escapeHtml(b.dataset.uname || '')}" autocomplete="off" /></div></label>
        <div id="au-error" class="form-error hidden"></div>
        <button class="btn btn-primary btn-block" id="au-save" type="button">Сохранить</button>`, (r, close) => {
        $('#au-save', r).onclick = async () => {
          try {
            await api(`/admin/users/${b.dataset.setuname}`, { method: 'PATCH', body: { username: $('#au-name', r).value.trim() || null } });
            close(); loadAdminPanel(); toast('@username обновлён', 'success');
          } catch (err) { $('#au-error', r).textContent = err.message; $('#au-error', r).classList.remove('hidden'); }
        };
      });
    });
    $$('[data-ban]', box).forEach((b) => b.onclick = async () => {
      const banned = b.dataset.banned === '1';
      const reason = banned ? '' : prompt('Причина блокировки:') || '';
      try { await api(`/admin/users/${b.dataset.ban}/${banned ? 'unban' : 'ban'}`, { method: 'POST', body: { reason } }); loadAdminPanel(); toast(banned ? 'Разблокирован' : 'Заблокирован', 'success'); }
      catch (err) { toast(err.message, 'error'); }
    });
    $$('[data-deluser]', box).forEach((b) => b.onclick = () => {
      openModal('Удалить профиль?', `<p style="color:var(--text-2)">Аккаунт «${escapeHtml(b.dataset.name)}» (ID ${b.dataset.deluser}) будет удалён навсегда.</p>
        <div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn btn-ghost" id="du-cancel">Отмена</button><button class="btn btn-danger" id="du-ok">Удалить</button></div>`, (r, close) => {
        $('#du-cancel', r).onclick = close;
        $('#du-ok', r).onclick = async () => { try { await api(`/admin/users/${b.dataset.deluser}`, { method: 'DELETE' }); close(); loadAdminPanel(); toast('Профиль удалён'); } catch (err) { toast(err.message, 'error'); } };
      });
    });
    $('#adm-outbox-load').onclick = async () => {
      const { mails } = await api('/admin/outbox?limit=20');
      $('#adm-outbox').innerHTML = mails.length ? mails.map((m) => `<div class="mail-item"><b>${escapeHtml(m.to_email)}</b> · ${escapeHtml(m.subject)}<div class="hint">${escapeHtml(m.text)}</div></div>`).join('') : '<div class="hint">Писем нет</div>';
    };
  } catch (err) { box.innerHTML = `<div class="hint">${escapeHtml(err.message)}</div>`; }
}

/* ==================== WebSocket ==================== */
function setConnection(online, text) { $('#connection-bar').classList.toggle('offline', !online); $('#connection-text').textContent = text; }
function connectWS() {
  if (!state.token) return;
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?token=${encodeURIComponent(state.token)}`;
  const ws = new WebSocket(url); state.ws = ws;
  ws.onopen = () => {
    state.wsRetry = 0; setConnection(true, t('connected'));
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
    case 'ready': state.online = new Set(ev.online_user_ids || []); renderChatList(); if (state.activeChatId) renderChatHeader(activeChat()); break;
    case 'presence': if (ev.online) state.online.add(ev.user_id); else state.online.delete(ev.user_id); renderChatList(); if (state.activeChatId) renderChatHeader(activeChat()); break;
    case 'message:new': appendMessage(ev.message); break;
    case 'message:edit': case 'message:delete': if (state.activeChatId === ev.message.chat_id) appendMessage(ev.message, { onlyExisting: true }); break;
    case 'chat:new': updateChatInList(ev.chat); break;
    case 'chat:update': {
      const prev = state.chats.find((c) => c.id === ev.chat.id);
      if (prev) { ev.chat.last_read_message_id = Math.max(prev.last_read_message_id || 0, ev.chat.last_read_message_id || 0); ev.chat.unread_count = ev.chat.id === state.activeChatId ? 0 : Math.max(prev.unread_count || 0, ev.chat.unread_count || 0); }
      const changed = prev && (prev.title !== ev.chat.title || prev.description !== ev.chat.description || prev.avatar_url !== ev.chat.avatar_url || prev.members_count !== ev.chat.members_count);
      updateChatInList(ev.chat);
      if (state.activeChatId === ev.chat.id) { renderChatHeader(ev.chat); renderComposer(); renderMessages(false); }
      if (state.infoOpen && state.activeChatId === ev.chat.id && changed && !$('#modal-root').innerHTML) renderInfoPanel();
      break;
    }
    case 'chat:deleted': state.chats = state.chats.filter((c) => c.id !== ev.chat_id); renderChatList(); if (state.activeChatId === ev.chat_id) selectChat(null); break;
    case 'read': { const chat = state.chats.find((c) => c.id === ev.chat_id); if (chat && ev.message_id > (chat.last_read_message_id || 0)) { chat.last_read_message_id = ev.message_id; if (state.activeChatId === chat.id) renderMessages(false); } break; }
    case 'typing': setTyping(ev.chat_id, ev.user_id, ev.active); break;
    case 'user:updated': {
      state.cachedUsers.set(ev.user.id, ev.user);
      if (ev.user.id === state.me.id && ev.user.is_banned) { logout('Ваш аккаунт заблокирован администратором'); return; }
      if (ev.user.id === state.me.id) syncMe(ev.user);
      state.chats.forEach((c) => { if (c.direct_user?.id === ev.user.id) c.direct_user = ev.user; });
      renderChatList(); if (state.activeChatId) { renderChatHeader(activeChat()); renderMessages(false); }
      break;
    }
    case 'user:banned': if (ev.user_id === state.me?.id) logout('Ваш аккаунт заблокирован администратором'); break;
    case 'user:deleted': state.cachedUsers.delete(ev.user_id); state.chats = state.chats.filter((c) => c.direct_user?.id !== ev.user_id); renderChatList(); if (ev.user_id === state.me?.id) logout('Ваш профиль удалён'); break;
    case 'news:new': if (!state.slides.some((s) => s.id === ev.slide.id)) state.slides.push(ev.slide); renderNews(); if (state.settings.news_notify) toast('📰 Новая новость: ' + ev.slide.title); break;
    case 'news:delete': state.slides = state.slides.filter((s) => s.id !== ev.slide_id); renderNews(); break;
    case 'news:like': { const s = state.slides.find((x) => x.id === ev.slide_id); if (s) s.likes = ev.likes; renderNews(); break; }
    case 'reaction:update': { const m = state.messages.find((x) => x.id === ev.message_id); if (m) { m.reactions = ev.reactions; renderMessages(false); } break; }
    case 'pin:update': { const chat = state.chats.find((c) => c.id === ev.chat_id); if (chat) { chat.pinned_message = ev.pinned_message; chat.pinned_message_id = ev.pinned_message?.id || null; if (state.activeChatId === chat.id) { renderPinnedBar(chat); renderMessages(false); } } break; }
    case 'story:new': if (!state.stories.some((s) => s.id === ev.story.id)) state.stories.unshift(ev.story); renderStories(); break;
    case 'story:delete': state.stories = state.stories.filter((s) => s.id !== ev.story_id); renderStories(); break;
    case 'story:view': { const s = state.stories.find((x) => x.user_id === state.me.id && x.id === ev.story_id); if (s) s.views = ev.views; break; }
    case 'gift:new': {
      if (!state.myGifts.some((g) => g.id === ev.gift.id)) state.myGifts.unshift(ev.gift);
      if (ev.gift.to_user_id === state.me.id) { const info = giftInfo(ev.gift); toast(`${info.emoji} Вам подарили ${info.title} от ${ev.gift.from?.nickname || 'пользователя'} — смотрите чат и профиль!`, 'success'); }
      break;
    }
    default: if (String(ev.type || '').startsWith('call:')) handleCallEvent(ev);
  }
}

/* ==================== Снегопад и время ==================== */
let snowAnim = null;
function updateClock() { const el = $('#phone-clock'); if (el) el.textContent = '❄️ ' + new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); }
function startSnow() {
  if (snowAnim) { cancelAnimationFrame(snowAnim); snowAnim = null; }
  const canvas = $('#snow-layer');
  if (!state.settings.snow) { canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); return; }
  const ctx = canvas.getContext('2d'); let w, h, flakes;
  const resize = () => {
    w = canvas.width = window.innerWidth; h = canvas.height = window.innerHeight;
    flakes = Array.from({ length: Math.min(80, Math.round(w / 18)) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 2.4, v: 0.4 + Math.random() * 1.1, dx: (Math.random() - .5) * 0.5, a: 0.3 + Math.random() * 0.45 }));
  };
  resize(); window.addEventListener('resize', resize);
  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) { f.y += f.v; f.x += f.dx; if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; } if (f.x > w + 5) f.x = -5; if (f.x < -5) f.x = w + 5;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,255,255,${f.a})`; ctx.fill(); }
    snowAnim = requestAnimationFrame(draw);
  };
  draw();
}

function logout(message = '') {
  api('/auth/logout', { method: 'POST' }).catch(() => {});
  state.token = ''; state.me = null; state.chats = []; state.activeChatId = null; state.slides = [];
  state.impersonatedBy = ''; state.profileTarget = null;
  localStorage.removeItem('telega_token'); localStorage.removeItem('telega_chat');
  localStorage.removeItem('telega_owner_token'); localStorage.removeItem('telega_impersonated_by');
  state.ws?.close(); state.ws = null; closeModal(); toggleInfo(false);
  $('#app').classList.add('hidden'); $('#auth-screen').classList.remove('hidden');
  if (message) toast(message, 'error');
}

/* ==================== Инициализация ==================== */
function init() {
  document.documentElement.dataset.theme = localStorage.getItem('telega_theme') || 'newyear';
  startSnow(); setInterval(updateClock, 20_000); loadRegions(); loadLanHint();
  $('#auth-phone').addEventListener('input', (e) => maskPhoneInput(e.target));
  $$('.auth-tab').forEach((t) => t.onclick = () => setAuthMode(t.dataset.authTab));
  $('#auth-form').onsubmit = submitAuth;
  $('#btn-forgot').onclick = openForgotModal;

  // Навигация по 4 вкладкам
  $$('[data-view-btn]').forEach((b) => b.onclick = () => {
    if (b.dataset.viewBtn === 'profile') state.profileTarget = null;
    setView(b.dataset.viewBtn);
  });
  $('#sidebar-me').onclick = () => { state.profileTarget = null; setView('profile'); };

  // Новости и истории
  $('#btn-news-add').onclick = openNewsModal;
  $('#btn-story-add').onclick = openStoryCreateModal;
  $('#slide-prev').onclick = () => nextSlide(-1);
  $('#slide-next').onclick = () => nextSlide(1);
  $('#phone-frame').addEventListener('mouseenter', () => { state.slidePaused = true; $('#slide-progress').classList.add('paused'); });
  $('#phone-frame').addEventListener('mouseleave', () => { state.slidePaused = false; renderNews(); });
  $('#slide-stage').addEventListener('wheel', (e) => {
    if (state.slides.length > 1 && Math.abs(e.deltaY) > 12) { e.preventDefault(); nextSlide(e.deltaY > 0 ? 1 : -1); }
  }, { passive: false });
  $('#slide-stage').onclick = async (e) => {
    const like = e.target.closest('[data-like-slide]');
    if (like) {
      try { const { liked, likes } = await api(`/news/${like.dataset.likeSlide}/like`, { method: 'POST', body: {} }); const s = state.slides.find((x) => x.id === Number(like.dataset.likeSlide)); if (s) { s.liked = liked; s.likes = likes; renderNews(); } }
      catch (err) { toast(err.message, 'error'); } return;
    }
    const del = e.target.closest('[data-del-slide]');
    if (del && confirm('Удалить слайд новостей?')) {
      try { await api(`/news/${del.dataset.delSlide}`, { method: 'DELETE' }); state.slides = state.slides.filter((s) => s.id !== Number(del.dataset.delSlide)); renderNews(); }
      catch (err) { toast(err.message, 'error'); }
    }
  };

  // Поиск над чатами
  $('#search-chats').oninput = (e) => {
    state.searchChats = e.target.value; state.globalQuery = e.target.value;
    renderChatList(); clearTimeout(globalTimer); globalTimer = setTimeout(doGlobalSearch, 250);
  };
  $('#clear-global-search').onclick = () => { $('#search-chats').value = ''; $('#search-chats').dispatchEvent(new Event('input')); };
  $('#chat-list').onclick = (e) => {
    const star = e.target.closest('[data-star-chat]');
    if (star) { e.stopPropagation(); toggleFavorite(Number(star.dataset.starChat)); return; }
    const item = e.target.closest('[data-chat-id]');
    if (item) selectChat(Number(item.dataset.chatId));
  };
  $('#chat-list').addEventListener('wheel', (e) => { /* нативный скролл с ползунком */ }, { passive: true });
  $$('.filter-chip').forEach((c) => c.onclick = () => {
    state.chatFilter = c.dataset.filter;
    $$('.filter-chip').forEach((x) => x.classList.toggle('active', x === c)); renderChatList();
  });
  $('#btn-new-chat').onclick = openNewChatModal;
  $('#chat-fab').onclick = () => openModal('Создать', `<button class="btn btn-ghost btn-block" id="fab-chat">💬 Новый чат / группа</button>
    <button class="btn btn-ghost btn-block" id="fab-channel">📢 Новый канал</button>`, (r, close) => {
    $('#fab-chat', r).onclick = () => { close(); openNewChatModal(); };
    $('#fab-channel', r).onclick = () => { close(); openCreateChannelModal(); };
  });
  $('#empty-create').onclick = openNewChatModal;
  $('#btn-create-channel').onclick = openCreateChannelModal;
  $('#btn-back').onclick = () => selectChat(null);
  $('#btn-info').onclick = () => toggleInfo();
  document.addEventListener('click', (e) => {
    if (state.infoOpen && !e.target.closest('#info-panel') && !e.target.closest('#btn-info') && !e.target.closest('#modal-root')) toggleInfo(false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.infoOpen && !$('#modal-root').innerHTML) toggleInfo(false); });
  $('#btn-call').onclick = startCall;
  $('#btn-star-chat').onclick = () => { if (state.activeChatId) toggleFavorite(state.activeChatId); };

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
    const person = e.target.closest('[data-open-user], [data-forward-user]');
    if (person) { const id = person.dataset.openUser || person.dataset.forwardUser; if (id) { openUserProfile(Number(id)); return; } }
    const qr = e.target.closest('[data-quick]'); if (qr) { $('#message-input').value = qr.dataset.quick; sendMessage(); return; }
    const chip = e.target.closest('[data-react]');
    if (chip) { api(`/messages/${chip.dataset.id}/react`, { method: 'POST', body: { emoji: chip.dataset.react } }).then(({ balance }) => { state.balance = { ...state.balance, ...balance }; renderMeCard(); }).catch((err) => toast(err.message, 'error')); return; }
    const btn = e.target.closest('[data-act]'); if (btn) handleMessageAction(btn.dataset.act, Number(btn.dataset.id));
  };
  $('#message-input').addEventListener('input', onComposerInput);
  $('#message-input').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } });
  $('#composer').onsubmit = (e) => { e.preventDefault(); sendMessage(); };
  $('#btn-attach').onclick = () => $('#file-input').click();
  $('#file-input').onchange = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = '';
    const chat = activeChat(); if (!files.length || !chat || !canPost(chat)) return;
    for (const file of files) {
      try {
        const saved = await uploadFile(file);
        const { message } = await api(`/chats/${chat.id}/messages`, { method: 'POST', body: { text: $('#message-input').value.trim(), attachment_url: saved.url } });
        $('#message-input').value = ''; appendMessage(message);
      } catch (err) { toast(`${file.name}: ${err.message}`, 'error'); }
    }
  };
  $('#btn-voice').onclick = toggleVoiceRecord;
  $('#btn-composer-gift').onclick = () => { const chat = activeChat(); if (chat?.direct_user) openGiftModal(chat.direct_user); else toast('Выберите личный чат, чтобы подарить подарок'); };
  $('#btn-chat-menu').onclick = () => {
    const chat = activeChat(); if (!chat) return;
    openModal('Действия с чатом', `<button class="btn btn-ghost btn-block" id="cm-info">ⓘ Информация</button>
      <button class="btn btn-ghost btn-block" id="cm-fav">${chat.is_favorite ? '★ Убрать из избранного' : '☆ В избранное'}</button>
      ${chat.direct_user ? '<button class="btn btn-ghost btn-block" id="cm-profile">👤 Профиль собеседника</button>' : ''}
      ${!chat.system_key ? '<button class="btn btn-danger btn-block" id="cm-delete">🗑 Удалить чат для себя</button>' : ''}`, (r, close) => {
      $('#cm-info', r).onclick = () => { close(); toggleInfo(true); };
      $('#cm-fav', r).onclick = () => { close(); toggleFavorite(chat.id); };
      $('#cm-profile', r)?.addEventListener('click', () => { close(); openUserProfile(chat.direct_user.id); });
      $('#cm-delete', r)?.addEventListener('click', () => { close(); deleteChatForMe(chat.id); });
    });
  };
  $('#btn-emoji').onclick = (e) => {
    e.stopPropagation();
    const old = $('.emoji-pop'); if (old) { old.remove(); return; }
    const emojis = ['😀','😂','🥰','😍','😎','🤔','😢','😡','👍','👎','🔥','❤️','✨','🎉','🙏','💪','👏','🚀','💯','☕','🌙','⭐','😅','🤝','🍕','🎵','💡','🫶','🥳','😴','🐱','🌸','❄️','🎄','🎁','🧧'];
    const pop = document.createElement('div'); pop.className = 'emoji-pop';
    pop.innerHTML = emojis.map((x) => `<button type="button">${x}</button>`).join('');
    pop.onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; $('#message-input').value += b.textContent; $('#message-input').focus(); onComposerInput(); };
    $('#composer').append(pop);
    setTimeout(() => document.addEventListener('click', () => pop.remove(), { once: true }), 0);
  };

  if (state.token) {
    $('#auth-screen').classList.add('hidden'); $('#app').classList.remove('hidden');
    bootstrap().catch(() => {
      localStorage.removeItem('telega_token'); state.token = '';
      $('#app').classList.add('hidden'); $('#auth-screen').classList.remove('hidden');
    });
  }
}
init();
