import { t } from '../i18n';

// Campos do modo de jogo e da pausa. Lidos com cautela: um servidor que ainda
// não os mande dá simplesmente null.
const MODES = {
  show: { icon: '▶', label: t('Sempre a andar', 'Non-stop show') },
  hosted: { icon: '🎤', label: t('Com anfitrião', 'Hosted') },
  remote: { icon: '🌍', label: t('Jogo remoto', 'Remote game') },
};
export const playMode = (game) => MODES[game?.playMode] || null;

// Quem carregou na pausa: aceita um teamId ou um objeto { teamId, name }.
export function pausedBy(game, teams) {
  const who = game?.pausedBy ?? game?.pause?.by ?? null;
  if (!who) return null;
  const id = typeof who === 'string' ? who : who.teamId;
  const team = teams.find((entry) => entry.teamId === id);
  if (team) return { team, name: team.name };
  return typeof who === 'object' && who.name ? { team: null, name: who.name } : null;
}
