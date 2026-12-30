// O "cérebro" do apresentador: recebe os eventos do servidor e decide que fala
// dizer. Sem áudio, sem React e sem relógio próprio — por isso testa-se em Node
// (server/test/hostBrain.test.js). Os ids são os do GUIAO_APRESENTADOR.md.
import { S2C, Phase } from '../net/protocol.js';
import { T, unmaskAt } from './stageCues.js';
import { BEAT as SALTO } from '../display3d/rounds/salto/timeline.js';
import { spokenName } from './nameSpeaker.js';
import { listNames, planClimb, planRace, speechOf } from '../display3d/standings.js';
import { winnersOf } from '../state/winners.js';

// Quantas variantes há de cada grupo (grupo-1 … grupo-n)
const VARIANTS = {
  lobby: 5, entra: 4, inicio: 2, tema: 3, 'tema-escolhido': 3, tempo: 3, 'falta-um': 2,
  'todos-certos': 3, alguns: 3, 'so-um': 3, ninguem: 5, vazio: 2, 'serie-boa': 2, 'serie-ma': 3,
  buzz: 2, 'buzz-certo': 1, 'buzz-errado': 2, 'roubo-feito': 2,
  'bomba-passou': 2, 'bomba-ficou': 2, 'bomba-explode': 3,
  'dardo-acerta': 2, 'dardo-eliminado': 2, 'cadeia-intruso': 2, 'reflexo-errado': 2,
  'chao-cair': 3, 'cofre-apanhados': 2, 'zoom-inicio': 2, 'zoom-certo': 2, 'salto-cairam': 2, 'duelo-fim': 3,
  'final-eliminado': 3, tabela: 2, 'tabela-ultimo': 2, intervalo: 3, vitoria: 2,
  'farpa-boa': 3, 'farpa-ma': 4, 'farpa-lenta': 2, 'farpa-vez': 2,
  // o que se repete dentro da mesma ronda tem variantes, para a piada não gastar
  'chao-onda': 3, 'bomba-inicio': 3, 'batoteiro-apanhado': 2, 'batoteiro-escapou': 2, 'batoteiro-dividido': 2,
  'mentira-escrever': 2, 'mentira-enganou': 2,
  'salto-ninguem': 2, 'zoom-ninguem': 2, 'salto-quase': 2, 'salto-rente': 2, 'final-acelera': 2,
};

// 1 = boca (só se estiver calado há um bocado) · 2 = reação · 3 = essencial (interrompe)
const BANTER = 1;
const REACT = 2;
const KEY = 3;

// rondas em que o reveal genérico não se aplica ou não dá tempo para comentar
const OWN_REVEAL = ['bomb', 'dart', 'cadeia', 'finalCountdown', 'reflex', 'pointThief', 'chaoCai', 'cofre', 'oQueEIsto', 'salto', 'theFloor'];

// A TV encena o resultado: a fala espera por ele para não o denunciar.
// Tempos dos palcos em display3d/rounds/*/layout.js (a TV clássica é mais rápida).
const REVEAL_DELAY = { ordering: 6400, interprete: 1000, wheel: 1800, dart: 1300, cadeia: 1300, chaoCai: 3300, theFloor: 1700 };
const revealDelay = ({ roundType, phaseData }) =>
  roundType === 'salto' ? (phaseData?.revealMs || 0) * (SALTO.result + 0.02) : REVEAL_DELAY[roundType] || 0;

// say(falas, { prio, delay }) — uma fala é um id ou um passo com hora marcada (ver
// SoundManager.say) · getState() → { teams, game, show, answeredTeamIds, lastQuestion } ·
// roundStart(tipo) → pontos de cada equipa à entrada da ronda, ou null ·
// hush(ms, daqui a) → a música cala-se esse tempo: o silêncio antes de uma grande revelação
export function createHostBrain({ say: sayNow, stop, getState, roundStart = () => null, hush = () => {}, random = Math.random }) {
  const say = sayNow;
  const bags = new Map(); // grupo -> variantes por usar (não repete até esgotar)
  const pick = (group) => {
    let bag = bags.get(group);
    if (!bag?.length) {
      bag = Array.from({ length: VARIANTS[group] }, (_, i) => i + 1);
      bags.set(group, bag);
    }
    return `${group}-${bag.splice(Math.floor(random() * bag.length), 1)[0]}`;
  };
  const chance = (p) => random() < p;
  const team = (id) => getState().teams.find((t) => t.teamId === id);
  const color = (id) => `cor-${Math.abs(team(id)?.colorId ?? 0) % 8}`;
  const sample = (list) => list[Math.floor(random() * list.length)];

  let game; // memória que dura o jogo
  let mem; // memória que dura a ronda
  let known = null; // teamId -> connected
  const newRound = (type = null) => {
    mem = { type, once: new Set(), phase: null, answered: 0, bomb: null, chain: null, wave: 0, zoom: null, out: 0, timedOut: false, danger: new Set(), alive: null, finalQ: 0 };
  };
  const newGame = () => {
    game = { started: false, leader: null, last: null, runs: {} };
    newRound();
  };
  newGame();
  const once = (key) => !mem.once.has(key) && !!mem.once.add(key);
  // piadas de versão única: garantidas à primeira, raras depois (na mesma ronda)
  const fresh = (id) => once(id) || chance(0.25);

  // ── resposta revelada ──────────────────────────────────────────────
  function revealLine(data, delay = 0) {
    const say = (ids, opts) => sayNow(ids, { ...opts, delay });
    const { lastQuestion } = getState();
    if (lastQuestion?.media && lastQuestion.media.type !== 'image') return; // o clip volta a tocar
    const teams = (data.perTeam || []).filter((p) => !p.describer && p.played !== false); // na roleta nem sempre jogam todos
    if (!teams.length) return;
    const right = teams.filter((p) => p.correct);
    const answered = teams.filter((p) => p.answered);

    // séries por equipa (3 seguidas)
    let runner = null;
    for (const p of teams) {
      if (!p.answered) continue;
      const prev = game.runs[p.teamId] || 0;
      const run = p.correct ? Math.max(1, prev + 1) : Math.min(-1, prev - 1);
      game.runs[p.teamId] = run;
      if (Math.abs(run) >= 3) runner = { teamId: p.teamId, group: run > 0 ? 'serie-boa' : 'serie-ma' };
    }

    if (mem.type === 'highStakes') {
      const top = teams.filter((p) => p.stake >= 100);
      if (top.length === 1 && fresh('aposta-alta')) return say(['aposta-alta', top[0].correct ? 'aposta-ganha' : 'aposta-perdida'], { prio: REACT });
    }
    if (mem.type === 'interprete') {
      if (!right.length && fresh('interprete-ninguem')) return say(['interprete-ninguem'], { prio: REACT });
      if (right.length === teams.length && teams.length > 1 && fresh('interprete-todos')) return say(['interprete-todos'], { prio: REACT });
    }

    if (!answered.length) return say([pick('vazio')], { prio: REACT });
    if (!right.length) return say([pick('ninguem')], { prio: REACT });
    if (runner && chance(0.6)) {
      game.runs[runner.teamId] = 0;
      return say([color(runner.teamId), pick(runner.group)], { prio: REACT });
    }
    if (teams.length > 1 && right.length === teams.length) return say([pick('todos-certos')], { prio: REACT });
    if (teams.length > 2 && right.length === 1) return say([pick('so-um')], { prio: REACT });
    if (chance(0.45)) {
      const wrong = answered.filter((p) => !p.correct);
      const victim = wrong.length && chance(0.7) ? sample(wrong) : null;
      if (victim) return say([color(victim.teamId), pick('farpa-ma')], { prio: REACT });
      return say([color(sample(right).teamId), pick('farpa-boa')], { prio: REACT });
    }
    if (chance(0.5)) say([pick('alguns')], { prio: REACT });
  }

  // ── placar e classificação: os nomes das equipas ───────────────────
  const nameOf = (id) => spokenName(team(id)?.name);
  const standings = (type) => {
    const { teams } = getState();
    return { ids: teams.map((t) => t.teamId), before: roundStart(type), after: Object.fromEntries(teams.map((t) => [t.teamId, t.score])) };
  };

  // ── comentário à classificação (só quando há tempo: modo com anfitrião) ──
  function tableLine(board) {
    if (!board || board.length < 2) return { full: pick('tabela'), short: null };
    const [first, second] = board;
    const last = board[board.length - 1];
    const before = { leader: game.leader, last: game.last, ranks: game.ranks };
    game.leader = first.teamId;
    game.last = last.teamId;
    game.ranks = Object.fromEntries(board.map((t, i) => [t.teamId, i]));

    const options = [pick('tabela')];
    if (before.leader) options.push(before.leader === first.teamId ? 'tabela-lider-igual' : 'tabela-lider-novo');
    if (first.score - second.score >= 100) options.push('tabela-fosso');
    if (first.score - last.score <= 40) options.push('tabela-renhido');
    if (before.last === last.teamId && board.length > 2) options.push('tabela-ultimo-2');
    else if (board.length > 2) options.push('tabela-ultimo-1');
    if (before.ranks && board.some((t, i) => before.ranks[t.teamId] - i >= 2)) options.push('tabela-subida');
    // em espetáculo só cabe uma frase curta, e só quando há mesmo notícia
    const news = { 'tabela-lider-novo': 'resumo-lider-novo', 'tabela-renhido': 'resumo-renhido', 'tabela-fosso': 'resumo-fosso' };
    const short = Object.keys(news).find((id) => options.includes(id));
    // prefere o comentário específico ao genérico
    return { full: options.length > 1 ? sample(options.slice(1)) : options[0], short: short ? news[short] : null };
  }

  // ── A Cadeia: o servidor só manda o estado; o que aconteceu vê-se na diferença
  function chainLine(data) {
    const picked = data.picked || [];
    const out = data.eliminatedIds || [];
    const prev = mem.chain?.text === data.list?.text ? mem.chain : { picked: 0, out: 0 };
    mem.chain = { text: data.list?.text, picked: picked.length, out: out.length };
    const newPick = picked.length > prev.picked ? picked[picked.length - 1] : null;
    if (out.length > prev.out) {
      const stranger = newPick && !newPick.correct;
      return say([stranger ? pick('cadeia-intruso') : 'cadeia-tempo'], { prio: KEY, delay: (stranger ? T.cadeia.fall : T.cadeia.timeoutFall) + 200 });
    }
    if (newPick?.correct && chance(0.25)) say(['cadeia-certo'], { prio: BANTER, delay: T.cadeia.land + 300 });
  }

  function chaoCaiReveal(data, delay) {
    const inWave = (data.perTeam || []).filter((p) => p.inWave);
    const fell = inWave.filter((p) => p.fell);
    const line = (id, prio = REACT) => say([id], { prio, delay });
    if (inWave.length && fell.length === inWave.length) return line('chao-todos', KEY);
    if (data.waveOver && inWave.length > 1) return line(data.waveWinnerIds?.length === 1 ? 'chao-sozinho' : 'chao-varios', KEY);
    if (fell.length) return chance(0.6) ? line(pick('chao-cair')) : undefined;
    return fresh('chao-ninguem') ? line('chao-ninguem') : undefined;
  }

  // O Cofre: a fala espera pela jaula (ou, na última pergunta, por quem sai a correr).
  function cofreReveal(data) {
    const inHeist = (data.perTeam || []).filter((p) => p.inHeist);
    const caught = inHeist.filter((p) => p.caught);
    const line = (id, prio, delay) => say([id], { prio, delay });
    if (data.leavers?.length) return line('cofre-escapou', KEY, T.cofre.finalExit + 300);
    if (!caught.length) return undefined;
    const delay = T.cofre.cage + T.cofre.cageFall + 250;
    if (caught.length === inHeist.length && inHeist.length > 1) return line('cofre-todos-apanhados', KEY, delay);
    return chance(0.7) ? line(pick('cofre-apanhados'), REACT, delay) : undefined;
  }

  // Sair ou ficar: primeiro pede-se a decisão; na revelação comenta-se quem saiu.
  function cofreDecision(data) {
    if (!data.done) return fresh('cofre-decidir') ? say(['cofre-decidir'], { prio: REACT }) : undefined;
    const { leavers, stayers } = data.done;
    const line = (id, prio = REACT) => say([id], { prio, delay: T.cofre.show + 400 });
    if (!leavers.length) return line('cofre-ninguem-sai');
    if (!stayers.length) return line('cofre-todos-saem', KEY);
    return chance(0.7) ? line('cofre-sairam') : undefined;
  }

  function saltoReveal(data, delay) {
    const jumped = (data.perTeam || []).filter((p) => p.answered);
    const over = jumped.filter((p) => p.over);
    const line = (id, prio = REACT) => say([id], { prio, delay });
    if (!jumped.length) return line(pick('vazio'));
    if (over.length === jumped.length) return line('salto-todos', KEY);
    if (jumped.some((p) => p.exact)) return line('salto-exato', KEY);
    // por um triz: só quando foi mesmo à justa (3% da resposta, no mínimo 1)
    const close = (p) => Number.isFinite(data.answer) && Math.abs(p.guess - data.answer) <= Math.max(1, Math.abs(data.answer) * 0.03);
    if (over.some(close)) return line(pick('salto-quase'), KEY);
    if (jumped.some((p) => !p.over && close(p))) return line(pick('salto-rente'), KEY);
    if (over.length) return line(pick('salto-cairam'));
    return line(pick('salto-ninguem'));
  }

  // Roleta: os desafios sem pergunta (e o duelo) têm um desfecho próprio.
  function wheelReveal(data, delay) {
    const { outcome = {}, effect } = data;
    const line = (id) => say([id], { prio: KEY, delay });
    switch (effect?.id) {
      case 'dare':
        if (outcome.passed) return line('roleta-passou');
        return line(outcome.approved ? 'roleta-aprovado' : 'roleta-chumbado');
      case 'taps':
        return line('roleta-toques');
      case 'mind':
        return line(outcome.best?.length ? 'roleta-iguais' : 'roleta-diferentes');
      case 'duel':
        if (outcome.winnerId) return line('roleta-duelo-fim');
        return revealLine(data, delay);
      default:
        return revealLine(data, delay);
    }
  }

  // A Mentira Coletiva: só fala depois da encenação, já com os pontos dados.
  function mentiraReveal({ paid, perTeam = [] }) {
    if (!paid) return undefined;
    const right = perTeam.filter((p) => p.correct).length;
    const best = Math.max(0, ...perTeam.map((p) => p.fooled));
    if (!perTeam.some((p) => p.answered)) return say([pick('vazio')], { prio: REACT });
    if (best >= 3 && fresh('mentira-mestre')) return say(['mentira-mestre'], { prio: KEY });
    if (!right) return fresh('mentira-ninguem') ? say(['mentira-ninguem'], { prio: KEY }) : undefined;
    if (right === perTeam.length && right > 1) return fresh('mentira-todos') ? say(['mentira-todos'], { prio: KEY }) : undefined;
    return best > 0 && chance(0.7) ? say([pick('mentira-enganou')], { prio: REACT }) : undefined;
  }

  // Quem erra com 0 pontos não gera score:applied — por isso o erro lê-se na lista
  // de bloqueados, e do score:applied só se aproveita saber se foi por tempo.
  function failLine(lockedOut = [], wrongLine) {
    const failed = lockedOut.length > mem.out;
    mem.out = lockedOut.length;
    if (!failed) return false;
    say([mem.timedOut ? 'buzz-timeout' : wrongLine()], { prio: KEY });
    mem.timedOut = false;
    return true;
  }

  // O Que É Isto?: a mesma pergunta volta a ser anunciada a cada paragem da imagem
  function zoomLine(data) {
    const id = data.question?.id;
    const isNew = mem.zoom !== id;
    mem.zoom = id;
    if (isNew) mem.out = 0;
    if (isNew) return once('zoom') || chance(0.35) ? say([pick('zoom-inicio')], { prio: REACT }) : undefined;
    if (failLine(data.lockedOut, () => 'buzz-errado-1')) return undefined; // aqui não há fila
    if (!data.activeTeamId) return undefined;
    if ((data.zoom?.progressStart ?? 1) < 0.2 && fresh('zoom-cedo')) return say(['zoom-cedo'], { prio: REACT });
    return chance(0.3) ? say([pick('buzz')], { prio: BANTER }) : undefined;
  }

  function onQuestion(p) {
    const data = p.phaseData || {};
    mem.answered = 0;
    const media = data.question?.media;
    if (media && media.type !== 'image') return stop(); // cala-se: há som para ouvir

    switch (p.roundType) {
      case 'cadeia':
        return chainLine(data);
      case 'pointThief':
        mem.out = 0;
        return undefined;
      case 'oQueEIsto':
        return zoomLine(data);
      case 'salto':
        return once('salto') ? say(['salto-inicio'], { prio: REACT }) : undefined;
      case 'cofre':
        if (data.last) return once(`ultima:${data.heist}`) ? say(['cofre-ultima'], { prio: KEY }) : undefined;
        if (data.questionInHeist === 1 && data.heist > 1 && data.carried > 0) return say(['cofre-mesa'], { prio: REACT });
        return undefined;
      case 'chaoCai': {
        const newWave = data.wave > 1 && data.wave !== mem.wave;
        mem.wave = data.wave;
        return newWave ? say([pick('chao-onda')], { prio: REACT }) : undefined;
      }
      case 'bomb': {
        const prev = mem.bomb;
        mem.bomb = { no: data.bombNumber, holder: data.holderTeamId };
        if (prev?.no !== data.bombNumber) return say([pick('bomba-inicio')], { prio: REACT });
        // mesma bomba, mesmo portador, e respondeu → errou
        if (prev.holder === data.holderTeamId && mem.bombAnswered && chance(0.5)) say([pick('bomba-ficou')], { prio: REACT });
        mem.bombAnswered = false;
        return undefined;
      }
      case 'batoteiro':
        if (once('segredo') || chance(0.3)) say(['batoteiro-segredo'], { prio: REACT });
        return undefined;
      case 'mentiraColetiva':
        if (once('escrever') || chance(0.3)) say([pick('mentira-escrever')], { prio: REACT });
        return undefined;
      case 'interprete':
        if (once('vez') || chance(0.4)) say(['interprete-vez'], { prio: REACT });
        return undefined;
      case 'finalCountdown':
        mem.finalQ += 1;
        if (once('inicio')) say(['final-inicio'], { prio: KEY });
        // o dreno acelera a cada pergunta: avisa-se quando já se nota
        else if (mem.finalQ === 4 || mem.finalQ === 8) say([pick('final-acelera')], { prio: REACT });
        return undefined;
      default:
        if (media && chance(0.12)) say(['media-imagem'], { prio: BANTER });
        return undefined;
    }
  }

  function onReveal(p) {
    const data = p.phaseData || {};
    const delay = revealDelay(p);
    switch (p.roundType) {
      case 'chaoCai':
        return chaoCaiReveal(data, delay);
      case 'salto':
        return saltoReveal(data, delay);
      case 'cofre':
        return cofreReveal(data);
      case 'mentiraColetiva':
        return mentiraReveal(data);
      case 'oQueEIsto':
        return data.winnerTeamId ? undefined : say([pick('zoom-ninguem')], { prio: REACT });
      case 'wheel':
        return wheelReveal(data, delay);
      case 'theFloor': {
        if (data.final) return say(['territorio-final'], { prio: KEY });
        const mine = (data.grid?.tiles || []).filter((id) => id === data.result?.winnerTeamId).length;
        const empire = mine >= (data.grid?.tiles.length || 16) / 2 && once('imperio');
        return say([empire ? 'duelo-imperio' : pick('duelo-fim')], { prio: KEY, delay });
      }
      case 'cadeia':
        if (data.reason === 'declarada_certa') return say(['cadeia-fechou-bem'], { prio: KEY, delay });
        if (data.reason === 'declarada_cedo') return say(['cadeia-fechou-mal'], { prio: KEY, delay });
        return data.reason === 'skip' ? undefined : chainLine(data);
      case 'dart':
        if (data.dartResult?.wasted) say(['dardo-falha'], { prio: REACT });
        else if (!data.dartResult) revealLine(data);
        return undefined;
      case 'pointThief':
        if (!data.events?.length && fresh('buzz-ninguem')) say(['buzz-ninguem'], { prio: REACT });
        return undefined;
      default:
        return OWN_REVEAL.includes(p.roundType) ? undefined : revealLine(data, delay);
    }
  }

  const handlers = {
    [S2C.TEAMS]({ teams }) {
      const { game: g } = getState();
      const before = known;
      known = new Map(teams.map((t) => [t.teamId, t.connected]));
      if (!before) return; // primeira lista (a TV acabou de abrir)
      if (g?.phase === 'lobby') {
        if (teams.some((t) => !before.has(t.teamId))) say([pick('entra')], { prio: REACT });
        return;
      }
      if (teams.some((t) => before.get(t.teamId) === false && t.connected)) say(['voltou-equipa'], { prio: BANTER, cooldown: 180 });
      // telemóveis a bloquear ecrã caem e voltam: só comenta se durar
      else if (teams.some((t) => before.get(t.teamId) === true && !t.connected)) {
        say(['caiu-equipa'], { prio: BANTER, delay: 6000, cooldown: 180, unless: () => getState().teams.every((t) => t.connected) });
      }
    },

    [S2C.ROUND_STARTED]({ type }) {
      stop(); // a classificação pode ter ficado a meio (avançaram à mão)
      newRound(type);
      const opening = game.started ? [] : [pick('inicio')];
      game.started = true;
      say([...opening, `regras-${type}`], { prio: KEY, delay: 1500, keep: true });
    },

    [S2C.PHASE](p) {
      const data = p.phaseData || {};
      if (mem.type !== p.roundType) newRound(p.roundType); // TV aberta a meio
      mem.phase = p.phase;
      switch (p.phase) {
        case Phase.COUNTDOWN:
          return stop();
        case Phase.CATEGORY_PICK:
          if (data.chosen) return chance(0.6) ? say([pick('tema-escolhido')], { prio: REACT }) : undefined;
          return say(chance(0.4) ? [color(data.chooserTeamId), pick('farpa-vez')] : [pick('tema')], { prio: REACT });
        case Phase.STAKE_PICK:
          return once('aposta') || chance(0.35) ? say(['aposta-hora'], { prio: REACT }) : undefined;
        case Phase.MEDIA:
          if (data.media?.type !== 'image') return stop();
          return once('media') ? say(['media-imagem'], { prio: REACT }) : undefined;
        case Phase.QUESTION:
          return onQuestion(p);
        case Phase.WHEEL:
          if (data.effect) return say([`roleta-${data.effect.id}`], { prio: KEY });
          if (data.spun) return undefined;
          return say(chance(0.3) ? [color(data.spinnerTeamId), pick('farpa-vez')] : ['roleta-girar'], { prio: REACT });
        case Phase.CHALLENGE:
          if (data.step === 'dare' || data.step === 'taps') return stop(); // o palco é deles
          if (data.step === 'bet') return say(['roleta-apostas'], { prio: REACT });
          if (data.step === 'judge') return say(['roleta-votar'], { prio: KEY });
          return undefined;
        case Phase.DUEL_PICK:
          if (data.state === 'matchup') return fresh('duelo-frente') ? say(['duelo-frente'], { prio: KEY }) : undefined;
          return say(once('duelo-escolher') ? ['duelo-escolher'] : [color(data.challengerTeamId), pick('farpa-vez')], { prio: REACT });
        case Phase.DUEL: {
          const { itemNumber, clocks = {}, activeTeamId } = data.duel || {};
          if (itemNumber === 1) return fresh('duelo-comeca') ? say(['duelo-comeca'], { prio: REACT }) : undefined;
          return clocks[activeTeamId] < 8000 && once(`aperto:${data.duelNumber}`) && chance(0.6) ? say(['duelo-aperto'], { prio: BANTER }) : undefined;
        }
        case Phase.DART:
          return fresh('dardo-ganho') ? say(['dardo-ganho'], { prio: REACT }) : undefined;
        case Phase.STEAL_PICK:
          if (data.done) return undefined;
          return fresh('roubo-escolher') ? say(['roubo-escolher'], { prio: KEY }) : undefined;
        case Phase.VOTE: {
          if (p.roundType === 'mentiraColetiva') return fresh('mentira-votar') ? say(['mentira-votar'], { prio: KEY }) : undefined;
          if (!data.done) return fresh('batoteiro-votar') ? say(['batoteiro-votar'], { prio: KEY }) : undefined;
          const { aborted, caughtBy = [], fooled = 0, votes = [] } = data.done;
          const delay = unmaskAt(votes.length) + 400;
          if (aborted || (!caughtBy.length && !fooled)) return undefined;
          hush(1500, Math.max(0, delay - 1900)); // silêncio antes de cair a máscara
          if (!caughtBy.length) return say([pick('batoteiro-escapou')], { prio: KEY, delay });
          return say([pick(fooled ? 'batoteiro-dividido' : 'batoteiro-apanhado')], { prio: KEY, delay });
        }
        case Phase.DECISION:
          return cofreDecision(data);
        case Phase.REVEAL:
          return onReveal(p);
        case Phase.SCOREBOARD:
          if (data.isFinale) return undefined; // fala no game:ended
          return say(
            [{ id: `fim-${p.roundType}`, at: 500 }, ...speechOf(planRace({ ...standings(p.roundType), recap: !!data.recap?.length }), nameOf)],
            { prio: KEY }
          );
        default:
          return undefined;
      }
    },

    [S2C.ANSWERED]({ answeredCount, eligibleCount }) {
      mem.bombAnswered = true;
      mem.answered = answeredCount;
      const slowRound = !OWN_REVEAL.includes(mem.type) && mem.type !== 'interprete';
      if (mem.phase !== Phase.QUESTION || !slowRound) return;
      if (eligibleCount < 3 || eligibleCount - answeredCount !== 1 || !chance(0.5)) return;
      const seen = mem.answered;
      const missing = () => getState().teams.filter((t) => t.connected && !getState().answeredTeamIds.includes(t.teamId));
      const slow = missing();
      say(slow.length === 1 && chance(0.6) ? [color(slow[0].teamId), pick('farpa-lenta')] : [pick('falta-um')], {
        prio: BANTER,
        delay: 3000,
        unless: () => mem.phase !== Phase.QUESTION || mem.answered !== seen,
      });
    },

    [S2C.SCORE]({ reason }) {
      if (reason === 'pointThief:certa') say([pick('buzz-certo')], { prio: KEY });
      else if (reason === 'oQueEIsto:certa') say([pick('zoom-certo')], { prio: KEY });
      else if (/^(pointThief|oQueEIsto):timeout$/.test(reason)) mem.timedOut = true;
      else if (reason === 'reflex:erro' && chance(0.4)) say([pick('reflexo-errado')], { prio: BANTER });
    },

    [S2C.BUZZ_QUEUE]({ activeTeamId, lockedOut }) {
      if (failLine(lockedOut, () => pick('buzz-errado'))) return;
      if (activeTeamId && !lockedOut.length && once(`buzz:${getState().round?.phaseId}`) && chance(0.5)) {
        say([pick('buzz')], { prio: BANTER });
      }
    },

    [S2C.STEAL_DONE]({ thiefId, victimId, amount }) {
      // os pontos já mudaram: repõe-nos para saber em que lugar estava a vítima
      const score = (t) => t.score + (t.teamId === victimId ? amount : 0) - (t.teamId === thiefId ? amount : 0);
      const board = [...getState().teams].sort((a, b) => score(b) - score(a));
      if (board.length > 2 && board[0]?.teamId === victimId) say(['roubo-lider'], { prio: KEY });
      else if (board.length > 2 && board[board.length - 1]?.teamId === victimId) say(['roubo-ultimo'], { prio: KEY });
      else say([pick('roubo-feito')], { prio: KEY });
    },

    [S2C.BOMB_PASSED]() {
      // corta sempre o "a bomba fica" que ainda esteja a ser dito
      if (chance(0.5)) say([pick('bomba-passou')], { prio: KEY });
      else stop();
    },
    [S2C.BOMB_EXPLODED]() {
      say([pick('bomba-explode')], { prio: KEY, delay: 700, keep: true });
    },

    [S2C.DART_HIT]({ selfHit, eliminated }) {
      const opts = { prio: KEY, delay: REVEAL_DELAY.dart, keep: true };
      if (selfHit && fresh('dardo-proprio')) say(['dardo-proprio'], opts);
      else say([pick(eliminated ? 'dardo-eliminado' : 'dardo-acerta')], opts);
    },

    [S2C.REFLEX_RESULT]({ isMatch, winnerId }) {
      if (isMatch && !winnerId && chance(0.5)) say(['reflexo-perdido'], { prio: BANTER });
    },

    [S2C.DRAIN_TICK]({ scores, eliminated = [], silent }) {
      if (silent) return;
      if (mem.alive === null) mem.alive = new Set(getState().teams.map((t) => t.teamId));
      eliminated.forEach((id) => mem.alive.delete(id));
      if (eliminated.length) {
        if (mem.alive.size === 2) {
          hush(1300); // ficam dois: a sala cala-se antes de se dizer
          say([pick('final-eliminado'), 'final-duelo'], { prio: KEY, delay: 1300, keep: true });
        } else if (mem.alive.size > 1) say([pick('final-eliminado')], { prio: KEY });
        return;
      }
      const inDanger = Object.keys(scores).find((id) => scores[id] > 0 && scores[id] <= 25 && !mem.danger.has(id));
      if (inDanger) {
        mem.danger.add(inDanger);
        say(['final-perigo'], { prio: REACT, cooldown: 45 });
      }
    },

    [S2C.ROUND_ENDED]({ summary } = {}) {
      const plan = planClimb(standings(summary?.roundType ?? mem.type));
      newRound();
      say(speechOf(plan, nameOf), { prio: KEY });
      // em espetáculo a ronda seguinte vem já a seguir; à mão, há que encher o silêncio
      const comment = tableLine([...getState().teams].sort((a, b) => b.score - a.score));
      if (getState().show?.running) {
        // cabe na folga do fim da classificação (showConfig.dwell.intermission conta com ela)
        if (comment.short) say([comment.short], { prio: REACT, delay: plan.totalMs - 1100, unless: () => getState().game?.phase !== 'intermission' });
        return;
      }
      say([comment.full, { id: pick('intervalo'), at: 14000 }], {
        prio: REACT,
        delay: plan.totalMs,
        unless: () => getState().game?.phase !== 'intermission' || !!getState().show?.running,
      });
    },
    [S2C.GAME_ENDED](result = {}) {
      const winners = winnersOf(result);
      // sem endedBy a final foi saltada: não há contagem de que falar
      const outro = result.endedBy ? [`fim-${result.endedBy}`] : [];
      const names = listNames(winners.map((one) => spokenName(one.name)).filter(Boolean));
      const crown = winners.length > 0 && winners.length <= 3
        ? [{ id: winners.length > 1 ? 'placar-campeoes' : 'placar-campeao', name: names, cue: 'champion' }]
        : [];
      hush(2300); // o silêncio antes de se dizer quem ganhou
      say([...outro, ...crown, pick('vitoria'), 'vitoria-ultimo', 'obrigado-ana', 'despedida'], { prio: KEY, delay: 2500 });
      newGame();
    },
    [S2C.GAME_RESET]() {
      stop();
      known = null;
      newGame();
    },
    [S2C.GAME_PAUSED]({ paused }) {
      // sem stop(): isso deitava fora a fala que espera pela animação. A prioridade corta a atual.
      say([paused ? 'pausa' : 'retoma'], { prio: KEY });
    },
  };

  return {
    handlers,
    // faltam 5 segundos e ninguém falou
    onTimeAlmostUp({ durationMs }) {
      const { teams, answeredTeamIds, lastQuestion } = getState();
      if (durationMs < 15000 || OWN_REVEAL.includes(mem.type) || mem.type === 'interprete') return;
      if (lastQuestion?.media && lastQuestion.media.type !== 'image') return;
      if (answeredTeamIds.length >= teams.filter((t) => t.connected).length || !chance(0.35)) return;
      // tempo-3 goza com o silêncio: só se ninguém respondeu mesmo
      say([answeredTeamIds.length === 0 ? pick('tempo') : `tempo-${chance(0.5) ? 1 : 2}`], { prio: BANTER });
    },
    onLobbyIdle: () => say([pick('lobby')], { prio: BANTER }),
  };
}
