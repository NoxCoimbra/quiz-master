import { t } from '../i18n.js';

// Único sítio da TV que conhece a forma dos campos do modo de jogo, da pausa e do
// espetáculo (server/src/core/Game.js e ShowRunner.js; test/tvFields.test.js).
const MODES = {
  show: { icon: '▶', label: t('Sempre a andar', 'Non-stop show') },
  hosted: { icon: '🎤', label: t('Com anfitrião', 'Hosted') },
  remote: { icon: '🌍', label: t('Jogo remoto', 'Remote game') },
};
export const playMode = (game) => MODES[game?.playMode] || null;

// Quem carregou na pausa: { teamId, name }, ou null se foi o admin.
export function pausedBy(game, teams) {
  const who = game?.pausedBy;
  if (!who) return null;
  const team = teams.find((entry) => entry.teamId === who.teamId) || null;
  return { team, name: team?.name || who.name };
}

// O avanço automático marcado pelo modo espetáculo (`show` do state:sync e do
// show:update), ou null: modo manual, fase com relógio próprio, ou em pausa.
export function nextAdvance(show) {
  const auto = show?.autoAdvance;
  return auto?.deadline ? { deadline: auto.deadline, durationMs: auto.durationMs } : null;
}
