const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');

// A Bomba: rastilho escondido (25-45s). Quem tem a bomba responde a perguntas
// rápidas; certa → escolhe a quem passar; errada/timeout → continua com ela.
// Quando explode, o portador perde pontos. O rastilho NUNCA aparece em snapshots.
class BombRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.bombNumber = 0;
    this.holderTeamId = null;
    this.currentQuestion = null;
    this.category = null;
    this.exploded = null;
    this.totalQuestions = config.bombs; // "pergunta" x/y = bomba x/y
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.startBomb());
    if (this.guard(Phase.REVEAL)) {
      if (this.bombNumber < this.config.bombs) return this.startBomb();
      return this.finish();
    }
  }

  onAdminSkip() {
    // saltar a pergunta do portador (ex: telemóvel morto) sem mexer no rastilho
    if (this.guard(Phase.QUESTION)) this.nextHolderQuestion();
  }

  startBomb() {
    this.bombNumber += 1;
    this.questionNumber = this.bombNumber;
    this.exploded = null;
    this.startCategoryPick({
      minSupply: 3,
      onChosen: (category) => {
        this.category = category;
        this.igniteBomb();
      },
    });
  }

  igniteBomb() {
    const teams = this.connectedTeams();
    if (teams.length === 0) return this.finish();
    this.holderTeamId = teams[Math.floor(this.ctx.random() * teams.length)].teamId;

    const fuseMs =
      this.config.fuseMinMs +
      Math.floor(this.ctx.random() * (this.config.fuseMaxMs - this.config.fuseMinMs));
    this.ctx.timers.set('round:bomb:fuse', fuseMs, () => this.explode());

    this.nextHolderQuestion();
  }

  connectedTeams() {
    return this.ctx.state.activeTeams().filter((t) => t.connected);
  }

  drawQuestion() {
    // preferir perguntas rápidas da categoria; esgotada → qualquer rápida
    let [q] = this.ctx.draw.draw({
      type: 'choice',
      category: this.category || undefined,
      tags: ['quick'],
      count: 1,
    });
    if (!q) [q] = this.ctx.draw.draw({ type: 'choice', tags: ['quick'], count: 1 });
    return q || null;
  }

  nextHolderQuestion() {
    if (this.exploded) return;
    this.currentQuestion = this.drawQuestion();
    if (!this.currentQuestion) {
      // sem perguntas: a bomba fica ao colo do portador até explodir
      this.setPhase(Phase.QUESTION, {
        question: null,
        holderTeamId: this.holderTeamId,
        bombNumber: this.bombNumber,
        bombs: this.config.bombs,
      });
      return;
    }
    this.openAnswers([this.holderTeamId]);
    this.setPhase(
      Phase.QUESTION,
      {
        question: this.publicQuestion(this.currentQuestion),
        holderTeamId: this.holderTeamId,
        bombNumber: this.bombNumber,
        bombs: this.config.bombs,
      },
      {
        inMs: this.config.questionTimeLimit * 1000,
        key: 'round:question',
        onExpire: () => this.nextHolderQuestion(), // timeout: continua com a bomba
      }
    );
  }

  onAnswer(teamId, value) {
    if (this.exploded) return { accepted: false, reason: 'fora_de_tempo' };
    const result = this.acceptAnswer(teamId, Number(value));
    if (!result.accepted) return result;

    if (Number(value) === this.currentQuestion.correct) {
      this.openPassPick();
    } else {
      this.nextHolderQuestion(); // errou: fica com ela, próxima pergunta
    }
    return result;
  }

  openPassPick() {
    const candidates = this.connectedTeams()
      .filter((t) => t.teamId !== this.holderTeamId)
      .map((t) => ({ teamId: t.teamId, name: t.name }));

    if (candidates.length === 0) {
      this.nextHolderQuestion();
      return;
    }

    this.setPhase(
      Phase.PASS_PICK,
      { holderTeamId: this.holderTeamId, candidates, bombNumber: this.bombNumber, bombs: this.config.bombs },
      {
        inMs: this.config.passPickTimeoutSec * 1000,
        key: 'round:passPick',
        onExpire: () => {
          const target = candidates[Math.floor(this.ctx.random() * candidates.length)];
          this.passBomb(target.teamId);
        },
      }
    );
  }

  onPick(teamId, pick) {
    if (pick.kind !== 'pass') return super.onPick(teamId, pick);
    if (this.phase !== Phase.PASS_PICK) return { accepted: false, reason: 'fora_de_tempo' };
    if (teamId !== this.holderTeamId) return { accepted: false, reason: 'nao_tens_a_bomba' };
    const target = this.ctx.state.getTeam(pick.value);
    if (!target || target.teamId === teamId) return { accepted: false, reason: 'alvo_invalido' };
    this.passBomb(target.teamId);
    return { accepted: true };
  }

  passBomb(toTeamId) {
    const fromId = this.holderTeamId;
    this.holderTeamId = toTeamId;
    this.ctx.emit(S2C.BOMB_PASSED, { fromId, toId: toTeamId });
    this.nextHolderQuestion();
  }

  explode() {
    const holderId = this.holderTeamId;
    this.exploded = { holderId, penalty: this.config.explosionPenalty };
    this.ctx.timers.clear('round:question');
    this.ctx.timers.clear('round:passPick');

    this.ctx.scoring.apply({
      teamId: holderId,
      delta: -this.config.explosionPenalty,
      reason: 'bomb:explosao',
      clampMin: 0,
    });
    this.ctx.emit(S2C.BOMB_EXPLODED, this.exploded);

    const holder = this.ctx.state.getTeam(holderId);
    this.setPhase(Phase.REVEAL, {
      explosion: { ...this.exploded, holderName: holder ? holder.name : '?' },
      bombNumber: this.bombNumber,
      bombs: this.config.bombs,
      isLastBomb: this.bombNumber >= this.config.bombs,
    });
  }

  onTeamRemoved(teamId) {
    super.onTeamRemoved(teamId);
    if (teamId !== this.holderTeamId) return;
    // portador saiu a meio: a bomba passa para alguém aleatório
    const teams = this.connectedTeams().filter((t) => t.teamId !== teamId);
    if (teams.length === 0 || this.exploded) return;
    const target = teams[Math.floor(this.ctx.random() * teams.length)];
    if (this.phase === Phase.QUESTION || this.phase === Phase.PASS_PICK) {
      this.passBomb(target.teamId);
    }
  }

  getPrivateFor(teamId) {
    return {
      ...super.getPrivateFor(teamId),
      isHolder: this.holderTeamId === teamId && !this.exploded,
      canPass: this.phase === Phase.PASS_PICK && this.holderTeamId === teamId,
    };
  }
}

module.exports = BombRound;
