import { useEffect, useMemo, useState } from 'react';
import { Phase } from '../net/protocol';
import { useStore } from '../state/store';
import { stageFor } from './rounds';

// ── O realizador ──────────────────────────────────────────────────────
// ÚNICO sítio que traduz estado do jogo em apresentação: que HUD mostrar, que
// plano de câmara, humor do apresentador, luzes, ecrã LED e estado dos pódios.
// Os componentes 3D só obedecem.

// Rondas cuja pergunta/reveal é a clássica "4 respostas" → HUD nativo.
// O resto usa a cena 2D num painel sobre o estúdio (scene: 'fallback').
const NATIVE_QUESTION_ROUNDS = new Set(['fastFinger', 'pointThief', 'highStakes']);

// gaze: para onde olha o apresentador quando nenhuma equipa está em foco (null = público)
// wallTitle: nome da ronda/jogo na parede LED (só quando nenhum painel o tapa)
const IDLE = { mood: 'idle', talkMs: 0, focusTeamId: null, gaze: null, wallTitle: false };
const TOWARDS_PANEL = [5, 1.9, 5];

function directReveal(round) {
  const perTeam = round.phaseData?.perTeam || [];
  if (perTeam.some((p) => p.correct)) return { mood: 'correct', lighting: 'correct' };
  return { mood: perTeam.some((p) => p.answered) ? 'wrong' : 'taunt', lighting: 'wrong' };
}

// Equipa em destaque nas fases das rondas ainda não portadas.
const spotlightTeam = (data) =>
  data?.holderTeamId || data?.thiefTeamId || data?.chooserTeamId || data?.currentTeamId ||
  data?.spinnerTeamId || data?.throwerTeamId || null;

export function direct({ game, round, gameResult }) {
  const finale = round?.phase === Phase.SCOREBOARD && round.phaseData?.isFinale;
  if (gameResult || game?.phase === 'ended' || finale) {
    const winnerId = gameResult?.winner?.teamId ?? null;
    // a ronda que acabou o jogo pode coroar o vencedor no seu próprio palco
    const endedBy = finale ? round.roundType : gameResult?.endedBy;
    const victoryShot = stageFor(endedBy)?.victoryShot;
    return { ...IDLE, scene: 'victory', stageType: victoryShot ? endedBy : null, shot: victoryShot || 'winner', lighting: 'celebrate', mood: 'celebrate', talkMs: 5000, focusTeamId: winnerId };
  }
  if (game?.phase === 'intermission') {
    return { ...IDLE, scene: 'intermission', shot: 'podiums', lighting: 'standings', mood: 'taunt', talkMs: 4000 };
  }
  if (!game || game.phase === 'lobby' || !round) {
    return { ...IDLE, scene: 'lobby', wallTitle: true, shot: 'lobby', lighting: 'lobby' };
  }

  switch (round.phase) {
    case Phase.INTRO:
      return { ...IDLE, scene: 'intro', shot: 'host', lighting: 'intro', mood: 'intro', talkMs: 9000 };
    case Phase.COUNTDOWN:
      return { ...IDLE, scene: 'countdown', shot: 'screen', lighting: 'countdown', mood: 'idle' };
    case Phase.SCOREBOARD:
      // o Reflexo traz um recap próprio que só existe na cena 2D
      if (round.phaseData?.recap?.length) break;
      return { ...IDLE, scene: 'scoreboard', shot: 'podiums', lighting: 'standings', mood: 'celebrate', talkMs: 4000 };
    case Phase.QUESTION:
    case Phase.REVEAL: {
      if (!NATIVE_QUESTION_ROUNDS.has(round.roundType)) break;
      return round.phase === Phase.REVEAL
        ? { ...IDLE, scene: 'question', shot: 'question', talkMs: 2500, ...directReveal(round) }
        : { ...IDLE, scene: 'question', shot: 'question', lighting: 'tense', mood: 'asking', moodAfter: 'thinking', talkMs: Math.min(9000, 1500 + (round.phaseData?.question?.text?.length || 0) * 45) };
    }
    default:
  }

  // rondas com palco 3D próprio: tudo o que não é fase comum passa-se lá
  const stage = round.phase === Phase.CATEGORY_PICK || round.phase === Phase.SCOREBOARD ? null : stageFor(round.roundType);
  if (stage) return { ...IDLE, scene: 'stage', stageType: round.roundType, shot: 'wide', lighting: 'tense', ...stage.direct(round) };

  // fases/rondas ainda não portadas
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
    return { status: focus === id ? 'focus' : 'idle' };
  };
  return Object.fromEntries(teams.map((team) => [team.teamId, stateOf(team.teamId)]));
}

// Fala durante `ms` a partir do momento em que `key` muda.
function useTalking(key, ms) {
  const [doneKey, setDoneKey] = useState(null);
  useEffect(() => {
    if (!ms) return undefined;
    const id = setTimeout(() => setDoneKey(key), ms);
    return () => clearTimeout(id);
  }, [key, ms]);
  return ms > 0 && doneKey !== key;
}

export function useShowDirector({ game, round, gameResult }) {
  const teams = useStore((s) => s.teams);
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const buzzQueue = useStore((s) => s.buzzQueue);
  const drain = useStore((s) => s.drain);
  const lastQuestion = useStore((s) => s.lastQuestion);

  const cue = useMemo(() => direct({ game, round, gameResult }), [game, round, gameResult]);
  const podiums = useMemo(
    () => podiumStates({ round, gameResult, teams, answeredTeamIds, buzzQueue, drain }),
    [round, gameResult, teams, answeredTeamIds, buzzQueue, drain]
  );

  const cueKey = `${cue.scene}-${round?.roundType}-${round?.phase}-${round?.questionNumber}`;
  const talking = useTalking(cueKey, cue.talkMs) && !game?.paused;

  const question = cue.scene === 'question' ? round.phaseData?.question || lastQuestion : null;
  const visualMedia = question?.media && question.media.type !== 'audio';
  // o apresentador olha para quem tem o buzz (ou para a equipa em destaque)
  const buzzedId = teams.find((team) => podiums[team.teamId]?.status === 'buzzed')?.teamId;

  return {
    ...cue,
    shot: visualMedia ? 'questionMedia' : cue.shot,
    mood: cue.moodAfter && !talking ? cue.moodAfter : cue.mood,
    talking,
    podiums,
    focusTeamId: buzzedId ?? cue.focusTeamId,
    risers: ['scoreboard', 'intermission', 'victory'].includes(cue.scene),
  };
}
