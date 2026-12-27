const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');

// O Batoteiro: em cada pergunta UMA equipa sorteada recebe a resposta certa
// no telemóvel — às escondidas. Todos respondem; depois vota-se em quem foi
// o batoteiro. Para o batoteiro, acertar vale POUCO (teve a resposta de mão
// beijada); o dinheiro a sério está em escapar à votação — pago por cada
// equipa enganada, tenha ele acertado ou não. Errar DE PROPÓSITO para
// parecer inocente é, portanto, uma jogada legítima — essa tensão é o jogo.
class BatoteiroRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.questions = [];
    this.qIndex = -1;
    this.currentQuestion = null;
    this.batoteiroId = null;
    this.votes = new Map(); // voterTeamId -> votedTeamId
    this.voteDone = null;
    this.totalQuestions = config.questionCount;
  }

  onStart() {
    this.questions = this.ctx.draw.draw({ type: 'choice', count: this.config.questionCount });
    this.totalQuestions = this.questions.length;
    super.onStart();
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.nextQuestion());
    if (this.guard(Phase.VOTE) && this.voteDone) return this.advance();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.reveal();
    else if (this.guard(Phase.VOTE) && !this.voteDone) this.resolveVotes();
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
    this.votes = new Map();
    this.voteDone = null;
    this.batoteiroId = this.drawInTurn();
    this.openAnswers();
    this.setPhase(
      Phase.QUESTION,
      { question: this.publicQuestion(this.currentQuestion) },
      { inMs: this.config.timeLimit * 1000, key: 'round:question', onExpire: () => this.reveal() }
    );
    // o segredo viaja num evento privado — só o socket do batoteiro o recebe
    this.ctx.emitToTeam(this.batoteiroId, S2C.BATOTEIRO_SECRET, {
      questionId: this.currentQuestion.id,
      correct: this.currentQuestion.correct,
    });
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
    const perTeam = this.ctx.state.activeTeams().map((team) => {
      const answer = this.answers.get(team.teamId);
      const isCorrect = !!answer && Number(answer.value) === q.correct;
      let delta = 0;
      if (isCorrect) {
        // o batoteiro teve a resposta de borla — acertar vale-lhe pouco
        delta =
          team.teamId === this.batoteiroId
            ? this.config.batoteiroCorrectPoints
            : this.config.pointsPerCorrect;
        this.ctx.scoring.apply({ teamId: team.teamId, delta, reason: 'batoteiro:certa' });
      }
      return {
        teamId: team.teamId,
        answered: !!answer,
        value: answer ? answer.value : null,
        correct: isCorrect,
        delta,
      };
    });
    // o batoteiro NÃO é revelado aqui — primeiro a votação
    this.setPhase(Phase.REVEAL, { questionId: q.id, correct: q.correct, perTeam, revealAt: this.ctx.wallNow() });
    this.ctx.timers.set('round:toVote', 3500, () => this.openVote());
  }

  openVote() {
    if (this.phase !== Phase.REVEAL) return;
    if (!this.ctx.state.getTeam(this.batoteiroId)) {
      // o batoteiro saiu do jogo a meio — não há caça nesta pergunta
      this.voteDone = { aborted: true, resolvedAt: this.ctx.wallNow() };
      this.setPhase(Phase.VOTE, { done: this.voteDone });
      return;
    }
    // o batoteiro está entre os candidatos (é nele que se vota), mas não vota
    const candidates = this.ctx.state.activeTeams().map((t) => ({ teamId: t.teamId, name: t.name }));
    this.setPhase(
      Phase.VOTE,
      { candidates },
      { inMs: this.config.voteTimeoutSec * 1000, key: 'round:vote', onExpire: () => this.resolveVotes() }
    );
  }

  onPick(teamId, pick) {
    if (pick.kind !== 'vote') return super.onPick(teamId, pick);
    if (this.phase !== Phase.VOTE || this.voteDone) return { accepted: false, reason: 'fora_de_tempo' };
    // o batoteiro sabe quem é — não vota (nem para despistar)
    if (teamId === this.batoteiroId) return { accepted: false, reason: 'es_o_batoteiro' };
    if (this.votes.has(teamId)) return { accepted: false, reason: 'ja_votou' };
    const voted = this.ctx.state.getTeam(pick.value);
    if (!voted || voted.teamId === teamId) return { accepted: false, reason: 'voto_invalido' };
    this.votes.set(teamId, voted.teamId);
    // progresso da votação: reutiliza o evento genérico de contagem
    this.ctx.emit(S2C.ANSWERED, {
      teamId,
      answeredCount: this.votes.size,
      eligibleCount: this.eligibleVoterCount(),
    });
    if (this.missingVoters().length === 0) {
      this.ctx.timers.set('round:vote', 600, () => this.resolveVotes());
    }
    return { accepted: true };
  }

  // como nas respostas: só equipas ligadas contam para o "todos votaram".
  // O batoteiro NÃO vota — se contasse, a votação nunca fechava sozinha e
  // ficava sempre à espera do timeout.
  missingVoters() {
    return this.waitingFor(this.votes, (id) => id !== this.batoteiroId);
  }

  eligibleVoterCount() {
    return this.votes.size + this.missingVoters().length;
  }

  actedTeamIds() {
    return this.phase === Phase.VOTE ? [...this.votes.keys()] : super.actedTeamIds();
  }

  resolveVotes() {
    if (this.phase !== Phase.VOTE || this.voteDone) return;
    this.ctx.timers.clear('round:vote');
    const q = this.currentQuestion;
    const batoteiro = this.ctx.state.getTeam(this.batoteiroId);
    const answer = this.answers.get(this.batoteiroId);
    const batoteiroCorrect = !!answer && Number(answer.value) === q.correct;

    const caughtBy = [];
    let misses = 0;
    for (const team of this.ctx.state.activeTeams()) {
      if (team.teamId === this.batoteiroId) continue;
      const vote = this.votes.get(team.teamId);
      if (vote === this.batoteiroId) {
        caughtBy.push(team.teamId);
        this.ctx.scoring.apply({
          teamId: team.teamId,
          delta: this.config.catchPoints,
          reason: 'batoteiro:apanhado',
        });
      } else if (vote) {
        // só conta como ENGANADA a equipa que votou noutra pessoa.
        // Quem não votou (telemóvel fechado, distraído) não foi enganada —
        // antes inflacionava o bónus de fuga com abstenções.
        misses += 1;
      }
    }
    // Fuga = escapar a TODOS os votos. Se alguém o apanhou, não há fuga
    // nenhuma — antes pagava-se bónus mesmo com o batoteiro desmascarado.
    const bonus = caughtBy.length === 0 ? misses * this.config.escapePointsPerMiss : 0;
    if (bonus > 0) {
      this.ctx.scoring.apply({ teamId: this.batoteiroId, delta: bonus, reason: 'batoteiro:escapou' });
    }

    this.voteDone = {
      batoteiroId: this.batoteiroId,
      batoteiroName: batoteiro ? batoteiro.name : '?',
      batoteiroCorrect,
      caughtBy,
      bonus,
      fooled: misses, // equipas que votaram noutra pessoa (não conta abstenções)
      catchPoints: this.config.catchPoints,
      votes: [...this.votes.entries()].map(([voterId, votedId]) => ({ voterId, votedId })),
      resolvedAt: this.ctx.wallNow(), // a TV encena o desmascaramento a partir daqui (sobrevive a um reload)
    };
    this.setPhase(Phase.VOTE, { ...this.phaseData, done: this.voteDone });
  }

  shiftClock(ms) {
    super.shiftClock(ms);
    if (!this.phaseData.done) return;
    this.voteDone = { ...this.voteDone, resolvedAt: this.voteDone.resolvedAt + ms };
    this.phaseData.done = this.voteDone;
  }

  onTeamRemoved(teamId) {
    super.onTeamRemoved(teamId);
    this.votes.delete(teamId);
    if (this.phase === Phase.VOTE && !this.voteDone && teamId === this.batoteiroId) {
      this.resolveVotes();
    }
  }

  getPrivateFor(teamId) {
    const isBatoteiro = teamId === this.batoteiroId && this.guard(Phase.QUESTION);
    return {
      ...super.getPrivateFor(teamId),
      isBatoteiro,
      // na fase de votação o telemóvel dele precisa de saber que é ele (sem voto)
      amBatoteiro: teamId === this.batoteiroId,
      secretCorrect: isBatoteiro && this.currentQuestion ? this.currentQuestion.correct : null,
      voted: this.votes.has(teamId),
    };
  }
}

module.exports = BatoteiroRound;
