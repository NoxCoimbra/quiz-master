const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');

// O Intérprete: uma equipa sorteada recebe no telemóvel a resposta certa + as
// palavras proibidas, e descreve EM VOZ ALTA na sala (a app não ouve nada — as
// palavras proibidas são policiadas pelos outros jogadores). As restantes
// equipas respondem nos 4 botões. Cada acerto paga ao acertador E ao descritor
// — os dois lados querem uma boa descrição.
class InterpreteRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.describerTeamId = null;
    this.pool = []; // rotação: todos descrevem uma vez antes de repetir
    this.totalQuestions = config.questionCount;
  }

  onStart() {
    // banco DEDICADO (perguntas/interprete/): cartas estilo Taboo com alvo +
    // palavras proibidas escritas à mão — nunca perguntas de cultura geral.
    // Default: UMA pergunta por equipa (todos descrevem uma vez). O anfitrião
    // pode escolher outro número no painel — a rotação continua justa.
    const count = this.config.questionCountChosen || this.ctx.state.activeTeams().length;
    this.questions = this.ctx.draw.draw({ type: 'interprete', count });
    this.totalQuestions = this.questions.length;
    super.onStart();
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextQuestion());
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

  drawDescriber() {
    const active = this.ctx.state.activeTeams().map((t) => t.teamId);
    this.pool = this.pool.filter((id) => active.includes(id));
    if (this.pool.length === 0) this.pool = [...active];
    const i = Math.floor(this.ctx.random() * this.pool.length);
    return this.pool.splice(i, 1)[0];
  }

  // Palavras proibidas: as escritas à mão na carta + (sempre) as palavras do
  // próprio alvo — dizer o nome é batota em qualquer versão do jogo.
  forbiddenWords(q) {
    const answerWords = q.options[q.correct]
      .split(/[^\p{L}\d]+/u)
      .filter((w) => w.length >= 3);
    return [...new Set([...answerWords, ...(q.forbidden || [])])];
  }

  nextQuestion() {
    this.qIndex += 1;
    this.currentQuestion = this.questions[this.qIndex];
    if (!this.currentQuestion) return this.finish();
    this.questionNumber += 1;
    this.describerTeamId = this.drawDescriber();
    const describer = this.ctx.state.getTeam(this.describerTeamId);

    const others = this.ctx.state
      .activeTeams()
      .filter((t) => t.teamId !== this.describerTeamId)
      .map((t) => t.teamId);
    this.openAnswers(others);

    this.questionStartedAt = this.ctx.now();
    this.setPhase(
      Phase.QUESTION,
      {
        question: this.publicQuestion(this.currentQuestion),
        describerTeamId: this.describerTeamId,
        describerName: describer ? describer.name : '?',
      },
      { inMs: this.config.timeLimit * 1000, key: 'round:question', onExpire: () => this.reveal() }
    );

    this.ctx.emitToTeam(this.describerTeamId, S2C.INTERPRETE_SECRET, {
      questionId: this.currentQuestion.id,
      correct: this.currentQuestion.correct,
      correctText: this.currentQuestion.options[this.currentQuestion.correct],
      forbidden: this.forbiddenWords(this.currentQuestion),
    });
  }

  onAnswer(teamId, value) {
    if (teamId === this.describerTeamId) return { accepted: false, reason: 'es_o_descritor' };
    const result = this.acceptAnswer(teamId, Number(value));
    if (result.accepted && this.allAnswered()) {
      this.ctx.timers.set('round:question', 700, () => this.reveal());
    }
    return result;
  }

  reveal() {
    if (this.phase !== Phase.QUESTION) return;
    const q = this.currentQuestion;
    let nCorrect = 0;
    let describerSpeedBonus = 0;
    const perTeam = this.ctx.state.activeTeams().map((team) => {
      if (team.teamId === this.describerTeamId) {
        return { teamId: team.teamId, answered: false, value: null, correct: false, delta: 0, describer: true };
      }
      const answer = this.answers.get(team.teamId);
      const isCorrect = !!answer && Number(answer.value) === q.correct;
      let delta = 0;
      if (isCorrect) {
        nCorrect += 1;
        // quanto mais depressa acertam à descrição, mais valem — e o descritor
        // leva metade do bónus de cada um (descrever bem E depressa paga aos dois)
        const elapsed = Math.max(0, answer.at - (this.questionStartedAt || answer.at));
        const speedRatio = Math.max(0, 1 - elapsed / (this.config.timeLimit * 1000));
        const bonus = Math.round(this.config.speedBonus * speedRatio);
        delta = this.config.answererPoints + bonus;
        describerSpeedBonus += Math.round(bonus / 2);
        this.ctx.scoring.apply({ teamId: team.teamId, delta, reason: 'interprete:certa' });
      }
      return {
        teamId: team.teamId,
        answered: !!answer,
        value: answer ? answer.value : null,
        correct: isCorrect,
        delta,
      };
    });

    const describerDelta = nCorrect * this.config.describerPointsPerCorrect + describerSpeedBonus;
    if (describerDelta > 0) {
      this.ctx.scoring.apply({
        teamId: this.describerTeamId,
        delta: describerDelta,
        reason: 'interprete:descreveu',
      });
      const mine = perTeam.find((p) => p.teamId === this.describerTeamId);
      if (mine) mine.delta = describerDelta;
    }

    this.setPhase(Phase.REVEAL, {
      questionId: q.id,
      correct: q.correct,
      perTeam,
      describerTeamId: this.describerTeamId,
      describerDelta,
      nCorrect,
    });
  }

  getPrivateFor(teamId) {
    const isDescriber = teamId === this.describerTeamId && this.guard(Phase.QUESTION);
    return {
      ...super.getPrivateFor(teamId),
      isDescriber,
      secret:
        isDescriber && this.currentQuestion
          ? {
              correct: this.currentQuestion.correct,
              correctText: this.currentQuestion.options[this.currentQuestion.correct],
              forbidden: this.forbiddenWords(this.currentQuestion),
            }
          : null,
    };
  }
}

module.exports = InterpreteRound;
