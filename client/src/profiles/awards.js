import { count, seconds } from './format';
import { t } from '../i18n';

// Prémios de um jogo (server/src/profiles/stats.js → nightAwards).
export const AWARDS = {
  fastest: { icon: '⚡', title: t('Mais rápido', 'Fastest'), format: seconds },
  correct: { icon: '🧠', title: t('Mais certas', 'Most correct'), format: (n) => count(n, ['certa', 'certas'], ['right', 'right']) },
  roundWins: { icon: '🥇', title: t('Mais rondas ganhas', 'Most rounds won'), format: (n) => count(n, ['ronda', 'rondas'], ['round', 'rounds']) },
};
