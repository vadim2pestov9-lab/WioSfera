// Каталог подарков, реакций и уровней аккаунта.
// Алмазы (💎) пока нельзя пополнять или зарабатывать — только владелец имеет неограниченный баланс.

export const GIFTS = [
  { key: 'rose', emoji: '🌹', title: 'Роза', cost: 1 },
  { key: 'cake', emoji: '🎂', title: 'Торт', cost: 5 },
  { key: 'teddy', emoji: '🧸', title: 'Плюшевый мишка', cost: 10 },
  { key: 'diamond', emoji: '💎', title: 'Алмаз', cost: 1000 },
  { key: 'rocket', emoji: '🚀', title: 'Ракета', cost: 600 },
  { key: 'crown', emoji: '👑', title: 'Корона', cost: 300 },
  { key: 'watch_limited', emoji: '⌚', title: 'Лимитированные часы', cost: 500, limited: true, limit: 500 },
];

export const FREE_REACTIONS = ['👍', '❤️', '😂', '🔥', '🎉', '😮', '😢', '👏', '❄️', '✨'];

// В каналах есть платные реакции за алмазы: алмаз навсегда остаётся на сообщении
// и передаётся владельцу канала, отменить такую реакцию нельзя.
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
