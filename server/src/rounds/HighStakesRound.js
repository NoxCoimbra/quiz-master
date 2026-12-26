const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');

// Apostas Altas: a categoria é revelada, cada equipa aposta ÀS ESCURAS
// (4 botões de cor = 4 níveis), depois vem a pergunta. Certa +aposta,
// errada/sem resposta −aposta (clamp 0). Sem escolhedor — justo para todos.
class HighStakesRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.stakes = new Map(); // teamId -> valor apostado
    this.totalQuestions = config.questionCount;
  }

  onStart() {
    this.questions = this.ctx.draw.draw({ type: 'choice', count: this.config.questionCount });
    this.totalQuestions = this.questions.length;
    super.onStart();
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextQuestion());
    if (this.guard(Phase.STAKE_PICK)) return this.openQuestion(); // forçar fim das apostas
    if (this.guard(Phase.REVEAL)) return this.advance();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.reveal();
  }

  forceReveal() {
    this.reveal();
  }

  advance() {
    if (this.qIndex + 1 < this.questions.length) return this.nextQuestion();
    return this.finish();
  }

  nextQuestion() {
    this.qIndex += 1;
    this.currentQuestion = this.questions[this.qIndex];
    if (!this.currentQuestion) return this.finish();
    this.questionNumber += 1;
    this.stakes = new Map();
    this.setPhase(
      Phase.STAKE_PICK,
      {
        category: this.currentQuestion.category,
        stakes: this.config.stakes,
        stakedTeamIds: [],
      },
      {
        inMs: this.config.betTimeoutSec * 1000,
        key: 'round:betting',
        onExpire: () => this.openQuestion(),
      }
    );
  }

  onPick(teamId, pick) {
    if (pick.kind !== 'stake') return super.onPick(teamId, pick);
    if (this.phase !== Phase.STAKE_PICK) return { accepted: false, reason: 'fora_de_tempo' };
    if (this.stakes.has(teamId)) return { accepted: false, reason: 'ja_apostou' };
    const index = Number(pick.value);
    if (!Number.isInteger(index) || index < 0 || index >= this.config.stakes.length) {
      return { accepted: false, reason: 'valor_invalido' };
    }
    this.stakes.set(teamId, this.config.stakes[index]);

    // "apostou" público (sem valor!) para a TV acender as fichas
    this.phaseData = { ...this.phaseData, stakedTeamIds: [...this.stakes.keys()] };
    this.ctx.emit(S2C.ANSWERED, {
      teamId,
      answeredCount: this.stakes.size,
      eligibleCount: this.stakes.size + this.waitingFor(this.stakes).length,
    });

    if (this.waitingFor(this.stakes).length === 0) {
      this.ctx.timers.set('round:betting', 800, () => this.openQuestion());
    }
    return { accepted: true };
  }

  actedTeamIds() {
    return this.phase === Phase.STAKE_PICK ? [...this.stakes.keys()] : super.actedTeamIds();
  }

  openQuestion() {
    if (this.phase !== Phase.STAKE_PICK) return;
    // quem não apostou entra com a aposta mínima
    for (const team of this.ctx.state.activeTeams()) {
      if (!this.stakes.has(team.teamId)) this.stakes.set(team.teamId, this.config.stakes[0]);
    }
    this.openAnswers();
    this.setPhase(
      Phase.QUESTION,
      { question: this.publicQuestion(this.currentQuestion) },
      { inMs: this.config.timeLimit * 1000, key: 'round:question', onExpire: () => this.reveal() }
    );
  }

  onAnswer(teamId, value) {
    const result = this.acceptAnswer(teamId, Number(value));
    if (result.accepted && this.allAnswered()) {
      this.ctx.timers.set('round:question', 700, () => this.reveal());
    }
    return result;
  }

  reveal() {
    if (this.phase !== Phase.QUESTION) return;
    const q = this.currentQuestion;
    const perTeam = [];

    for (const team of this.ctx.state.activeTeams()) {
      const stake = this.stakes.get(team.teamId) ?? this.config.stakes[0];
      const answer = this.answers.get(team.teamId);
      const isCorrect = !!answer && Number(answer.value) === q.correct;
      const entry = this.ctx.scoring.apply({
        teamId: team.teamId,
        delta: isCorrect ? stake : -stake,
        reason: isCorrect ? 'highStakes:ganhou' : 'highStakes:perdeu',
        clampMin: 0,
      });
      perTeam.push({
        teamId: team.teamId,
        answered: !!answer,
        value: answer ? answer.value : null,
        correct: isCorrect,
        stake,
        delta: entry ? entry.delta : 0,
      });
    }

    this.setPhase(Phase.REVEAL, { questionId: q.id, correct: q.correct, perTeam });
  }

  getPrivateFor(teamId) {
    return {
      ...super.getPrivateFor(teamId),
      myStake: this.stakes.get(teamId) ?? null,
      staked: this.stakes.has(teamId),
    };
  }
}

module.exports = HighStakesRound;
