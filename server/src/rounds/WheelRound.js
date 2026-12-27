const { Round, Phase } = require('../core/Round');
const { S2C } = require('../core/protocol');
const { pickChooser } = require('../services/categoryChooser');

// Roleta da Sorte: uma equipa sorteada gira a roleta (efeito pré-decidido pelo
// servidor). Depois vem uma pergunta e o efeito aplica-se conforme o resultado.
// Fatias ROXAS = efeito só para quem girou · AMARELAS = vale para todas as equipas.
// Em TODOS os giros há pontos base: certa = +baseline (efeitos amarelos podem
// alterar o valor/castigo dessa pergunta). A TV anima até ao effectId do servidor.
class WheelRound extends Round {
  constructor(ctx, config) {
    super(ctx, config);
    this.spinNumber = 0;
    this.spinnerTeamId = null;
    this.effect = null;
    this.currentQuestion = null;
    this.retryUsed = false; // "Duas chances": 1.ª errada do girador é perdoada
    this.spun = false; // a equipa sorteada já carregou para girar?
    this.landed = false; // a roleta já parou e estamos a mostrar as regras?
    this.totalQuestions = config.spins;
  }

  onAdminNext() {
    if (this.guard(Phase.INTRO)) return this.countdownThen(() => this.startSpin());
    if (this.guard(Phase.REVEAL)) {
      if (this.spinNumber < this.config.spins) return this.startSpin();
      return this.finish();
    }
  }

  onAdminSkip() {
    // saltar da roleta salta a espera/animação/regras e vai direto à pergunta
    if (this.guard(Phase.WHEEL)) {
      this.ctx.timers.clearPrefix('round:wheel');
      return this.openQuestion();
    }
    if (this.guard(Phase.QUESTION)) return this.reveal();
  }

  forceReveal() {
    this.reveal();
  }

  startSpin() {
    this.spinNumber += 1;
    this.questionNumber = this.spinNumber;
    const spinner = pickChooser(this.ctx.state.presentTeams(), this.ctx.random);
    if (!spinner) return this.finish();
    this.spinnerTeamId = spinner.teamId;
    this.effect = this.pickEffect();
    this.spun = false;
    this.landed = false;

    // fase WHEEL, à espera que a equipa sorteada gire (a TV só anima quando spun=true).
    // Se não girar a tempo, a roleta gira sozinha — o jogo nunca encrava.
    this.setPhase(Phase.WHEEL, this.wheelData(), {
      inMs: this.config.spinTriggerTimeoutSec * 1000,
      key: 'round:wheelWait',
      onExpire: () => this.beginSpin(),
    });
    this.ctx.emit(S2C.WHEEL_SPIN, { effectId: this.effect.id, targetTeamId: spinner.teamId });
  }

  // as fatias da roda, para a TV a desenhar (também depois de o giro acabar)
  wheelFace() {
    return this.config.effects.map((e) => ({ id: e.id, label: e.label, color: e.color }));
  }

  wheelData(extra = {}) {
    const spinner = this.ctx.state.getTeam(this.spinnerTeamId);
    return {
      spinnerTeamId: this.spinnerTeamId,
      spinnerName: spinner ? spinner.name : '?',
      effects: this.wheelFace(),
      resultEffectId: this.effect.id,
      spun: this.spun,
      landed: this.landed,
      spinNumber: this.spinNumber,
      spins: this.config.spins,
      ...extra,
    };
  }

  // arranca a animação da roleta (por toque da equipa sorteada ou por timeout)
  beginSpin() {
    if (this.phase !== Phase.WHEEL || this.spun) return;
    this.spun = true;
    this.ctx.timers.clear('round:wheelWait');
    // failsafe: se a TV não reportar o fim da animação, mostra as regras à mesma
    this.setPhase(Phase.WHEEL, this.wheelData(), {
      inMs: 6000,
      key: 'round:wheelAnim',
      onExpire: () => this.showEffectRules(),
    });
  }

  // roleta parou: mostra em GRANDE o que saiu + as regras, durante uns segundos
  showEffectRules() {
    if (this.phase !== Phase.WHEEL || this.landed) return;
    this.landed = true;
    this.ctx.timers.clear('round:wheelAnim');
    this.setPhase(
      Phase.WHEEL,
      this.wheelData({
        effect: {
          id: this.effect.id,
          label: this.effect.label,
          color: this.effect.color,
          desc: this.effect.desc || '',
        },
      }),
      { inMs: this.config.effectRevealSec * 1000, key: 'round:wheelReveal', onExpire: () => this.openQuestion() }
    );
  }

  pickEffect() {
    const effects = this.config.effects;
    const total = effects.reduce((sum, e) => sum + e.weight, 0);
    let r = this.ctx.random() * total;
    for (const effect of effects) {
      r -= effect.weight;
      if (r < 0) return effect;
    }
    return effects[effects.length - 1];
  }

  onDisplayEvent(name) {
    // a TV reporta o fim da animação → mostra as regras (não salta logo p/ pergunta)
    if (name === 'wheelDone' && this.guard(Phase.WHEEL) && this.spun) this.showEffectRules();
  }

  onPick(teamId, pick) {
    // a equipa sorteada carrega para GIRAR → arranca a animação na TV
    if (pick.kind === 'spin' && this.phase === Phase.WHEEL && teamId === this.spinnerTeamId && !this.spun) {
      this.beginSpin();
      return { accepted: true };
    }
    return super.onPick(teamId, pick);
  }

  openQuestion() {
    if (this.phase !== Phase.WHEEL) return;
    this.ctx.timers.clearPrefix('round:wheel');
    if (this.effect.id === 'chooseCategory') {
      // roxo: quem girou escolhe o tema da pergunta (sem sorteio de escolhedor)
      this.startCategoryPick({
        minSupply: 1,
        chooserTeamId: this.spinnerTeamId,
        onChosen: (category) => this.askQuestion(category || undefined),
      });
      return;
    }
    this.askQuestion();
  }

  askQuestion(category) {
    [this.currentQuestion] = this.ctx.draw.draw({ type: 'choice', category, count: 1 });
    if (!this.currentQuestion && category) {
      [this.currentQuestion] = this.ctx.draw.draw({ type: 'choice', count: 1 });
    }
    if (!this.currentQuestion) return this.finish();
    this.retryUsed = false;
    this.openAnswers();
    const timeLimitSec = this.effect.timeLimit || this.config.timeLimit; // relâmpago: 5s
    this.setPhase(
      Phase.QUESTION,
      {
        question: this.publicQuestion(this.currentQuestion),
        effect: { id: this.effect.id, label: this.effect.label, color: this.effect.color },
        effects: this.wheelFace(),
        spinnerTeamId: this.spinnerTeamId,
      },
      { inMs: timeLimitSec * 1000, key: 'round:question', onExpire: () => this.reveal() }
    );
  }

  onAnswer(teamId, value) {
    const result = this.acceptAnswer(teamId, Number(value));
    if (!result.accepted) return result;

    // "Duas chances": a 1.ª resposta errada do girador é apagada — pode tentar de novo
    if (
      this.effect.id === 'secondChance' &&
      teamId === this.spinnerTeamId &&
      !this.retryUsed &&
      Number(value) !== this.currentQuestion.correct
    ) {
      this.retryUsed = true;
      this.answers.delete(teamId);
      return { accepted: true, retry: true };
    }

    if (this.allAnswered()) {
      this.ctx.timers.set('round:question', 700, () => this.reveal());
    }
    return result;
  }

  reveal() {
    if (this.phase !== Phase.QUESTION) return;
    const q = this.currentQuestion;

    // 1) resolve as respostas (pontos base aplicados dentro do applyEffect,
    // porque alguns efeitos amarelos alteram o valor/castigo da pergunta)
    const baseline = this.config.baseline || 10;
    const perTeam = [];
    const correctByTeam = {};
    for (const team of this.ctx.state.activeTeams()) {
      const answer = this.answers.get(team.teamId);
      const isCorrect = !!answer && Number(answer.value) === q.correct;
      correctByTeam[team.teamId] = isCorrect;
      perTeam.push({ teamId: team.teamId, answered: !!answer, value: answer ? answer.value : null, correct: isCorrect, delta: 0 });
    }

    // 2) aplica o efeito da roleta
    const effectLog = this.applyEffect(correctByTeam, baseline);

    // recalcula deltas pelo trilho desta pergunta (para o reveal)
    this.setPhase(Phase.REVEAL, {
      questionId: q.id,
      correct: q.correct,
      perTeam,
      effect: { id: this.effect.id, label: this.effect.label, color: this.effect.color },
      effects: this.wheelFace(),
      spinnerTeamId: this.spinnerTeamId,
      effectLog,
      // hora real do início: uma TV que religa a meio retoma a animação no ponto certo
      revealAt: this.ctx.wallNow(),
    });
  }

  applyEffect(correct, baseline) {
    const apply = (teamId, delta, reason) => this.ctx.scoring.apply({ teamId, delta, reason, clampMin: 0 });
    const spinner = this.spinnerTeamId;
    const teams = this.ctx.state.activeTeams();
    const log = [];

    // pontos base: TODAS as equipas certas ganham sempre; efeitos amarelos podem
    // mudar o valor da certa (amount) e/ou castigar a errada (wrongDelta)
    const awardBase = (amount = baseline, wrongDelta = 0) => {
      for (const team of teams) {
        const delta = correct[team.teamId] ? amount : wrongDelta;
        if (delta !== 0) {
          apply(team.teamId, delta, 'wheel:base');
          log.push({ effect: 'base', teamId: team.teamId, delta });
        }
      }
    };

    switch (this.effect.id) {
      // ── AMARELOS: valem para todas as equipas ──────────────────────
      case 'x2': // pontos a dobrar para toda a gente que acertar
      case 'lightning': { // relâmpago: só 5s, mas a certa vale a dobrar
        awardBase(baseline * 2);
        break;
      }
      case 'rain': { // chuva de pontos: certa vale mais, errar não castiga
        awardBase(this.effect.amount);
        break;
      }
      case 'allLoseUnlessCorrect': { // certos ganham base, errados perdem
        awardBase(baseline, -this.effect.amount);
        break;
      }
      case 'giftToLast': { // oferta ao último classificado, aconteça o que acontecer
        awardBase();
        const last = [...teams].sort((a, b) => a.score - b.score)[0];
        if (last) {
          apply(last.teamId, this.effect.amount, 'wheel:presente');
          log.push({ effect: 'giftToLast', teamId: last.teamId, amount: this.effect.amount });
        }
        break;
      }

      // ── ROXOS: o efeito é para quem girou ──────────────────────────
      case 'stealFromLeader': { // girador certo rouba ao líder
        awardBase();
        if (correct[spinner]) {
          const leader = [...teams].filter((t) => t.teamId !== spinner).sort((a, b) => b.score - a.score)[0];
          if (leader) {
            const amount = Math.min(this.effect.amount, Math.max(0, leader.score));
            apply(leader.teamId, -amount, 'wheel:roubado');
            apply(spinner, amount, 'wheel:rouboAoLider');
            log.push({ effect: 'stealFromLeader', from: leader.teamId, to: spinner, amount });
          }
        }
        break;
      }
      case 'swapRandom': {
        // "troca para cima": girador certo troca pontos com uma equipa ACIMA dele
        // (senão acertar podia ser mau negócio — trocar para baixo). Líder: bónus.
        awardBase();
        if (correct[spinner]) {
          const spinnerScore = this.ctx.state.getTeam(spinner).score;
          const above = teams.filter((t) => t.teamId !== spinner && t.score > spinnerScore);
          if (above.length) {
            const other = above[Math.floor(this.ctx.random() * above.length)];
            this.ctx.scoring.swap(spinner, other.teamId, 'wheel:troca');
            log.push({ effect: 'swapRandom', a: spinner, b: other.teamId });
          } else {
            apply(spinner, baseline, 'wheel:trocaSemAlvo');
            log.push({ effect: 'swapRandom', teamId: spinner, delta: baseline });
          }
        }
        break;
      }
      case 'chooseCategory': // girador escolheu o tema — bónus se acertar
      case 'secondChance': { // girador teve 2 tentativas — bónus se acertar
        awardBase();
        if (correct[spinner]) {
          const bonus = this.effect.bonus || baseline;
          apply(spinner, bonus, 'wheel:bonus');
          log.push({ effect: this.effect.id, teamId: spinner, delta: bonus });
        }
        break;
      }
      case 'tax': { // imposto: girador certo cobra X a cada uma das outras equipas
        awardBase();
        if (correct[spinner]) {
          let collected = 0;
          const payers = []; // quem pagou quanto (a TV mostra)
          for (const team of teams) {
            if (team.teamId === spinner) continue;
            const amount = Math.min(this.effect.amount, Math.max(0, team.score));
            if (amount > 0) {
              apply(team.teamId, -amount, 'wheel:imposto');
              collected += amount;
              payers.push({ teamId: team.teamId, amount });
            }
          }
          if (collected > 0) {
            apply(spinner, collected, 'wheel:impostoCobrado');
            log.push({ effect: 'tax', teamId: spinner, delta: collected, payers });
          }
        }
        break;
      }
      default:
        awardBase();
        break;
    }
    return log;
  }

  getPrivateFor(teamId) {
    return {
      ...super.getPrivateFor(teamId),
      isSpinner: this.spinnerTeamId === teamId,
    };
  }
}

module.exports = WheelRound;
