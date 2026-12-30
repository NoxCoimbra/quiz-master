import { useEffect } from 'react';
import { socket } from '../net/socket';
import { S2C, Phase } from '../net/protocol';
import { soundManager } from './SoundManager';
import { isStagedScore, stageCues } from './stageCues';
import { createPausableTimers } from './pausableTimers';
import { answeredMoment, createTeamSoundQueue, moveIn, soundFor } from './teamSounds';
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

// O clip de uma pergunta (MediaFrame) é o único <audio>/<video> dentro da página.
const clipPlaying = () => [...document.querySelectorAll('audio, video')].some((el) => !el.paused && !el.ended);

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
    const queue = createTeamSoundQueue({ play: ({ soundId, gain }) => soundManager.playTeamSound(soundId, gain) });
    let heard = new Set(); // equipas que já se ouviram nesta fase (respostas, apostas e votos)
    let lastMove = null;
    let drainQuestions = 0; // perguntas já feitas na Contagem Final
    const streaks = new Map(); // equipa -> respostas certas seguidas
    const teamSound = (teamId, moment, roundType = useStore.getState().round?.roundType) => {
      const team = useStore.getState().teams.find((t) => t.teamId === teamId);
      const what = team && soundFor(roundType, moment, { clip: clipPlaying(), talking: soundManager.speaking });
      if (!what) return;
      if (what.sound === 'neutral') soundManager.play('lockin');
      else queue.push({ soundId: team.soundId, gain: what.gain, buzz: moment === 'buzz' });
    };
    const later = createPausableTimers(); // efeitos à espera da animação; morrem com a fase

    const onAnswered = ({ teamId }) => {
      if (heard.has(teamId)) return; // cada equipa só se ouve uma vez por fase
      heard.add(teamId);
      teamSound(teamId, answeredMoment(useStore.getState().round?.phase));
    };
    const onBuzzQueue = ({ queue: waiting, activeTeamId, lockedOut: out }) => {
      onLockedOut(out);
      const now = [...waiting.map((e) => e.teamId), activeTeamId].filter(Boolean);
      // a fila também é reenviada quando a vez passa: só toca quem é NOVO nela
      now.filter((id) => !inBuzzQueue.has(id)).forEach((id) => teamSound(id, 'buzz'));
      now.forEach((id) => inBuzzQueue.add(id));
    };
    const onScore = ({ teamId, delta, reason }) => {
      if (isStagedScore(reason)) return; // ouve-se com a animação (stageCues)
      // no Reflexo carregar É responder: não há outro evento com quem carregou
      if (reason.startsWith('reflex:')) teamSound(teamId, 'buzz');
      // o dreno da Contagem Final aplica pontos a cada segundo por equipa —
      // sem este filtro o cue "wrong" tocava sem parar (o tal som forte)
      if (reason === 'contagem:dreno') return;
      // a explosão já tem cue próprio — sem isto tocavam 'wrong' e 'explosion'
      // um em cima do outro
      if (reason === 'bomb:explosao') return;
      // uma equipa em série ouve-se: cada certa seguida sobe meio-tom (aqui o resultado já é público)
      const run = delta > 0 ? (streaks.get(teamId) || 0) + 1 : 0;
      streaks.set(teamId, run);
      soundManager.play(delta >= 0 ? 'correct' : 'wrong', { step: Math.min(Math.max(run - 1, 0), 7) });
    };
    const onPhase = (payload) => {
      const { phase, roundType, phaseData } = payload;
      later.clear();
      queue.clear();
      heard = new Set();
      const move = moveIn(payload);
      if (move && move.key !== lastMove) teamSound(move.teamId, 'move', roundType);
      lastMove = move?.key ?? null;
      if (phase === Phase.QUESTION) inBuzzQueue = new Set();
      // Contagem Final: o dreno acelera a cada pergunta, e o pulso acompanha
      if (roundType === 'finalCountdown' && phase === Phase.QUESTION) drainQuestions += 1;
      if (roundType === 'pointThief') lockedOut = 0;
      if (roundType === 'oQueEIsto') {
        onLockedOut(phaseData.lockedOut || []);
        const buzzer = phaseData.activeTeamId || null;
        if (buzzer && buzzer !== zoomBuzzer) teamSound(buzzer, 'buzz', roundType);
        zoomBuzzer = buzzer;
      }
      if (phase === Phase.DUEL) {
        const { itemNumber, last } = phaseData.duel;
        // a fase repete-se a cada resposta; o 1.º item ainda não tem `last`
        if (last && itemNumber !== duelItem) soundManager.play(last.correct ? 'correct' : 'wrong');
        duelItem = itemNumber;
      }
      for (const [ms, cue] of stageCues(payload)) {
        if (ms > 0) later.set(() => soundManager.play(cue), ms);
        else soundManager.play(cue);
      }
      // a música do anúncio só vive no INTRO — fade-out ao avançar (3…2…1 limpo)
      if (phase !== Phase.INTRO) soundManager.stopMusic();
    };
    const onRoundStarted = ({ type }) => {
      drainQuestions = 0;
      // música própria da ronda se existir; senão o sting genérico
      if (!soundManager.playMusic(`round-${type}`, { loop: true })) soundManager.play('roundStart');
    };
    const onExploded = () => soundManager.play('explosion');
    const onDartThrown = ({ throwerTeamId }) => teamSound(throwerTeamId, 'buzz');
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
      queue.clear();
      later.resume(); // reiniciar em pausa não manda game:paused
      soundManager.stopMusic();
    };
    const onDrain = ({ eliminated, silent }) => {
      if (silent) return; // emit só para bloquear a torre (jogador respondeu) — sem som
      if (eliminated && eliminated.length) soundManager.play('eliminated');
      else soundManager.play('drain', { level: Math.min(1, Math.max(0, drainQuestions - 1) / 8) }); // pulso do dreno (1×/s)
    };

    socket.on(S2C.SCORE, onScore);
    socket.on(S2C.PHASE, onPhase);
    socket.on(S2C.ROUND_STARTED, onRoundStarted);
    socket.on(S2C.BOMB_EXPLODED, onExploded);
    socket.on(S2C.DART_HIT, onDartThrown);
    socket.on(S2C.STEAL_DONE, onSteal);
    socket.on(S2C.GAME_ENDED, onGameEnded);
    socket.on(S2C.DRAIN_TICK, onDrain);
    socket.on(S2C.ANSWERED, onAnswered);
    socket.on(S2C.BUZZ_QUEUE, onBuzzQueue);
    socket.on(S2C.GAME_PAUSED, onPaused);
    socket.on(S2C.ROUND_ENDED, onStop);
    socket.on(S2C.GAME_RESET, onStop);

    return () => {
      later.clear();
      socket.off(S2C.SCORE, onScore);
      socket.off(S2C.PHASE, onPhase);
      socket.off(S2C.ROUND_STARTED, onRoundStarted);
      socket.off(S2C.BOMB_EXPLODED, onExploded);
      socket.off(S2C.DART_HIT, onDartThrown);
      socket.off(S2C.STEAL_DONE, onSteal);
      socket.off(S2C.GAME_ENDED, onGameEnded);
      socket.off(S2C.DRAIN_TICK, onDrain);
      socket.off(S2C.ANSWERED, onAnswered);
      socket.off(S2C.BUZZ_QUEUE, onBuzzQueue);
      socket.off(S2C.GAME_PAUSED, onPaused);
      socket.off(S2C.ROUND_ENDED, onStop);
      socket.off(S2C.GAME_RESET, onStop);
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
    const deciding = round?.phase === Phase.DECISION && !round.phaseData?.done; // O Cofre: sair ou ficar
    if (!round?.deadline || !([Phase.QUESTION, Phase.DUEL].includes(round.phase) || deciding)) return undefined;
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
  }, [round?.deadline, round?.phase, round?.roundType, round?.phaseData?.done]);
}
