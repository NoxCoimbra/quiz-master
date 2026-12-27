import { ROUND_META } from '../config';
import { getLang, t } from '../i18n';

const locale = () => (getLang() === 'en' ? 'en-GB' : 'pt-PT');

export const number = (value) => new Intl.NumberFormat(locale()).format(value);
export const percent = (value) => (value === null ? '–' : `${Math.round(value * 100)}%`);
export const seconds = (ms) =>
  ms === null ? '–' : `${new Intl.NumberFormat(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(ms / 1000)} s`;
export const date = (at) => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(at);
export const count = (n, [onePt, manyPt], [oneEn, manyEn]) => `${number(n)} ${n === 1 ? t(onePt, oneEn) : t(manyPt, manyEn)}`;

export const games = (n) => count(n, ['jogo', 'jogos'], ['game', 'games']);
export const wins = (n) => count(n, ['vitória', 'vitórias'], ['win', 'wins']);

// Rondas que já saíram do jogo continuam no registo: mostram o código em vez do nome.
export const roundName = (names, type) => names?.[type] || type;
export const roundIcon = (type) => ROUND_META[type]?.icon || '🎲';

// Mesma chave de comparação que o servidor usa para nomes repetidos.
export const sameName = (a, b) => {
  const norm = (s) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return norm(a) === norm(b);
};
