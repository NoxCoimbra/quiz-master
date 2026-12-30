const crypto = require('crypto');
const { S2C } = require('../core/protocol');
const { Phase } = require('../core/Round');
const { nightAwards, newUnlocks } = require('./stats');

// Regista o jogo a OUVIR os eventos que o servidor já emite. As rondas não sabem
// que isto existe: uma ronda nova tem estatísticas desde que siga a convenção
//   QUESTION { question: { id, category } } → REVEAL { perTeam: [{ teamId, answered, correct }] }
//
// Registo: { id, startedAt, endedAt, status: 'incomplete'|'finished', winnerTeamId,
//   winnerTeamIds (todos os que ganharam; falta nos jogos antigos),
//   teams: [{ teamId, profileId, name, colorId, score }],
//   rounds: [{ type, startedAt, results: { teamId: { points, place, beat } },
//              tallies: { teamId: { motivo: n } }, answers: [{ teamId, category, correct, ms }] }] }

// Pontos que não medem o desempenho na ronda.
const NOT_PERFORMANCE = ['admin:ajuste', 'contagem:chao'];

class MatchRecorder {
  constructor({ store, state, now }) {
    this.store = store;
    this.state = state;
    this.now = now; // relógio de jogo: a pausa não conta como tempo de resposta
    this.game = null;
    this.round = null;
    this.question = null;
    this.phase = null;
    this.finaleWinners = null; // só enquanto se fecha a Contagem Final
  }

  onEvent(event, payload) {
    switch (event) {
      case S2C.ROUND_STARTED:
        return this._startRound(payload.type);
      case S2C.PHASE:
        return this._onPhase(payload);
      case S2C.ANSWERED:
        // o mesmo evento serve para apostas e votos: só conta com a pergunta aberta
        // (na Mentira Coletiva responde-se a votar)
        if (this.question && [Phase.QUESTION, Phase.VOTE].includes(this.phase)) {
          this.question.answeredMs.set(payload.teamId, Math.max(0, this.now() - this.question.startedAt));
        }
        return undefined;
      case S2C.SCORE:
        return this._onScore(payload);
      case S2C.DRAIN_TICK:
        payload.eliminated.forEach((id) => this.round?.eliminated.push(id));
        return undefined;
      case S2C.ROUND_ENDED:
        this._closeRound();
        return this._save();
      default:
        return undefined;
    }
  }

  onPrivateEvent(teamId, event) {
    // o batoteiro recebe a resposta certa: não conta como saber
    if (event === S2C.BATOTEIRO_SECRET) this.question?.excluded.add(teamId);
  }

  _startRound(type) {
    this._closeRound(); // o admin pode arrancar uma ronda por cima de outra
    if (!this.game || this.game.status === 'finished') {
      this.game = {
        id: crypto.randomUUID(),
        startedAt: Date.now(),
        endedAt: null,
        status: 'incomplete',
        winnerTeamId: null,
        winnerTeamIds: [],
        teams: [],
        rounds: [],
      };
    }
    this._syncTeams();
    this.round = {
      type,
      startedAt: Date.now(),
      points: new Map(this.state.activeTeams().map((t) => [t.teamId, 0])),
      tallies: {},
      answers: [],
      eliminated: [],
    };
  }

  _onPhase({ phase, phaseData = {}, roundType }) {
    this.phase = phase;
    if (!this.round) return;
    if (roundType === 'bomb') this._settleBombAnswer(phase, phaseData);

    if (phase === Phase.QUESTION && phaseData.question) {
      // a mesma pergunta pode ser re-anunciada (O Que É Isto?): não recomeça
      if (this.question?.id === phaseData.question.id) return;
      this.question = {
        id: phaseData.question.id,
        category: phaseData.question.category || null,
        // resposta por aproximação (O Salto): "certa" é top 3, não é saber
        graded: phaseData.kind !== 'numeric',
        startedAt: this.now(),
        answeredMs: new Map(),
        excluded: new Set(),
      };
    } else if (phase === Phase.VOTE && this.question) {
      // o tempo a inventar a mentira não é tempo de resposta
      this.question.startedAt = this.now();
      this.question.answeredMs.clear();
    } else if (phase === Phase.REVEAL && this.question) {
      for (const entry of phaseData.perTeam || []) {
        if (entry.answered) this._answer(entry.teamId, !!entry.correct);
      }
      this.question = null;
    }
  }

  // A Bomba não tem reveal por pergunta: acertar faz a bomba saltar (PASS_PICK),
  // errar traz outra pergunta. Ambos seguem-se imediatamente à resposta.
  _settleBombAnswer(phase, phaseData) {
    if (!this.question) return;
    const [teamId] = this.question.answeredMs.keys();
    if (teamId) this._answer(teamId, phase === Phase.PASS_PICK && !!phaseData.autoPassed);
    this.question = null;
  }

  _answer(teamId, correct) {
    const q = this.question;
    if (!q.graded || q.excluded.has(teamId)) return;
    this.round.answers.push({ teamId, category: q.category, correct, ms: q.answeredMs.get(teamId) ?? null });
  }

  _onScore({ teamId, delta, reason }) {
    if (!this.round || NOT_PERFORMANCE.includes(reason)) return;
    this.round.points.set(teamId, (this.round.points.get(teamId) || 0) + delta);
    if (reason === 'contagem:dreno') return; // 4× por segundo — não é uma façanha
    const mine = (this.round.tallies[teamId] ||= {});
    mine[reason] = (mine[reason] || 0) + 1;
  }

  _closeRound() {
    const { round } = this;
    this.round = null;
    this.question = null;
    if (!round || !this.game) return;
    this._syncTeams();
    // ronda fechada antes de alguém fazer alguma coisa: não aconteceu
    // (a Contagem Final decide o jogo mesmo que ninguém responda)
    const played = this.finaleWinners?.length || round.answers.length > 0 || Object.keys(round.tallies).length > 0;
    if (!played) return;
    this.game.rounds.push({
      type: round.type,
      startedAt: round.startedAt,
      results: this._results(round),
      tallies: round.tallies,
      answers: round.answers,
    });
  }

  // place: 1 = venceu. beat: fração de adversários batidos (empate = meio), que é
  // comparável entre rondas com escalas de pontos e nº de equipas diferentes.
  _results(round) {
    // na Contagem Final todos perdem pontos: o que conta é quem caiu mais tarde
    const rank = (id) => {
      if (round.type !== 'finalCountdown') return round.points.get(id);
      const fell = round.eliminated.indexOf(id);
      return this.finaleWinners?.includes(id) || fell === -1 ? Infinity : fell;
    };
    const ids = [...round.points.keys()];
    return Object.fromEntries(
      ids.map((id) => {
        const others = ids.filter((other) => other !== id);
        const better = others.filter((other) => rank(other) > rank(id)).length;
        const worse = others.filter((other) => rank(other) < rank(id)).length;
        const beat = others.length ? (worse + (others.length - worse - better) / 2) / others.length : null;
        return [id, { points: round.points.get(id), place: better + 1, beat }];
      })
    );
  }

  // As equipas que saem a meio ficam no registo com o último estado conhecido.
  _syncTeams() {
    if (!this.game) return;
    for (const team of this.state.activeTeams()) {
      const known = this.game.teams.find((t) => t.teamId === team.teamId);
      const fields = { profileId: team.profileId || null, name: team.name, colorId: team.colorId, score: team.score };
      if (known) Object.assign(known, fields);
      // quem chega depois do fim já não entra neste jogo
      else if (this.game.status !== 'finished') this.game.teams.push({ teamId: team.teamId, ...fields });
    }
  }

  // Um jogo só com convidados não interessa a ninguém depois da festa.
  _save() {
    if (!this.game || this.game.rounds.length === 0) return;
    if (this.game.teams.some((t) => t.profileId)) this.store.saveGame(this.game);
  }

  // Fim do jogo: devolve o que a TV e os telemóveis festejam.
  finish(winnerTeamIds) {
    if (!this.game || this.game.status === 'finished') return null;
    this.finaleWinners = winnerTeamIds;
    this._closeRound();
    this.finaleWinners = null;
    this.game.status = 'finished';
    this.game.endedAt = Date.now();
    this.game.winnerTeamId = winnerTeamIds[0] ?? null;
    this.game.winnerTeamIds = winnerTeamIds;
    this._save();
    return {
      awards: nightAwards(this.game),
      unlocks: newUnlocks(this.store.list(), this.store.listGames(), this.game),
    };
  }

  // Convidado que decide guardar o perfil: leva consigo o jogo em curso/acabado.
  onProfileLinked() {
    this._syncTeams();
    this._save();
  }

  // Reiniciar: o que se jogou fica, mas sem Contagem Final não há vencedor.
  reset() {
    this._closeRound();
    if (this.game && this.game.status !== 'finished') {
      this.game.endedAt = Date.now();
      this._save();
    }
    this.game = null;
  }
}

module.exports = MatchRecorder;
