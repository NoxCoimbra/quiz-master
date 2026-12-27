import { useEffect } from 'react';
import { socket } from '../net/socket';
import { S2C, Phase } from '../net/protocol';
import { soundManager } from './SoundManager';
import { useStore } from '../state/store';

// Música de fundo de cada cena. null = silêncio: perguntas com som/vídeo, a
// música de anúncio (INTRO), o 3…2…1 e quem está a descrever em voz alta.
const TENSE_ROUNDS = ['bomb', 'dart', 'reflex', 'streak', 'finalCountdown'];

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
  return TENSE_ROUNDS.includes(round.roundType) ? 'fundo-tensao' : 'fundo-pergunta';
}

const bellOf = (teamId) => {
  const team = useStore.getState().teams.find((t) => t.teamId === teamId);
  if (team) soundManager.playBell(team.colorId);
};

// Liga os eventos do servidor aos cues sonoros. Só o Display chama isto.
// Ouve diretamente o socket (não a store) para não perder eventos transientes.
export function useSoundCues() {
  useEffect(() => {
    let inBuzzQueue = new Set(); // quem já carregou nesta pergunta (Botão Vermelho)

    const onAnswered = ({ teamId }) => bellOf(teamId);
    const onBuzzQueue = ({ queue, activeTeamId }) => {
      const now = [...queue.map((e) => e.teamId), activeTeamId].filter(Boolean);
      // a fila também é reenviada quando a vez passa: só toca quem é NOVO nela
      now.filter((id) => !inBuzzQueue.has(id)).forEach(bellOf);
      now.forEach((id) => inBuzzQueue.add(id));
    };
    const onScore = ({ teamId, delta, reason }) => {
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
    const onPhase = ({ phase }) => {
      if (phase === Phase.QUESTION) inBuzzQueue = new Set();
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
    const onPaused = ({ paused }) => soundManager.pauseMusic(paused);
    const onStop = () => soundManager.stopMusic(); // ronda terminada à força / reinício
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
    if (!round?.deadline || round.phase !== Phase.QUESTION) return undefined;
    const isBomb = round.roundType === 'bomb';
    let lastSecond = null;
    const id = setInterval(() => {
      const offset = useStore.getState().clockOffset;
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
