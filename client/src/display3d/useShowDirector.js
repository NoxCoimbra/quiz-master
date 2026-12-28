import { useEffect, useMemo, useState } from 'react';
import { Phase } from '../net/protocol';
import { getLang } from '../i18n';
import { soundManager } from '../sound/SoundManager';
import { useHostSpeaking } from '../sound/useHostSpeaking';
import { useStore } from '../state/store';
import { formation } from './formation';
import { hostLine } from './hostLines';
import { standingsMoods } from './players/moods';
import { stageFor } from './rounds';
import { phaseElapsedMs } from '../state/stageClock';

// ── O realizador ──────────────────────────────────────────────────────
// ÚNICO sítio que traduz estado do jogo em apresentação: que cena montar, onde
// ficam os atores, plano de câmara, humor e falas do apresentador, luzes e
// estado dos pódios. Os componentes 3D só obedecem.
//
// Cenas do estúdio: lobby · intro · countdown · category · stakes · question ·
// steal · recap · scoreboard · intermission · victory. As rondas com palco
// próprio usam 'stage'. 'fallback' (cena 2D num painel) é só rede de segurança:
// nenhuma ronda atual lá vai dar, e se acontecer fica um aviso na consola.

// Rondas cuja pergunta/reveal é a clássica "4 respostas" nos pódios do estúdio.
const PODIUM_ROUNDS = new Set(['fastFinger', 'pointThief', 'highStakes']);

// gaze: para onde olha o apresentador quando nenhuma equipa está em foco (null = público)
// wallTitle: nome do jogo na parede do cenário (só quando nada o tapa)
const IDLE = { mood: 'idle', talkMs: 0, focusTeamId: null, gaze: null, wallTitle: false };
const TOWARDS_PANEL = [5, 1.9, 5];
const TOWARDS_BOARD = [-1, 3.6, 3];

const LOTTERY_MS = 1500; // o foco anda pela plateia até parar em quem escolhe
const CLIMB_MS = 900; // a classificação mostra-se como estava e só depois muda
const RECAP_MS = 9000; // quadro dos pares do Reflexo, antes dos pontos

function directReveal(round) {
  const perTeam = round.phaseData?.perTeam || [];
  if (perTeam.some((p) => p.correct)) return { mood: 'correct', lighting: 'correct' };
  return { mood: perTeam.some((p) => p.answered) ? 'wrong' : 'taunt', lighting: 'wrong' };
}

// Equipa em destaque na fase (quem tem a vez).
const spotlightTeam = (data) =>
  data?.holderTeamId || data?.thiefTeamId || data?.chooserTeamId || data?.currentTeamId ||
  data?.spinnerTeamId || data?.throwerTeamId || null;

// Roleta "Escolhe o tema": quem escolhe já se sabe, não há sorteio para mostrar.
const drawsChooser = (round) => round.roundType !== 'wheel' && !round.phaseData?.chosen;

// Quanto tempo fica o quadro do Reflexo: se a fase tiver prazo, reparte-o.
const recapMs = (round) => Math.min(RECAP_MS, round.durationMs ? round.durationMs * 0.55 : RECAP_MS);

const betweenRounds = ({ game, round }) => game?.phase === 'intermission' || (!!game && game.phase !== 'lobby' && !round);

// Instantes (ms desde o início da fase) em que a cena muda de passo.
export function beatsFor({ game, round, gameResult }) {
  if (gameResult || game?.phase === 'ended') return [];
  if (betweenRounds({ game, round })) return [CLIMB_MS];
  if (round?.phase === Phase.CATEGORY_PICK) return drawsChooser(round) ? [LOTTERY_MS] : [0];
  if (round?.phase === Phase.SCOREBOARD) {
    return round.phaseData?.recap?.length ? [recapMs(round), recapMs(round) + CLIMB_MS] : [0, CLIMB_MS];
  }
  return [];
}

// `beat` = quantos dos instantes de beatsFor já passaram.
export function direct({ game, round, gameResult, beat = 0 }) {
  const finale = round?.phase === Phase.SCOREBOARD && round.phaseData?.isFinale;
  if (gameResult || game?.phase === 'ended' || finale) {
    const winnerId = gameResult?.winner?.teamId ?? round?.phaseData?.winner?.teamId ?? null;
    // a ronda que acabou o jogo pode coroar o vencedor no seu próprio palco
    const endedBy = finale ? round.roundType : gameResult?.endedBy;
    const victoryShot = stageFor(endedBy)?.victoryShot;
    return { ...IDLE, scene: 'victory', stageType: victoryShot ? endedBy : null, shot: victoryShot, lighting: 'celebrate', mood: 'celebrate', talkMs: 5000, focusTeamId: winnerId };
  }
  // entre rondas (e no instante em que a ronda já acabou e o sync ainda vem a caminho)
  if (betweenRounds({ game, round })) {
    return { ...IDLE, scene: 'intermission', climbed: beat >= 1, lighting: 'standings', mood: beat >= 1 ? 'celebrate' : 'taunt', moodAfter: 'taunt', talkMs: 5000 };
  }
  if (!game || game.phase === 'lobby' || !round) {
    return { ...IDLE, scene: 'lobby', wallTitle: true, shot: 'lobby', lighting: 'lobby', talkMs: 2500 };
  }

  const data = round.phaseData || {};
  switch (round.phase) {
    case Phase.INTRO:
      return { ...IDLE, scene: 'intro', shot: 'host', lighting: 'intro', mood: 'intro', talkMs: 9000 };
    case Phase.COUNTDOWN:
      return { ...IDLE, scene: 'countdown', shot: 'countdown', lighting: 'countdown', mood: 'asking', talkMs: 1200 };
    case Phase.CATEGORY_PICK: {
      if (data.chosen) return { ...IDLE, scene: 'category', landed: true, lighting: 'correct', mood: 'correct', focusTeamId: data.chooserTeamId, talkMs: 2000 };
      const landed = beat >= 1;
      return {
        ...IDLE, scene: 'category', landed, lighting: landed ? 'intro' : 'countdown', mood: landed ? 'asking' : 'taunt', moodAfter: 'thinking',
        gaze: TOWARDS_BOARD, focusTeamId: landed ? data.chooserTeamId : null, talkMs: 3500,
      };
    }
    case Phase.STAKE_PICK:
      return { ...IDLE, scene: 'stakes', lighting: 'intro', mood: 'asking', moodAfter: 'taunt', talkMs: 3500 };
    case Phase.STEAL_PICK: {
      const { done } = data;
      return {
        ...IDLE, scene: 'steal', lighting: done ? (done.skipped ? 'dim' : 'celebrate') : 'countdown',
        mood: !done ? 'thinking' : done.skipped ? 'wrong' : 'correct', focusTeamId: done?.victimId || data.thiefTeamId, talkMs: 3000,
      };
    }
    case Phase.SCOREBOARD:
      if (data.recap?.length && beat < 1) return { ...IDLE, scene: 'recap', lighting: 'standings', mood: 'intro', moodAfter: 'taunt', gaze: TOWARDS_BOARD, talkMs: 4000 };
      return { ...IDLE, scene: 'scoreboard', climbed: beat >= 2, lighting: 'standings', mood: beat >= 2 ? 'celebrate' : 'intro', moodAfter: 'idle', talkMs: 5000 };
    case Phase.QUESTION:
    case Phase.REVEAL: {
      if (!PODIUM_ROUNDS.has(round.roundType)) break;
      return round.phase === Phase.REVEAL
        ? { ...IDLE, scene: 'question', shot: 'question', talkMs: 2500, ...directReveal(round) }
        : { ...IDLE, scene: 'question', shot: 'question', lighting: 'tense', mood: 'asking', moodAfter: 'thinking', talkMs: Math.min(9000, 1500 + (data.question?.text?.length || 0) * 45) };
    }
    default:
  }

  // rondas com palco 3D próprio: tudo o que não é fase comum passa-se lá
  const stage = stageFor(round.roundType);
  if (stage) return { ...IDLE, scene: 'stage', stageType: round.roundType, shot: 'wide', lighting: 'tense', ...stage.direct(round) };

  // rede de segurança para uma ronda nova ainda sem palco
  const reveal = round.phase === Phase.REVEAL ? directReveal(round) : null;
  return {
    ...IDLE,
    scene: 'fallback',
    shot: 'fallback',
    lighting: 'dim',
    mood: reveal?.mood ?? (round.phase === Phase.QUESTION ? 'thinking' : 'idle'),
    gaze: TOWARDS_PANEL,
  };
}

// Estado de cada pódio: { status, label?, delta? } com
// status ∈ idle | answered | correct | wrong | missed | buzzed | queued | locked | focus | out
export function podiumStates({ round, gameResult, teams, answeredTeamIds, buzzQueue, drain }) {
  const data = round?.phaseData;
  const perTeam = round?.phase === Phase.REVEAL ? data?.perTeam : null;
  const queueState = round?.phase === Phase.QUESTION ? buzzQueue || data?.queueState : null;
  const eliminated = round?.roundType === 'finalCountdown' ? drain?.eliminatedAll || [] : [];
  const focus = round ? spotlightTeam(data) : gameResult?.winner?.teamId;

  const stateOf = (id) => {
    const mine = perTeam?.find((p) => p.teamId === id);
    if (mine) return { status: mine.correct ? 'correct' : mine.answered ? 'wrong' : 'missed', delta: mine.delta || 0 };
    if (eliminated.includes(id)) return { status: 'out' };
    if (queueState) {
      if (queueState.activeTeamId === id) return { status: 'buzzed' };
      const queued = queueState.queue?.find((q) => q.teamId === id);
      if (queued) return { status: 'queued', label: String(queued.position) };
      if (queueState.lockedOut?.includes(id)) return { status: 'locked' };
      return { status: 'idle' };
    }
    if (round && (answeredTeamIds.includes(id) || data?.stakedTeamIds?.includes(id))) return { status: 'answered' };
    // na escolha de tema e no roubo o destaque é dado pela marcação em palco
    if (round?.phase === Phase.CATEGORY_PICK || round?.phase === Phase.STEAL_PICK) return { status: 'idle' };
    return { status: focus === id ? 'focus' : 'idle' };
  };
  return Object.fromEntries(teams.map((team) => [team.teamId, stateOf(team.teamId)]));
}

// Uma fala dura `ms` a partir do momento em que `key` muda. Conduz os humores
// (a pose de quem apresenta, e depois a de quem espera) e, sem voz, também a boca.
function useTimedLine(key, ms) {
  const [doneKey, setDoneKey] = useState(null);
  useEffect(() => {
    if (!ms) return undefined;
    const id = setTimeout(() => setDoneKey(key), ms);
    return () => clearTimeout(id);
  }, [key, ms]);
  return ms > 0 && doneKey !== key;
}

// Não vai haver voz: som por desbloquear, apresentador calado, ou outra língua
// (só há falas em português). Aí a boca mexe por tempo, para não parecer parado.
const FLAP_MS = 2500;
const isMute = () => !soundManager.enabled || !soundManager.prefs.voice || getLang() !== 'pt';

// Conta os instantes que já passaram desde o início da fase (relógio do servidor).
function useBeats(key, round, marks, paused) {
  const [state, setState] = useState({ key: null, count: 0 });
  const list = marks.join(',');
  useEffect(() => {
    if (paused) return undefined; // ao retomar recontam-se os instantes que faltam
    const elapsed = round ? phaseElapsedMs(round) : 0;
    const ids = (list ? list.split(',').map(Number) : []).map((mark, i) =>
      setTimeout(() => setState((prev) => ({ key, count: prev.key === key ? Math.max(prev.count, i + 1) : i + 1 })), Math.max(0, mark - elapsed))
    );
    return () => ids.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a chave já traz o phaseId da ronda
  }, [key, list, paused]);
  return state.key === key ? state.count : 0;
}

// Pontos com que cada equipa ENTROU na ronda: é daí que a classificação conta e
// se reordena. Fica em sessionStorage para sobreviver a um reload da TV.
const BASELINE = 'quiz.tv.roundStart';
function readBaseline() {
  try {
    return JSON.parse(sessionStorage.getItem(BASELINE));
  } catch {
    return null;
  }
}
function useRoundBaseline(round, teams) {
  const [baseline, setBaseline] = useState(readBaseline);
  if (round?.phase === Phase.INTRO && baseline?.phaseId !== round.phaseId) {
    setBaseline({ phaseId: round.phaseId, roundType: round.roundType, scores: Object.fromEntries(teams.map((team) => [team.teamId, team.score])) });
  }
  useEffect(() => {
    try {
      if (baseline) sessionStorage.setItem(BASELINE, JSON.stringify(baseline));
    } catch {
      // sem armazenamento: um reload a meio perde só a animação de ganhos
    }
  }, [baseline]);
  return baseline;
}

const byScore = (teams, scores) => [...teams].sort((a, b) => scores[b.teamId] - scores[a.teamId]).map((team) => team.teamId);

// Números, alturas e lugares das cenas de classificação. scoreboard: ordem de
// antes da ronda, pontos a contar; intermission: as equipas trocam de lugar.
export function standingsFor({ cue, teams, before, gameResult }) {
  if (!['scoreboard', 'intermission', 'victory'].includes(cue.scene)) return null;
  const final = cue.scene === 'victory' ? Object.fromEntries((gameResult?.finalLeaderboard || []).map((entry) => [entry.teamId, entry.score])) : {};
  const after = Object.fromEntries(teams.map((team) => [team.teamId, final[team.teamId] ?? team.score]));
  const old = Object.fromEntries(teams.map((team) => [team.teamId, before?.[team.teamId] ?? after[team.teamId]]));
  const counting = cue.scene === 'scoreboard' && !cue.climbed;
  const scores = counting ? old : after;
  const reordered = cue.scene === 'victory' || (cue.scene === 'intermission' && cue.climbed);
  const order = reordered && cue.scene === 'victory' && gameResult?.finalLeaderboard
    ? gameResult.finalLeaderboard.map((entry) => entry.teamId).filter((id) => id in after)
    : byScore(teams, reordered ? after : old);
  // na finale podem acabar todos a zero: quem ganhou é o servidor que diz
  const champion = cue.scene === 'victory' ? cue.focusTeamId : null;
  if (order.includes(champion)) order.unshift(...order.splice(order.indexOf(champion), 1));
  for (const team of teams) if (!order.includes(team.teamId)) order.push(team.teamId);
  const top = Math.max(1, ...Object.values(after), ...Object.values(old));
  // antes de haver ordem nova não se mostram lugares: são eles o suspense
  const ranks = reordered
    ? Object.fromEntries(order.map((id) => [id, id === champion ? 1 : 1 + order.filter((other) => other === champion || after[other] > after[id]).length]))
    : {};
  const podium = [1, 0.62, 0.4];
  const rises = Object.fromEntries(
    order.map((id) => [id, cue.scene === 'victory' ? podium[ranks[id] - 1] ?? 0.12 : counting && !before ? 0 : Math.max(0, scores[id]) / top])
  );
  const gains = cue.scene === 'scoreboard' && cue.climbed && before
    ? Object.fromEntries(teams.map((team) => [team.teamId, after[team.teamId] - old[team.teamId]]))
    : {};
  const leaders = order.filter((id) => ranks[id] === 1);
  const leaderId = cue.scene === 'victory' ? cue.focusTeamId : leaders.length === 1 && after[leaders[0]] > 0 ? leaders[0] : null;
  return { order, scores, rises, ranks, gains, leaderId, oldLeaderId: byScore(teams, old)[0] };
}

export function useShowDirector({ game, round, gameResult }) {
  const teams = useStore((s) => s.teams);
  const summary = useStore((s) => s.lastRoundSummary);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const buzzQueue = useStore((s) => s.buzzQueue);
  const drain = useStore((s) => s.drain);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const baseline = useRoundBaseline(round, teams);

  const phaseKey = `${game?.phase}-${round?.phaseId ?? summary?.roundType ?? ''}-${gameResult ? 'fim' : ''}`;
  const beat = useBeats(phaseKey, round, beatsFor({ game, round, gameResult }), !!game?.paused);
  const cue = useMemo(() => direct({ game, round, gameResult, beat }), [game, round, gameResult, beat]);
  const podiums = useMemo(
    () => podiumStates({ round, gameResult, teams, answeredTeamIds, buzzQueue, drain }),
    [round, gameResult, teams, answeredTeamIds, buzzQueue, drain]
  );

  const cueKey = `${cue.scene}-${round?.roundType}-${round?.phase}-${round?.questionNumber}-${beat}-${!!round?.phaseData?.done}`;
  const delivering = useTimedLine(cueKey, cue.talkMs) && !game?.paused;
  const flapping = useTimedLine(`boca-${cueKey}`, Math.min(cue.talkMs, FLAP_MS)) && !game?.paused;
  const speaking = useHostSpeaking();
  const talking = speaking || (flapping && isMute());

  const question = cue.scene === 'question' ? round.phaseData?.question || lastQuestion : null;
  const visualMedia = !!question?.media && question.media.type !== 'audio';
  // o apresentador olha para quem tem o buzz (ou para a equipa em destaque)
  const buzzedId = teams.find((team) => podiums[team.teamId]?.status === 'buzzed')?.teamId;

  const standings = useMemo(() => {
    const roundType = round?.roundType ?? summary?.roundType;
    return standingsFor({ cue, teams, before: baseline?.roundType === roundType ? baseline?.scores : null, gameResult });
  }, [cue, teams, baseline, round?.roundType, summary, gameResult]);

  const data = round?.phaseData;
  // cofres das Apostas: também na pergunta e no reveal, se não houver imagem a ocupar o ecrã
  const safes = cue.scene === 'stakes' || (cue.scene === 'question' && round.roundType === 'highStakes' && !visualMedia);
  const plan = useMemo(
    () => formation(cue.scene, { teams, order: standings?.order || [], landed: cue.landed, chooserId: data?.chooserTeamId, thiefId: data?.thiefTeamId }),
    [cue, teams, standings, data]
  );

  // humores próprios da cena por cima do estado do pódio
  const slots = useMemo(() => {
    const moods = {};
    if (cue.scene === 'category' && cue.landed) moods[data?.chooserTeamId] = data?.chosen ? 'win' : 'buzz';
    if (cue.scene === 'steal') {
      moods[data?.thiefTeamId] = data?.done && !data.done.skipped ? 'win' : 'answered';
      if (data?.done?.victimId) moods[data.done.victimId] = 'wrong';
    }
    // na classificação só dança quem vai em primeiro, e só depois de se saber quem é
    if (standings && (cue.climbed || cue.scene === 'victory')) {
      Object.assign(moods, standingsMoods({
        scores: standings.scores,
        gains: cue.scene === 'scoreboard' ? standings.gains : null,
        champion: cue.scene === 'victory' ? cue.focusTeamId : null,
      }));
    }
    return Object.fromEntries(Object.entries(plan.slots).map(([id, slot]) => [id, moods[id] ? { ...slot, mood: moods[id] } : slot]));
  }, [cue, plan, standings, data]);

  let shot = plan.shot || cue.shot;
  if (visualMedia) shot = 'questionMedia';
  else if (safes && cue.scene === 'question') shot = 'questionStakes';
  if (cue.stageType) shot = cue.shot;

  return {
    ...cue,
    beat,
    shot,
    // em pausa o apresentador espera, calmo
    mood: game?.paused ? 'idle' : cue.moodAfter && !delivering ? cue.moodAfter : cue.mood,
    talking,
    podiums,
    slots,
    host: plan.host,
    standings,
    safes,
    line: hostLine({ cue, round, teams, game, gameResult, standings }),
    focusTeamId: buzzedId ?? cue.focusTeamId,
    finale: cue.scene === 'victory' ? (cue.focusTeamId ? 'winner' : 'draw') : undefined,
  };
}
