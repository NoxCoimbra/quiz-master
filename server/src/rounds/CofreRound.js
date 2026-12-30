const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');
const { maxQuestionsFor, difficultyFor, nearestLevels, stepValueFor, splitTable } = require('./cofre/rules');

// O Cofre: todas as equipas estão dentro de um cofre a encher um saco e têm de sair
// antes de errar. São `heists` assaltos; em cada um:
//   QUESTION  quem está dentro responde. Certa: o saco cresce o valor do degrau.
//             Errada ou sem resposta: fora do assalto, e o saco cai na MESA.
//   DECISION  quem sobrou escolhe em segredo SAIR (guarda o saco nos pontos) ou FICAR.
//             A TV sabe QUEM já decidiu, nunca O QUÊ, até se revelarem todas juntas
//             (`done`). Sem resposta a tempo = sair. Quem sai na mesma revelação
//             reparte a mesa em partes iguais; o resto fica na mesa.
// A última pergunta (o limite do assalto, ou a de quem ficou sozinho lá dentro) é
// tudo ou nada: certa = sai logo com saco + mesa; errada = o saco fica na mesa.
// A mesa que sobra do 1.º assalto passa para o 2.º; a do último perde-se.
// Auto-conduzida como O Chão Cai: todas as fases têm prazo próprio.
// Nunca se tiram pontos: só entram nos pontos reais os sacos de quem sai.
const LEAVE = 'leave';
const STAY = 'stay';

class CofreRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.heist = 0;
    this.questionInHeist = 0;
    this.maxQuestions = 0;
    this.inside = new Set(); // quem ainda está dentro do cofre
    this.bags = new Map(); // teamId -> saco deste assalto
    this.out = new Map(); // teamId -> { how: 'left'|'caught', amount } neste assalto
    this.table = 0;
    this.carried = 0; // o que a mesa trazia do assalto anterior
    this.lastStand = false; // ficou uma equipa sozinha: a próxima pergunta é a última
    this.isLast = false; // a pergunta no ar é a última do assalto
    this.decisions = new Map(); // teamId -> 'leave' | 'stay'
    this.currentQuestion = null;
    this.totalQuestions = 0; // o cabeçalho próprio conta assaltos e perguntas (heistInfo)
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.startHeist());
    // auto-conduzida; admin:next só serve de emergência (e de empurrão do espetáculo)
    if (this.guard(Phase.QUESTION)) return this.reveal();
    if (this.guard(Phase.REVEAL)) return this.afterReveal();
    if (this.guard(Phase.DECISION)) return this.phaseData.done ? this.afterDecisions() : this.resolveDecisions();
  }

  onAdminSkip() {
    if (this.guard(Phase.QUESTION)) this.reveal();
    else if (this.guard(Phase.DECISION) && !this.phaseData.done) this.resolveDecisions();
  }

  forceReveal() {
    this.reveal();
  }

  // ── assalto ────────────────────────────────────────────────────────
  startHeist() {
    this.heist += 1;
    this.questionInHeist = 0;
    this.inside = new Set(this.ctx.state.activeTeams().map((t) => t.teamId));
    this.maxQuestions = maxQuestionsFor(this.config, this.inside.size);
    this.bags = new Map([...this.inside].map((id) => [id, 0]));
    this.out = new Map();
    this.carried = this.table; // 1.º assalto: 0
    this.lastStand = false;
    this.nextQuestion();
  }

  heistInfo() {
    return {
      heist: this.heist,
      heists: this.config.heists,
      questionInHeist: this.questionInHeist,
      maxQuestions: this.maxQuestions,
      last: this.isLast,
      stepValue: stepValueFor(this.config, this.questionInHeist),
      inside: [...this.inside],
      bags: Object.fromEntries(this.bags),
      out: Object.fromEntries(this.out),
      table: this.table,
      carried: this.carried,
    };
  }

  // Uma pergunta do nível pedido; sem oferta por usar, do nível mais próximo.
  drawQuestion(level) {
    for (const difficulty of nearestLevels(level)) {
      const [question] = this.ctx.draw.draw({
        type: 'choice',
        count: 1,
        difficulty,
        excludeMediaTypes: this.config.excludeMediaTypes,
      });
      if (question) return question;
    }
    return null;
  }

  nextQuestion() {
    if (this.inside.size === 0) return this.endHeist();
    const index = this.questionInHeist + 1;
    const level = difficultyFor(index, this.maxQuestions);
    this.currentQuestion = this.drawQuestion(level);
    if (!this.currentQuestion) return this.bailOut();
    this.questionInHeist = index;
    this.questionNumber += 1;
    this.isLast = this.lastStand || index >= this.maxQuestions;
    this.openAnswers([...this.inside]);
    this.setPhase(
      Phase.QUESTION,
      { question: this.publicQuestion(this.currentQuestion), difficulty: level, ...this.heistInfo() },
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

  // Guarda nos pontos reais o saco (mais a parte da mesa) de quem sai.
  bank(teamIds) {
    const { share, left } = splitTable(this.table, teamIds.length);
    this.table = left;
    return teamIds.map((teamId) => {
      const bag = this.bags.get(teamId) || 0;
      const total = bag + share;
      this.inside.delete(teamId);
      this.bags.set(teamId, 0);
      this.out.set(teamId, { how: 'left', amount: total });
      if (total > 0) this.ctx.scoring.apply({ teamId, delta: total, reason: 'cofre:saiu' });
      return { teamId, bag, share, total };
    });
  }

  reveal() {
    if (this.phase !== Phase.QUESTION) return;
    const q = this.currentQuestion;
    const final = this.isLast;
    const wasInside = new Set(this.inside);
    const gained = stepValueFor(this.config, this.questionInHeist);
    const tableBefore = this.table;
    const perTeam = [];

    for (const team of this.ctx.state.activeTeams()) {
      const inHeist = wasInside.has(team.teamId);
      const answer = inHeist ? this.answers.get(team.teamId) : null;
      const correct = !!answer && answer.value === q.correct;
      const entry = { teamId: team.teamId, inHeist, answered: !!answer, value: answer ? answer.value : null, correct, caught: false, gained: 0, dropped: 0 };
      if (inHeist && correct) {
        entry.gained = gained;
        this.bags.set(team.teamId, (this.bags.get(team.teamId) || 0) + gained);
      } else if (inHeist) {
        // apanhada: o saco cai na mesa
        entry.caught = true;
        entry.dropped = this.bags.get(team.teamId) || 0;
        this.table += entry.dropped;
        this.bags.set(team.teamId, 0);
        this.inside.delete(team.teamId);
        this.out.set(team.teamId, { how: 'caught', amount: entry.dropped });
      }
      entry.bag = this.bags.get(team.teamId) || 0;
      perTeam.push(entry);
    }

    // Última pergunta: quem acertou sai já, com o saco e a sua parte da mesa
    // (incluindo os sacos de quem falhou nesta mesma pergunta).
    let leavers = [];
    if (final) {
      leavers = this.bank([...this.inside]);
      for (const leaver of leavers) Object.assign(perTeam.find((p) => p.teamId === leaver.teamId), { left: true, bag: leaver.bag, share: leaver.share, banked: leaver.total });
    }

    const heistOver = this.inside.size === 0;
    this.setPhase(
      Phase.REVEAL,
      {
        questionId: q.id,
        correct: q.correct,
        perTeam,
        final,
        tableBefore,
        leavers,
        ...this.heistInfo(),
        ...this.endInfo(heistOver),
      },
      {
        inMs: heistOver ? this.config.heistEndMs : this.config.revealMs,
        key: 'round:next',
        onExpire: () => this.afterReveal(),
      }
    );
  }

  endInfo(heistOver) {
    return { heistOver, lastHeist: heistOver && this.heist >= this.config.heists };
  }

  afterReveal() {
    if (this.phase !== Phase.REVEAL) return;
    if (this.inside.size === 0) return this.endHeist();
    return this.openDecisions();
  }

  // ── sair ou ficar ──────────────────────────────────────────────────
  openDecisions() {
    this.decisions = new Map();
    const nextIndex = this.questionInHeist + 1;
    this.setPhase(
      Phase.DECISION,
      {
        ...this.heistInfo(),
        decidedTeamIds: [],
        // quem ficar sabe ao que vai: a seguinte é a última se for o limite do
        // assalto ou se já só houver uma equipa a decidir
        nextIsLast: nextIndex >= this.maxQuestions || this.inside.size === 1,
        nextStepValue: stepValueFor(this.config, nextIndex),
      },
      { inMs: this.config.decisionSec * 1000, key: 'round:decision', onExpire: () => this.resolveDecisions() }
    );
  }

  deciding() {
    return this.phase === Phase.DECISION && !this.phaseData.done;
  }

  // pick: { kind: 'leave', value: true (sair) | false (ficar) }
  onPick(teamId, pick) {
    if (pick.kind !== 'leave') return super.onPick(teamId, pick);
    if (!this.deciding()) return { accepted: false, reason: 'fora_de_tempo' };
    if (!this.inside.has(teamId)) return { accepted: false, reason: 'nao_elegivel' };
    if (this.decisions.has(teamId)) return { accepted: false, reason: 'ja_decidiu' };
    if (typeof pick.value !== 'boolean') return { accepted: false, reason: 'valor_invalido' };
    this.decisions.set(teamId, pick.value ? LEAVE : STAY);

    // "decidiu" é público; O QUE decidiu só sai em resolveDecisions
    this.phaseData = { ...this.phaseData, decidedTeamIds: [...this.decisions.keys()] };
    this.ctx.emit(S2C.ANSWERED, {
      teamId,
      answeredCount: this.decisions.size,
      eligibleCount: this.decisions.size + this.pendingDeciders().length,
    });
    if (this.pendingDeciders().length === 0) {
      this.ctx.timers.set('round:decision', 800, () => this.resolveDecisions());
    }
    return { accepted: true };
  }

  pendingDeciders() {
    return this.waitingFor(this.decisions, (id) => this.inside.has(id));
  }

  actedTeamIds() {
    return this.deciding() ? [...this.decisions.keys()] : super.actedTeamIds();
  }

  resolveDecisions() {
    if (!this.deciding()) return;
    const tableBefore = this.table;
    const deciders = [...this.inside];
    // quem não decidiu a tempo sai (o seguro: fica com o que tem)
    const defaulted = deciders.filter((id) => !this.decisions.has(id));
    const leaving = deciders.filter((id) => (this.decisions.get(id) || LEAVE) === LEAVE);
    const leavers = this.bank(leaving);
    const stayers = [...this.inside];
    if (stayers.length === 1) this.lastStand = true;
    const heistOver = stayers.length === 0;
    this.setPhase(
      Phase.DECISION,
      {
        ...this.heistInfo(),
        decidedTeamIds: deciders,
        done: { leavers, stayers, defaulted, tableBefore, tableAfter: this.table },
        nextIsLast: !heistOver && (this.lastStand || this.questionInHeist + 1 >= this.maxQuestions),
        ...this.endInfo(heistOver),
      },
      {
        inMs: heistOver ? this.config.heistEndMs : this.config.decisionRevealMs,
        key: 'round:next',
        onExpire: () => this.afterDecisions(),
      }
    );
  }

  afterDecisions() {
    if (this.phase !== Phase.DECISION || !this.phaseData.done) return;
    if (this.inside.size === 0) return this.endHeist();
    return this.nextQuestion();
  }

  endHeist() {
    if (this.heist >= this.config.heists) return this.finish(); // a mesa do último assalto perde-se
    return this.startHeist();
  }

  // Sem perguntas para continuar (não devia acontecer: validate.js confere a oferta):
  // quem está dentro sai com o que tem e a ronda fecha.
  bailOut() {
    this.bank([...this.inside]);
    return this.finish();
  }

  // Uma equipa retirada a meio leva o saco consigo (não vai para a mesa: ninguém
  // lucra com uma decisão do anfitrião). Se era a única por quem se esperava, a
  // fase fecha-se já.
  onTeamRemoved(teamId) {
    super.onTeamRemoved(teamId);
    const wasInside = this.inside.delete(teamId);
    this.bags.delete(teamId);
    this.out.delete(teamId);
    this.decisions.delete(teamId);
    if (!wasInside || this.finished) return;
    if (this.phase === Phase.QUESTION) {
      if (this.inside.size === 0 || this.allAnswered()) this.ctx.timers.set('round:question', 0, () => this.reveal());
    } else if (this.deciding() && this.pendingDeciders().length === 0) {
      this.ctx.timers.set('round:decision', 0, () => this.resolveDecisions());
    }
  }

  getPrivateFor(teamId) {
    const mine = super.getPrivateFor(teamId);
    const deciding = this.deciding();
    return {
      ...mine,
      // nas decisões, "já respondi" é "já decidi" (a resposta à pergunta é passado)
      answered: deciding ? this.decisions.has(teamId) : mine.answered,
      inside: this.inside.has(teamId),
      bag: this.bags.get(teamId) || 0,
      decision: deciding ? this.decisions.get(teamId) || null : null,
    };
  }
}

module.exports = CofreRound;
