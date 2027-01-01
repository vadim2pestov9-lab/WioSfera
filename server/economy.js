import { db } from './db.js';
import { levelForSpent } from './catalog.js';
import { ValidationError } from './validation.js';

export function unlimited(user) {
  return !!user?.is_owner;
}

export function balance(user) {
  return unlimited(user) ? Infinity : (user?.diamonds ?? 0);
}

export function canAfford(user, cost) {
  return unlimited(user) || (user.diamonds ?? 0) >= cost;
}

// Списание алмазов. Владелец не тратит баланс (-1 = безлимит),
// но все его подарки и реакции засчитываются в «потрачено» и уровень.
export function chargeDiamonds(user, cost) {
  if (!Number.isSafeInteger(cost) || cost < 0) throw new ValidationError('Некорректная стоимость');
  if (!canAfford(user, cost)) {
    throw new ValidationError('Недостаточно алмазов 💎. Пополнение пока недоступно', 402);
  }
  if (!unlimited(user) && cost > 0) {
    db.prepare('UPDATE users SET diamonds = diamonds - ? WHERE id = ?').run(cost, user.id);
  }
  recordSpent(user.id, cost);
  return db.prepare('SELECT diamonds, spent_diamonds, level FROM users WHERE id = ?').get(user.id);
}

export function refundDiamonds(user, cost) {
  if (unlimited(user) || cost <= 0) return;
  db.prepare('UPDATE users SET diamonds = diamonds + ? WHERE id = ?').run(cost, user.id);
}

export function recordSpent(userId, cost) {
  if (cost <= 0) return;
  const row = db.prepare('SELECT spent_diamonds FROM users WHERE id = ?').get(userId);
  const total = (row?.spent_diamonds || 0) + cost;
  db.prepare('UPDATE users SET spent_diamonds = ?, level = ? WHERE id = ?')
    .run(total, levelForSpent(total), userId);
}
