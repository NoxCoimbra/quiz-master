import { useEffect, useMemo, useState } from 'react';
import { Phase } from '../net/protocol';
import { getLang } from '../i18n';
import { soundManager } from '../sound/SoundManager';
import { useHostCue, useHostSpeaking } from '../sound/useHostSpeaking';
import { useStore } from '../state/store';
import { formation } from './formation';
import { hostLine } from './hostLines';
import { standingsMoods } from './players/moods';
import { stageFor } from './rounds';
import { RECAP_MS, boardAt, cueAt, placeOf, planClimb, planRace } from './standings';
import { baselineScores, readBaseline, saveBaseline } from '../state/roundBaseline';
import { phaseElapsedMs } from '../state/stageClock';
import { winnersOf } from '../state/winners';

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

const betweenRounds = ({ game, round }) => game?.phase === 'intermission' || (!!game && game.phase !== 'lobby' && !round);

// Instantes (ms desde o início da fase) em que a cena muda de passo.
// `plan` = encenação dos pontos (standings.js), quando a há.
export function beatsFor({ game, round, gameResult, plan }) {
  if (gameResult || game?.phase === 'ended') return [];
  if (plan) return plan.marks;
  if (round?.phase === Phase.CATEGORY_PICK) return drawsChooser(round) ? [LOTTERY_MS] : [0];
  return [];
}

// `beat` = quantos dos instantes de beatsFor já passaram; `spoken` = deixa da
// classificação que o apresentador está mesmo a dizer (o balão segue a voz).
export function direct({ game, round, gameResult, beat = 0, plan = null, spoken = null }) {
  const ms = plan?.marks[beat - 1] ?? 0;
  const said = plan && cueAt(plan, ms, spoken);
  const presenting = { ms, said, lighting: 'standings', mood: said?.revealed ? 'celebrate' : 'intro', moodAfter: 'idle', talkMs: 5000, focusTeamId: said?.revealed ? said.teamIds[0] ?? null : null };
  const finale = round?.phase === Phase.SCOREBOARD && round.phaseData?.isFinale;
  if (gameResult || game?.phase === 'ended' || finale) {
    const winnerIds = winnersOf(gameResult || round?.phaseData).map((team) => team.teamId);
    // a ronda que acabou o jogo pode coroar o vencedor no seu próprio palco
    const endedBy = finale ? round.roundType : gameResult?.endedBy;
    const victoryShot = stageFor(endedBy)?.victoryShot;
    return { ...IDLE, scene: 'victory', stageType: victoryShot ? endedBy : null, shot: victoryShot, lighting: 'celebrate', mood: 'celebrate', talkMs: 5000, winnerIds, focusTeamId: winnerIds.length === 1 ? winnerIds[0] : null };
  }
  // entre rondas (e no instante em que a ronda já acabou e o sync ainda vem a caminho)
  if (betweenRounds({ game, round })) {
    return { ...IDLE, ...presenting, scene: 'intermission' };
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
      if (data.recap?.length && ms < RECAP_MS) return { ...IDLE, scene: 'recap', lighting: 'standings', mood: 'intro', moodAfter: 'taunt', gaze: TOWARDS_BOARD, talkMs: 4000 };
      return { ...IDLE, ...presenting, scene: 'scoreboard' };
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
  const champion = winnersOf(gameResult)[0]?.teamId;
  const focus = round ? spotlightTeam(data) : champion;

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

function useRoundBaseline(round, teams) {
  const [baseline, setBaseline] = useState(readBaseline);
  if (round?.phase === Phase.INTRO && baseline?.phaseId !== round.phaseId) {
    setBaseline({ phaseId: round.phaseId, roundType: round.roundType, scores: Object.fromEntries(teams.map((team) => [team.teamId, team.score])) });
  }
  useEffect(() => saveBaseline(baseline), [baseline]);
  return baseline;
}

// A classificação entre rondas não é uma fase do servidor: dá-se-lhe uma, para contar
// o tempo pelo mesmo relógio (que pára na pausa). TV aberta a meio: já passou tudo.
const breaks = new WeakMap(); // resumo da ronda acabada → fase inventada
let breakNo = 0;
function breakPhase(summary) {
  if (!summary) return { phaseId: 'intervalo', startedAt: 1 };
  if (!breaks.has(summary)) breaks.set(summary, { phaseId: `intervalo-${++breakNo}` });
  return breaks.get(summary);
}

const scoresOf = (teams) => Object.fromEntries(teams.map((team) => [team.teamId, team.score]));

// Encenação dos pontos desta cena (standings.js), ou null se não é uma cena de pontos.
function planFor({ game, round, gameResult, teams, before }) {
  if (gameResult || !teams.length || game?.phase === 'ended') return null;
  const scores = { ids: teams.map((team) => team.teamId), before, after: scoresOf(teams) };
  if (betweenRounds({ game, round })) return planClimb(scores);
  if (round?.phase !== Phase.SCOREBOARD || round.phaseData?.isFinale) return null;
  return planRace({ ...scores, recap: !!round.phaseData?.recap?.length });
}

// O que os pódios mostram nas cenas de pontos: { order, ranks, leaderIds } e, por equipa,
// ou os traços do plano (`tracks`) ou valores parados (`scores`, `rises`).
export function standingsFor({ cue, plan, teams, gameResult }) {
  if (plan && ['scoreboard', 'intermission'].includes(cue.scene)) {
    return { ...boardAt(plan, cue.ms), tracks: plan.tracks };
  }
  if (cue.scene !== 'victory') return null;
  const final = Object.fromEntries((gameResult?.finalLeaderboard || []).map((entry) => [entry.teamId, entry.score]));
  const scores = Object.fromEntries(teams.map((team) => [team.teamId, final[team.teamId] ?? team.score]));
  // na finale podem acabar todos a zero: quem ganhou é o servidor que diz
  const won = (id) => cue.winnerIds.includes(id);
  const order = Object.keys(scores).sort((a, b) => won(b) - won(a) || scores[b] - scores[a]);
  const rest = order.filter((id) => !won(id));
  const ranks = Object.fromEntries(order.map((id) => [id, won(id) ? 1 : cue.winnerIds.length + placeOf(id, rest, scores)]));
  const podium = [1, 0.62, 0.4];
  return { order, scores, ranks, leaderIds: cue.winnerIds, rises: Object.fromEntries(order.map((id) => [id, podium[ranks[id] - 1] ?? 0.12])) };
}

// Humores nas cenas de pontos: só o primeiro lugar dança, e só depois de se saber quem é.
export function sceneMoods({ cue, plan, teams, standings }) {
  const { ids, leaderIds = [], climbing = [] } = { ids: teams.map((team) => team.teamId), ...standings };
  if (cue.scene === 'victory') {
    if (!leaderIds.length) return {};
    return Object.fromEntries(ids.map((id) => [id, leaderIds.includes(id) ? 'dance' : 'clap']));
  }
  if (cue.scene === 'intermission' && plan) {
    if (leaderIds.length) return standingsMoods({ scores: plan.after });
    return Object.fromEntries(ids.map((id) => [id, climbing.includes(id) && plan.after[id] > plan.old[id] ? 'correct' : 'idle']));
  }
  if (cue.scene !== 'scoreboard' || !plan) return {};
  const alone = plan.best.length < ids.length;
  return Object.fromEntries(ids.map((id) => {
    if (cue.ms < plan.landed[id]) return [id, 'idle'];
    if (plan.signed && plan.points[id] < 0) return [id, 'wrong'];
    return [id, plan.signed && alone && plan.best.includes(id) ? 'correct' : 'idle'];
  }));
}

export function useShowDirector({ game, round, gameResult }) {
  const teams = useStore((s) => s.teams);
  const summary = useStore((s) => s.lastRoundSummary);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const buzzQueue = useStore((s) => s.buzzQueue);
  const drain = useStore((s) => s.drain);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const baseline = useRoundBaseline(round, teams);

  const before = baselineScores(baseline, round?.roundType ?? summary?.roundType);
  const plan = useMemo(() => planFor({ game, round, gameResult, teams, before }), [game, round, gameResult, teams, before]);
  const clockRound = useMemo(() => round || breakPhase(summary), [round, summary]);
  const spoken = useHostCue();

  const phaseKey = `${game?.phase}-${clockRound.phaseId}-${gameResult ? 'fim' : ''}`;
  const beat = useBeats(phaseKey, clockRound, beatsFor({ game, round, gameResult, plan }), !!game?.paused);
  const cue = useMemo(() => direct({ game, round, gameResult, beat, plan, spoken }), [game, round, gameResult, beat, plan, spoken]);
  const podiums = useMemo(
    () => podiumStates({ round, gameResult, teams, answeredTeamIds, buzzQueue, drain }),
    [round, gameResult, teams, answeredTeamIds, buzzQueue, drain]
  );

  const cueKey = `${cue.scene}-${round?.roundType}-${round?.phase}-${round?.questionNumber}-${plan ? `${cue.said?.key}${cue.said?.revealed}` : beat}-${!!round?.phaseData?.done}`;
  const delivering = useTimedLine(cueKey, cue.talkMs) && !game?.paused;
  const flapping = useTimedLine(`boca-${cueKey}`, Math.min(cue.talkMs, FLAP_MS)) && !game?.paused;
  const speaking = useHostSpeaking();
  const talking = speaking || (flapping && isMute());

  const question = cue.scene === 'question' ? round.phaseData?.question || lastQuestion : null;
  const visualMedia = !!question?.media && question.media.type !== 'audio';
  // o apresentador olha para quem tem o buzz (ou para a equipa em destaque)
  const buzzedId = teams.find((team) => podiums[team.teamId]?.status === 'buzzed')?.teamId;

  const standings = useMemo(() => standingsFor({ cue, plan, teams, gameResult }), [cue, plan, teams, gameResult]);

  const data = round?.phaseData;
  // cofres das Apostas: também na pergunta e no reveal, se não houver imagem a ocupar o ecrã
  const safes = cue.scene === 'stakes' || (cue.scene === 'question' && round.roundType === 'highStakes' && !visualMedia);
  const stage = useMemo(
    () => formation(cue.scene, { teams, order: standings?.order || [], landed: cue.landed, chooserId: data?.chooserTeamId, thiefId: data?.thiefTeamId }),
    [cue, teams, standings, data]
  );

  // humores próprios da cena por cima do estado do pódio
  const slots = useMemo(() => {
    const moods = sceneMoods({ cue, plan, teams, standings });
    if (cue.scene === 'category' && cue.landed) moods[data?.chooserTeamId] = data?.chosen ? 'win' : 'buzz';
    if (cue.scene === 'steal') {
      moods[data?.thiefTeamId] = data?.done && !data.done.skipped ? 'win' : 'answered';
      if (data?.done?.victimId) moods[data.done.victimId] = 'wrong';
    }
    return Object.fromEntries(Object.entries(stage.slots).map(([id, slot]) => [id, moods[id] ? { ...slot, mood: moods[id] } : slot]));
  }, [cue, plan, stage, standings, teams, data]);

  let shot = stage.shot || cue.shot;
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
    host: stage.host,
    standings,
    clockRound,
    safes,
    line: hostLine({ cue, round, teams, game, gameResult, spoken }),
    focusTeamId: buzzedId ?? cue.focusTeamId,
    finale: cue.scene === 'victory' ? (cue.winnerIds.length ? 'winner' : 'draw') : undefined,
  };
}
