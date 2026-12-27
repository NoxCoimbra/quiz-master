import { Phase } from '../../../net/protocol';
import { TheFloorHud } from './Hud';
import { TheFloorStage } from './Stage';
import { PLINTH, shotFor } from './layout';

// Zonas do ecrã que o HUD deixa livres (têm de bater certo com o Hud.jsx):
// barra em cima nas fases de mapa; painel à direita no duelo e nas contas finais.
const BELOW_BAR = { x0: 0.02, x1: 0.98, y0: 0.27, y1: 0.99 };
const LEFT_OF_PANEL = { x0: 0.01, x1: 0.57, y0: 0.1, y1: 0.98 };
const FALLBACK = { cols: 4, rows: 4, tiles: [] };

function direct(round) {
  const data = round.phaseData || {};
  const grid = data.grid || FALLBACK;
  const all = Array.from({ length: grid.cols * grid.rows }, (_, i) => i);
  const tilesOf = (ids) => all.filter((i) => ids.includes(grid.tiles[i]));

  if (round.phase === Phase.DUEL && data.duel) {
    const both = tilesOf([data.duel.challengerTeamId, data.duel.defenderTeamId]);
    return { shot: shotFor(both.length ? both : all, grid, LEFT_OF_PANEL, { lift: PLINTH, margin: 1.5 }), lighting: 'tense' };
  }
  if (round.phase === Phase.DUEL_PICK && data.state === 'matchup') {
    const both = tilesOf([data.challengerTeamId, data.defenderTeamId]);
    return { shot: shotFor(both.length ? both : all, grid, BELOW_BAR, { lift: PLINTH, margin: 1.3 }), lighting: 'tense' };
  }
  if (round.phase === Phase.REVEAL) {
    return { shot: shotFor(all, grid, data.final ? LEFT_OF_PANEL : BELOW_BAR), lighting: 'celebrate' };
  }
  return { shot: shotFor(all, grid, BELOW_BAR), lighting: 'tense' };
}

export default { Stage: TheFloorStage, Hud: TheFloorHud, direct };
