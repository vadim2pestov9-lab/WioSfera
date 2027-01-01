// Каталог подарков, реакций и уровней аккаунта.
// Алмазы (💎) пока нельзя пополнять или зарабатывать — только владелец имеет неограниченный баланс.

export const GIFTS = [
  { key: 'rose', emoji: '🌹', title: 'Роза', cost: 1 },
  { key: 'snowflake', emoji: '❄️', title: 'Снежинка', cost: 2 },
  { key: 'candy', emoji: '🍬', title: 'Конфета', cost: 3 },
  { key: 'cake', emoji: '🎂', title: 'Торт', cost: 5 },
  { key: 'teddy', emoji: '🧸', title: 'Плюшевый мишка', cost: 10 },
  { key: 'bouquet', emoji: '💐', title: 'Букет', cost: 25 },
  { key: 'coffee', emoji: '☕', title: 'Кофе', cost: 40 },
  { key: 'watch', emoji: '⌚', title: 'Часы', cost: 75 },
  { key: 'phone', emoji: '📱', title: 'Телефон', cost: 150 },
  { key: 'crown', emoji: '👑', title: 'Корона', cost: 300 },
  { key: 'rocket', emoji: '🚀', title: 'Ракета', cost: 600 },
  { key: 'diamond', emoji: '💎', title: 'Большой алмаз', cost: 1000 },
];

export const FREE_REACTIONS = ['👍', '❤️', '😂', '🔥', '🎉', '😮', '😢', '👏', '❄️', '✨'];

// В каналах есть платные реакции за алмазы — они увеличивают «потрачено» автора
export const CHANNEL_PAID_REACTIONS = [
  { emoji: '💎', cost: 1, title: 'Алмаз' },
  { emoji: '❤️‍🔥', cost: 2, title: 'Пламя' },
  { emoji: '🚀', cost: 3, title: 'Ракета' },
  { emoji: '👑', cost: 5, title: 'Корона' },
];

export const LEVEL_THRESHOLDS = [0, 10, 30, 75, 150, 300, 600, 1200, 2500, 5000];

export function levelForSpent(spent) {
  let level = 0;
  for (const t of LEVEL_THRESHOLDS) if (spent >= t) level++;
  return Math.min(Math.max(level, 1), LEVEL_THRESHOLDS.length);
}

export function nextLevelSpent(level) {
  return LEVEL_THRESHOLDS[level] ?? null;
}

export function giftByKey(key) {
  return GIFTS.find((g) => g.key === key) || null;
}
