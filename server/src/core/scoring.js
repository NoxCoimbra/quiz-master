const { S2C } = require('./protocol');

// TODAS as mudanças de pontos passam por aqui: aplica, regista no trilho e emite
// score:applied (o Display anima a partir deste evento, não de diffs).

function createScoring(state, io) {
  function apply({ teamId, delta, reason, clampMin = null }) {
    const team = state.teams.get(teamId);
    if (!team || !Number.isFinite(delta)) return null;

    let applied = Math.round(delta);
    if (clampMin !== null && team.score + applied < clampMin) {
      applied = clampMin - team.score;
    }
    team.score += applied;

    const entry = { at: Date.now(), teamId, delta: applied, reason, balance: team.score };
    state.scoreLog.push(entry);
    if (applied !== 0) {
      io.emit(S2C.SCORE, { teamId, delta: applied, reason, balance: team.score });
    }
    return entry;
  }

  function swap(teamIdA, teamIdB, reason) {
    const a = state.teams.get(teamIdA);
    const b = state.teams.get(teamIdB);
    if (!a || !b) return null;
    const diff = b.score - a.score;
    apply({ teamId: teamIdA, delta: diff, reason });
    apply({ teamId: teamIdB, delta: -diff, reason });
    return { teamIdA, teamIdB, reason };
  }

  // Garante um mínimo de pontos (início da Contagem Final)
  function setFloor(teamId, floor, reason) {
    const team = state.teams.get(teamId);
    if (!team || team.score >= floor) return null;
    return apply({ teamId, delta: floor - team.score, reason });
  }

  return { apply, swap, setFloor };
}

module.exports = { createScoring };
