import { useEffect } from 'react';
import { socket } from '../net/socket';
import { S2C, Phase } from '../net/protocol';
import { soundManager } from './SoundManager';
import { createPausableTimers } from './pausableTimers';
import { useStore } from '../state/store';

// Música de fundo de cada cena. null = silêncio: perguntas com som/vídeo, a
// música de anúncio (INTRO), o 3…2…1 e quem está a descrever em voz alta.

export function bedFor({ game, round, gameResult, lastQuestion }) {
  if (!game || game.paused || gameResult || game.phase === 'ended') return null;
  if (!round) return 'fundo-lobby';
  if ([Phase.INTRO, Phase.COUNTDOWN, Phase.MEDIA].includes(round.phase)) return null;
  // no finale a música da vitória entra logo a seguir
  if (round.phase === Phase.SCOREBOARD) return round.phaseData?.isFinale ? null : 'fundo-lobby';
  if (round.roundType === 'interprete' && round.phase === Phase.QUESTION) return null;
  if ([Phase.QUESTION, Phase.REVEAL].includes(round.phase)) {
    const media = (round.phaseData?.question || lastQuestion)?.media;
    if (media && media.type !== 'image') return null; // no REVEAL o clip volta a tocar
  }
  return `fundo-${round.roundType}`; // cada ronda tem a sua
}

const CHAO_FALL_MS = 2300; // DROP_AT em display3d/rounds/chaoCai/Stage.jsx

const bellOf = (teamId) => {
  const team = useStore.getState().teams.find((t) => t.teamId === teamId);
  if (team) soundManager.playBell(team.colorId);
};

// Liga os eventos do servidor aos cues sonoros. Só o Display chama isto.
// Ouve diretamente o socket (não a store) para não perder eventos transientes.
export function useSoundCues() {
  useEffect(() => {
    let inBuzzQueue = new Set(); // quem já carregou nesta pergunta (Ladrão de Pontos)
    let zoomBuzzer = null; // quem parou a imagem (O Que É Isto?)
    let lockedOut = 0; // quantos já erraram nesta pergunta
    let duelItem = 0;
    // quem erra com 0 pontos não gera score:applied: o erro ouve-se por aqui
    const onLockedOut = (list) => {
      if (list.length > lockedOut) soundManager.play('wrong');
      lockedOut = list.length;
    };
    const later = createPausableTimers(); // efeitos à espera da animação; morrem com a fase
    const after = (ms, cue) => later.set(() => soundManager.play(cue), ms);

    // Nas rondas em que a TV encena o resultado, o som não o pode denunciar antes.
    const stagedReveal = ({ roundType, phaseData: d }) => {
      const some = (test) => (d.perTeam || []).some(test);
      if (roundType === 'chaoCai') {
        if (some((p) => p.fell)) after(CHAO_FALL_MS, 'fall');
        if (some((p) => p.inWave && p.correct)) after(CHAO_FALL_MS + 900, 'correct');
      } else if (roundType === 'salto') {
        const end = d.revealMs || 0;
        if (some((p) => p.over)) after(end * 0.8, 'fall');
        if (some((p) => p.correct)) after(end * 0.95, 'correct');
      }
    };

    const onAnswered = ({ teamId }) => bellOf(teamId);
    const onBuzzQueue = ({ queue, activeTeamId, lockedOut: out }) => {
      onLockedOut(out);
      const now = [...queue.map((e) => e.teamId), activeTeamId].filter(Boolean);
      // a fila também é reenviada quando a vez passa: só toca quem é NOVO nela
      now.filter((id) => !inBuzzQueue.has(id)).forEach(bellOf);
      now.forEach((id) => inBuzzQueue.add(id));
    };
    const onScore = ({ teamId, delta, reason }) => {
      if (/^(chaoCai|salto):/.test(reason)) return; // ver stagedReveal
      // no Reflexo carregar É responder: não há outro evento com quem carregou
      if (reason.startsWith('reflex:')) bellOf(teamId);
      // o dreno da Contagem Final aplica pontos a cada segundo por equipa —
      // sem este filtro o cue "wrong" tocava sem parar (o tal som forte)
      if (reason === 'contagem:dreno') return;
      // a explosão já tem cue próprio — sem isto tocavam 'wrong' e 'explosion'
      // um em cima do outro
      if (reason === 'bomb:explosao') return;
      soundManager.play(delta >= 0 ? 'correct' : 'wrong');
    };
    const onPhase = (payload) => {
      const { phase, roundType, phaseData } = payload;
      later.clear();
      if (phase === Phase.QUESTION) inBuzzQueue = new Set();
      if (roundType === 'pointThief') lockedOut = 0;
      if (roundType === 'oQueEIsto') {
        onLockedOut(phaseData.lockedOut || []);
        const buzzer = phaseData.activeTeamId || null;
        if (buzzer && buzzer !== zoomBuzzer) bellOf(buzzer);
        zoomBuzzer = buzzer;
      }
      if (phase === Phase.DUEL) {
        const { itemNumber, last } = phaseData.duel;
        // a fase repete-se a cada resposta; o 1.º item ainda não tem `last`
        if (last && itemNumber !== duelItem) soundManager.play(last.correct ? 'correct' : 'wrong');
        duelItem = itemNumber;
      }
      if (phase === Phase.REVEAL && phaseData.result?.tilesWon) soundManager.play('eliminated');
      if (phase === Phase.REVEAL) stagedReveal(payload);
      // a música do anúncio só vive no INTRO — fade-out ao avançar (3…2…1 limpo)
      if (phase !== Phase.INTRO) soundManager.stopMusic();
      if (phase === Phase.REVEAL) soundManager.play('reveal');
      if (phase === Phase.WHEEL) soundManager.play('wheel');
    };
    const onRoundStarted = ({ type }) => {
      // música própria da ronda se existir; senão o sting genérico
      if (!soundManager.playMusic(`round-${type}`, { loop: true })) soundManager.play('roundStart');
    };
    const onExploded = () => soundManager.play('explosion');
    const onBombPassed = () => soundManager.play('bombPass');
    const onSteal = () => soundManager.play('steal');
    const onGameEnded = () => {
      if (!soundManager.playMusic('victory')) soundManager.play('victory');
    };
    const onPaused = ({ paused }) => {
      if (paused) later.pause();
      else later.resume();
      soundManager.pauseMusic(paused);
    };
    // ronda terminada à força / reinício
    const onStop = () => {
      later.clear();
      later.resume(); // reiniciar em pausa não manda game:paused
      soundManager.stopMusic();
    };
    const onDrain = ({ eliminated, silent }) => {
      if (silent) return; // emit só para bloquear a torre (jogador respondeu) — sem som
      if (eliminated && eliminated.length) soundManager.play('eliminated');
      else soundManager.play('drain'); // pulso discreto do dreno (1×/s)
    };
    const onDartHit = ({ eliminated }) => soundManager.play(eliminated ? 'eliminated' : 'buzz');

    socket.on(S2C.SCORE, onScore);
    socket.on(S2C.PHASE, onPhase);
    socket.on(S2C.ROUND_STARTED, onRoundStarted);
    socket.on(S2C.BOMB_EXPLODED, onExploded);
    socket.on(S2C.BOMB_PASSED, onBombPassed);
    socket.on(S2C.STEAL_DONE, onSteal);
    socket.on(S2C.GAME_ENDED, onGameEnded);
    socket.on(S2C.DRAIN_TICK, onDrain);
    socket.on(S2C.ANSWERED, onAnswered);
    socket.on(S2C.BUZZ_QUEUE, onBuzzQueue);
    socket.on(S2C.GAME_PAUSED, onPaused);
    socket.on(S2C.ROUND_ENDED, onStop);
    socket.on(S2C.GAME_RESET, onStop);
    socket.on(S2C.DART_HIT, onDartHit);

    return () => {
      later.clear();
      socket.off(S2C.SCORE, onScore);
      socket.off(S2C.PHASE, onPhase);
      socket.off(S2C.ROUND_STARTED, onRoundStarted);
      socket.off(S2C.BOMB_EXPLODED, onExploded);
      socket.off(S2C.BOMB_PASSED, onBombPassed);
      socket.off(S2C.STEAL_DONE, onSteal);
      socket.off(S2C.GAME_ENDED, onGameEnded);
      socket.off(S2C.DRAIN_TICK, onDrain);
      socket.off(S2C.ANSWERED, onAnswered);
      socket.off(S2C.BUZZ_QUEUE, onBuzzQueue);
      socket.off(S2C.GAME_PAUSED, onPaused);
      socket.off(S2C.ROUND_ENDED, onStop);
      socket.off(S2C.GAME_RESET, onStop);
      socket.off(S2C.DART_HIT, onDartHit);
    };
  }, []);

  const bed = useStore(bedFor);
  useEffect(() => {
    soundManager.setBed(bed);
  }, [bed]);

  // tique nos últimos 5s de cada pergunta; na Bomba tica a pergunta INTEIRA
  // (é o rastilho que se ouve — a tensão é o ponto da ronda)
  const round = useStore((s) => s.round);
  useEffect(() => {
    if (!round?.deadline || ![Phase.QUESTION, Phase.DUEL].includes(round.phase)) return undefined;
    const isBomb = round.roundType === 'bomb';
    let lastSecond = null;
    const id = setInterval(() => {
      const { clockOffset: offset, game } = useStore.getState();
      if (game?.paused) return;
      const remaining = round.deadline - (Date.now() + offset);
      const sec = Math.ceil(remaining / 1000);
      if (sec !== lastSecond && (sec <= 5 || isBomb) && sec > 0) {
        lastSecond = sec;
        soundManager.play(sec <= 3 ? 'tickUrgent' : 'tick');
      }
    }, 200);
    return () => clearInterval(id);
  }, [round?.deadline, round?.phase, round?.roundType]);
}
