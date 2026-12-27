import { count, number, percent, seconds, wins } from './format';
import { t } from '../i18n';

// Rankings do quadro de honra (server/src/profiles/stats.js → hallOfFame).
export const RANKINGS = [
  { id: 'wins', icon: '🏆', title: t('Ganha mais jogos', 'Wins the most games'), format: wins },
  { id: 'fastest', icon: '⚡', title: t('É mais rápido', 'Is the fastest'), format: seconds, hint: t('Tempo médio das respostas certas', 'Average time of correct answers') },
  { id: 'correct', icon: '🧠', title: t('Acerta mais', 'Gets the most right'), format: (n) => count(n, ['certa', 'certas'], ['right', 'right']) },
  { id: 'accuracy', icon: '🎯', title: t('Falha menos', 'Misses the least'), format: percent, hint: t('Respostas certas em cada 100', 'Share of answers that were right') },
  { id: 'roundWins', icon: '🥇', title: t('Ganha mais rondas', 'Wins the most rounds'), format: (n) => count(n, ['ronda', 'rondas'], ['round', 'rounds']) },
  { id: 'bestScore', icon: '📈', title: t('Maior pontuação', 'Highest score'), format: (n) => `${number(n)} pts` },
  { id: 'steals', icon: '🥷', title: t('Rouba mais pontos', 'Steals the most'), format: (n) => count(n, ['roubo', 'roubos'], ['steal', 'steals']) },
];
