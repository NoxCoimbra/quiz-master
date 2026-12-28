const { offerCategories } = require('../../services/categoryChooser');

// O que acontece em cada fatia da Roleta da Sorte. As fatias (nomes, textos, cores,
// pontos, tempos) vivem em gameConfig.js; aqui está o que se FAZ em cada uma.
//
//   start(round)            abre a fase seguinte: um passo próprio (openStep) ou a pergunta
//   answered(round, id, ok) opcional: true = a pergunta já está decidida
//   settle(round, correct)  pontos no fim da pergunta; pode devolver o `outcome` do REVEAL
//
// Todos os passos têm prazo (openStep/askQuestion): nenhum telemóvel lento, desligado
// ou esquecido no sofá pode parar o jogo.

// perguntas que não obrigam a ver ou ouvir um clip até ao fim
const STILL = { excludeMediaTypes: ['audio', 'video'] };
const TEXT = { noMedia: true };

const everyoneCorrect = (r, correct, amount) => {
  for (const id of r.teamIds()) if (correct[id]) r.give(id, amount);
};

// O mais votado; empates e urnas vazias decidem-se à sorte.
function mostVoted(votes, count, random) {
  const tally = Array.from({ length: count }, () => 0);
  for (const value of votes.values()) tally[value] += 1;
  const top = Math.max(...tally);
  const best = tally.map((_, i) => i).filter((i) => tally[i] === top);
  return { tally, top, best, index: best[Math.floor(random() * best.length)] };
}

// Quem girou escolhe uma equipa. Só há uma? Está escolhida. Nenhuma? then(null).
function chooseTarget(r, { step, data = {}, inMs, then }) {
  const candidates = r.othersPresent();
  if (candidates.length < 2) return then(candidates[0] ?? null);
  return r.openStep(step, {
    data: { ...data, candidates },
    inMs,
    kind: 'challenge',
    voters: [r.spinnerTeamId],
    valid: (value) => candidates.includes(value),
    done(inputs) {
      const alive = candidates.filter((id) => r.ctx.state.getTeam(id));
      const chosen = inputs.get(r.spinnerTeamId);
      then(alive.includes(chosen) ? chosen : alive[Math.floor(r.ctx.random() * alive.length)] ?? null);
    },
  });
}

module.exports = {
  // ── AMARELAS: jogam todas as equipas ─────────────────────────────────
  lightning: {
    start: (r) => r.askQuestion({ filter: STILL, timeLimit: r.effect.timeLimit }),
    settle: (r, correct) => everyoneCorrect(r, correct, r.effect.amount),
  },

  // A TV escreve a pergunta palavra a palavra; as respostas estão à vista desde o início.
  words: {
    start(r) {
      const { everyMs, minWords, maxWords, thinkSec } = r.effect;
      const length = (q) => q.text.split(/\s+/).length;
      const question = r.drawQuestion(TEXT, (q) => length(q) >= minWords && length(q) <= maxWords);
      if (!question) return r.finish();
      return r.askQuestion({
        question,
        timeLimit: (length(question) * everyMs) / 1000 + thinkSec,
        data: { words: { everyMs } },
      });
    },
    settle(r, correct) {
      const [first] = r.correctInOrder();
      everyoneCorrect(r, { ...correct, [first]: false }, r.config.baseline);
      if (first) r.give(first, r.effect.amount, 'words');
      return { firstId: first ?? null };
    },
  },

  // Uma resposta à vista de cada vez na TV; os telemóveis só mostram as cores.
  peek: {
    start: (r) => r.askQuestion({ filter: TEXT, timeLimit: r.effect.timeLimit, data: { peek: { everyMs: r.effect.everyMs } } }),
    settle: (r, correct) => everyoneCorrect(r, correct, r.effect.amount),
  },

  taps: {
    start(r) {
      const { readySec, tapSec, graceMs, prizes } = r.effect;
      r.openStep('tapReady', {
        inMs: readySec * 1000,
        done: () =>
          r.openTaps({
            // a folga é para a última contagem ainda chegar do telemóvel
            inMs: tapSec * 1000 + graceMs,
            data: { tapMs: tapSec * 1000 },
            done(taps) {
              const ids = r.teamIds();
              const count = (id) => taps[id] || 0;
              const place = (id) => ids.filter((other) => count(other) > count(id)).length;
              // o último nunca ganha: com duas equipas só há um prémio
              const paid = prizes.slice(0, Math.max(1, ids.length - 1));
              for (const id of ids) if (count(id) > 0) r.give(id, paid[place(id)] || 0, 'taps');
              r.revealChallenge({
                outcome: { taps: Object.fromEntries(ids.map((id) => [id, count(id)])) },
                played: ids,
                won: (id) => count(id) > 0 && place(id) === 0,
              });
            },
          }),
      });
    },
  },

  // Sem resposta certa: ganha quem pensar como os outros.
  mind: {
    start(r) {
      const prompt = r.drawPrompt('minds');
      r.openStep('mind', {
        data: { prompt: prompt.text, options: prompt.options },
        inMs: r.effect.voteSec * 1000,
        kind: 'vote',
        voters: r.teamIds(),
        valid: (value) => Number.isInteger(value) && value >= 0 && value < prompt.options.length,
        done(votes) {
          const { tally, top, best } = mostVoted(votes, prompt.options.length, r.ctx.random);
          const won = (id) => top >= 2 && best.includes(votes.get(id));
          for (const id of votes.keys()) if (won(id)) r.give(id, r.effect.amount, 'mind');
          r.revealChallenge({
            outcome: { prompt: prompt.text, options: prompt.options, tally, best: top >= 2 ? best : [], votes: Object.fromEntries(votes) },
            played: [...votes.keys()],
            won,
          });
        },
      });
    },
  },

  // ── ROXAS: o desafio é de quem girou ─────────────────────────────────
  // Escolhe um rival, a sala aposta, e o primeiro a acertar ganha.
  duel: {
    start(r) {
      chooseTarget(r, {
        step: 'rival',
        inMs: r.effect.pickSec * 1000,
        then(rival) {
          if (!rival) return r.askQuestion();
          r.targetTeamId = rival;
          r.bets = new Map();
          const duelists = [r.spinnerTeamId, rival];
          const crowd = r.othersConnected(duelists);
          const fight = () => r.askQuestion({ filter: STILL, timeLimit: r.effect.timeLimit, players: duelists });
          if (crowd.length === 0) return fight();
          return r.openStep('bet', {
            data: { candidates: duelists },
            inMs: r.effect.betSec * 1000,
            kind: 'challenge',
            voters: crowd,
            valid: (value) => duelists.includes(value),
            done(bets) {
              r.bets = bets;
              fight();
            },
          });
        },
      });
    },
    answered: (r, id, ok) => ok && !!r.targetTeamId,
    settle(r, correct) {
      if (!r.targetTeamId) return void everyoneCorrect(r, correct, r.config.baseline);
      const [winnerId = null] = r.correctInOrder();
      if (!winnerId) return { winnerId };
      const loserId = winnerId === r.targetTeamId ? r.spinnerTeamId : r.targetTeamId;
      r.give(loserId, -r.effect.amount, 'duel');
      r.give(winnerId, r.effect.amount, 'duel', { from: loserId });
      const betWinners = [...r.bets].filter(([, pick]) => pick === winnerId).map(([id]) => id);
      for (const id of betWinners) r.give(id, r.effect.betAmount, 'bet');
      return { winnerId, loserId, betWinners };
    },
  },

  // A sala escolhe o tema; quem girou responde sozinho.
  hotSeat: {
    start(r) {
      const { ctx, effect } = r;
      const ask = (category) => r.askQuestion({ filter: { ...STILL, category }, timeLimit: effect.timeLimit, players: [r.spinnerTeamId] });
      const supply = ctx.draw.categoriesWithSupply('choice', 1, STILL);
      const enabled = ctx.enabledCategories?.();
      const allowed = enabled ? supply.filter((c) => enabled.has(c)) : supply;
      const options = offerCategories(allowed.length ? allowed : supply, ctx.state.usedCategories, { random: ctx.random });
      const crowd = r.othersConnected([r.spinnerTeamId]);
      if (options.length < 2 || crowd.length === 0) return ask(options[0]);
      return r.openStep('theme', {
        data: { options },
        inMs: effect.voteSec * 1000,
        kind: 'vote',
        voters: crowd,
        valid: (value) => Number.isInteger(value) && value >= 0 && value < options.length,
        done(votes) {
          const category = options[mostVoted(votes, options.length, ctx.random).index];
          ctx.state.usedCategories.add(category);
          ask(category);
        },
      });
    },
    settle(r, correct) {
      const success = !!correct[r.spinnerTeamId];
      if (success) r.give(r.spinnerTeamId, r.effect.amount, 'hotSeat');
      else for (const id of r.teamIds()) if (id !== r.spinnerTeamId) r.give(id, r.effect.othersAmount, 'hotSeat');
      return { success };
    },
  },

  // Quem girou vê a pergunta (sem as respostas) e aponta quem tem de responder.
  finger: {
    start(r) {
      const question = r.drawQuestion(TEXT);
      if (!question) return r.finish();
      return chooseTarget(r, {
        step: 'finger',
        data: { prompt: question.text, category: question.category },
        inMs: r.effect.pickSec * 1000,
        then(target) {
          r.targetTeamId = target;
          r.askQuestion({ question, timeLimit: r.effect.timeLimit, players: target ? [target] : null });
        },
      });
    },
    settle(r, correct) {
      const target = r.targetTeamId;
      if (!target) return void everyoneCorrect(r, correct, r.config.baseline);
      // o alvo caiu sem responder: não se castiga nem se premeia ninguém
      if (!r.answers.has(target) && !r.ctx.state.getTeam(target)?.connected) return { void: true };
      const success = !!correct[target];
      r.give(success ? target : r.spinnerTeamId, r.effect.amount, 'finger');
      return { success };
    },
  },

  // Um desafio físico; a sala decide com 👍/👎. Quem aprova também ganha qualquer
  // coisa: sem isso o voto que mais rende era chumbar sempre.
  dare: {
    start: (r) => openDare(r, { canSwap: true }),
  },

  swapRandom: {
    start: (r) => r.askQuestion(),
    settle(r, correct) {
      everyoneCorrect(r, correct, r.config.baseline);
      const { state, random, scoring } = r.ctx;
      const me = state.getTeam(r.spinnerTeamId);
      if (!me || !correct[me.teamId]) return;
      // só troca com quem está ACIMA (senão acertar podia ser mau negócio)
      const above = state.activeTeams().filter((team) => team.score > me.score);
      if (above.length === 0) return void r.give(me.teamId, r.config.baseline, 'swapRandom');
      const other = above[Math.floor(random() * above.length)];
      const diff = other.score - me.score;
      scoring.swap(me.teamId, other.teamId, 'wheel:troca');
      r.track(me.teamId, diff);
      r.track(other.teamId, -diff);
      r.effectLog.push({ effect: 'swapRandom', a: me.teamId, b: other.teamId });
    },
  },
};

function openDare(r, { canSwap }) {
  const dare = r.drawPrompt('dares');
  const { doSec, voteSec, amount, voterAmount } = r.effect;
  const judge = (result) => {
    r.revealChallenge({ outcome: { dare, ...result }, played: [r.spinnerTeamId], won: () => result.approved });
  };
  r.openStep('dare', {
    data: { dare, canSwap },
    inMs: doSec * 1000,
    kind: 'dare', // 'done' | 'swap' (uma vez) | 'pass'
    voters: [r.spinnerTeamId],
    valid: (value) => value === 'done' || value === (canSwap ? 'swap' : 'pass'),
    now: true, // o botão tem efeito imediato
    done(inputs) {
      const choice = inputs.get(r.spinnerTeamId);
      if (choice === 'swap') return openDare(r, { canSwap: false });
      if (choice === 'pass') return judge({ approved: false, passed: true });
      const crowd = r.othersConnected([r.spinnerTeamId]);
      const settle = (votes) => {
        const yes = [...votes].filter(([, value]) => value === 1).map(([id]) => id);
        const no = votes.size - yes.length;
        // empate aprova; sem votos, vale a palavra de quem carregou em "Já fiz" ou ainda cá está
        const there = choice === 'done' || !!r.ctx.state.getTeam(r.spinnerTeamId)?.connected;
        const approved = votes.size > 0 ? yes.length >= no : there;
        if (approved) {
          r.give(r.spinnerTeamId, amount, 'dare');
          for (const id of yes) r.give(id, voterAmount, 'bet');
        }
        judge({ approved, yes: yes.length, no });
      };
      if (crowd.length === 0) return settle(new Map());
      return r.openStep('judge', {
        data: { dare },
        inMs: voteSec * 1000,
        kind: 'vote',
        voters: crowd,
        valid: (value) => value === 0 || value === 1,
        done: settle,
      });
    },
  });
}
