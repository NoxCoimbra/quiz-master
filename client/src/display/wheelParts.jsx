/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState } from 'react';
import { ANSWER_LABELS } from '../config';
import { Phase } from '../net/protocol';
import { phaseElapsedMs } from '../state/stageClock';
import { t } from '../i18n';

// O que a Roleta da Sorte escreve na TV — igual no palco 3D e na TV clássica.

const ANSWER_BG = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];

export const scopeText = (color) => (color === 'roxo' ? t('O desafio é de quem girou', 'The challenge is for the spinner') : t('Jogam TODAS as equipas', 'EVERY team plays'));

// Barra do topo em cada passo de um desafio: { kicker?, text, hint }.
// hint = o que se faz no telemóvel, numa linha.
export function stepText(data, nameOf) {
  const spinner = nameOf(data.spinnerTeamId);
  const target = nameOf(data.targetTeamId);
  switch (data.step) {
    case 'rival':
      return { text: t(`${spinner}, quem é que desafias?`, `${spinner}, who do you challenge?`), hint: t(`${spinner} escolhe um rival no telemóvel`, `${spinner} picks a rival on their phone`) };
    case 'bet':
      return { text: t(`${spinner} contra ${target}: quem ganha?`, `${spinner} vs ${target}: who wins?`), hint: t('Os outros apostam no telemóvel · acertar vale +10', 'Everyone else bets on their phone · a right bet is worth +10') };
    case 'theme':
      return { text: t(`Em que tema é que ${spinner} vai sofrer?`, `Which category will make ${spinner} suffer?`), hint: t('Votem no telemóvel', 'Vote on your phones') };
    case 'finger':
      return { kicker: data.category, text: data.prompt, hint: t(`${spinner} aponta quem tem de responder`, `${spinner} points at who has to answer`) };
    case 'tapReady':
      return { text: t('Dedos prontos? Vale usar todos…', 'Fingers ready? You can use them all…'), hint: t('O botão aparece no telemóvel já a seguir', 'The button is about to show up on your phone') };
    case 'taps':
      return { text: t('CARREGUEM!', 'TAP!'), hint: null };
    case 'mind':
      return { text: data.prompt, hint: t('Não há resposta certa: escolham O MESMO que os outros', 'There is no right answer: pick THE SAME as the others') };
    case 'dare':
      return { kicker: spinner, text: data.dare, hint: t('Uma pessoa da equipa. No fim, a sala vota', 'One person from the team. The room votes at the end') };
    case 'judge':
      return { kicker: data.dare, text: t(`${spinner} merece os 30 pontos?`, `Did ${spinner} earn the 30 points?`), hint: t('Votem no telemóvel: 👍 ou 👎 · quem aprova ganha 5 se a sala aprovar', 'Vote on your phones: 👍 or 👎 · approving earns 5 if the room approves') };
    default:
      return { text: '', hint: null };
  }
}

// Quem responde, por cima das respostas.
export function questionNote(data, nameOf) {
  const spinner = nameOf(data.spinnerTeamId);
  const target = nameOf(data.targetTeamId);
  switch (data.playerIds && data.effect?.id) {
    case 'duel': return t(`${spinner} contra ${target}`, `${spinner} vs ${target}`);
    case 'hotSeat': return t(`Só responde ${spinner}`, `Only ${spinner} answers`);
    case 'finger': return t(`${spinner} apontou: responde ${target}`, `${spinner} pointed: ${target} answers`);
    default:
  }
  switch (data.effect?.id) {
    case 'words': return t('Uma só tentativa · a primeira certa leva 30', 'One try only · first correct answer takes 30');
    case 'peek': return t('Decorem a cor da resposta certa', 'Remember the colour of the right answer');
    case 'swapRandom': return t(`Se ${spinner} acertar, troca de pontos`, `If ${spinner} gets it, scores are swapped`);
    default: return scopeText(data.effect?.color);
  }
}

// O que aconteceu, a partir do outcome e do registo de pontos do servidor.
export function outcomeText(data, nameOf) {
  const { outcome = {}, effectLog = [], perTeam = [] } = data;
  const spinner = nameOf(data.spinnerTeamId);
  const target = nameOf(data.targetTeamId);
  const winners = perTeam.filter((p) => p.correct).map((p) => p.teamId);
  const nobody = t('Ninguém acertou', 'Nobody got it');
  switch (data.effect?.id) {
    case 'duel':
      if (!data.targetTeamId) break;
      if (!outcome.winnerId) return t('Falharam os dois: fica tudo na mesma', 'They both missed: nothing changes');
      return t(`${nameOf(outcome.winnerId)} ganha o duelo a ${nameOf(outcome.loserId)}`, `${nameOf(outcome.winnerId)} beats ${nameOf(outcome.loserId)}`)
        + (outcome.betWinners?.length ? t(` · apostas certas: ${outcome.betWinners.length}`, ` · right bets: ${outcome.betWinners.length}`) : '');
    case 'hotSeat':
      return outcome.success ? t(`${spinner} aguentou: +30`, `${spinner} nailed it: +30`) : t(`${spinner} falhou: +10 para todos os outros`, `${spinner} missed: +10 for everyone else`);
    case 'finger':
      if (outcome.void) return t(`${target} desligou-se: ninguém ganha`, `${target} dropped out: nobody wins`);
      if (!data.targetTeamId) break;
      return outcome.success ? t(`${target} acertou: +20`, `${target} got it: +20`) : t(`${target} falhou: +20 para ${spinner}`, `${target} missed: +20 for ${spinner}`);
    case 'words':
      return outcome.firstId ? t(`${nameOf(outcome.firstId)} foi a primeira: +30`, `${nameOf(outcome.firstId)} was first: +30`) : nobody;
    case 'taps':
      if (!winners.length) return t('Ninguém carregou?!', 'Nobody tapped?!');
      return t(`${winners.map(nameOf).join(' e ')}: ${outcome.taps[winners[0]]} toques`, `${winners.map(nameOf).join(' and ')}: ${outcome.taps[winners[0]]} taps`);
    case 'mind':
      if (!outcome.best?.length) return t('Cada um para seu lado: ninguém ganha', 'All over the place: nobody wins');
      return t(`${outcome.best.map((i) => outcome.options[i]).join(' e ')}: +20 para quem escolheu`, `${outcome.best.map((i) => outcome.options[i]).join(' and ')}: +20 for picking it`);
    case 'dare':
      if (outcome.passed) return t(`${spinner} passou. Fica para a próxima`, `${spinner} passed. Maybe next time`);
      return outcome.approved ? t(`A sala aprovou! +30 para ${spinner}`, `The room approves! +30 for ${spinner}`) : t(`A sala não ficou convencida, ${spinner}`, `The room wasn't convinced, ${spinner}`);
    case 'swapRandom': {
      const swap = effectLog.find((entry) => entry.effect === 'swapRandom');
      if (!swap) return t(`${spinner} falhou: ninguém troca`, `${spinner} missed: no swap`);
      return swap.b
        ? t(`${nameOf(swap.a)} e ${nameOf(swap.b)} trocam de pontos`, `${nameOf(swap.a)} and ${nameOf(swap.b)} swap points`)
        : t(`${spinner} já vai à frente: +${swap.delta} extra`, `${spinner} already leads: +${swap.delta} extra`);
    }
    default:
  }
  return winners.length ? t(`Acertaram: ${winners.length}`, `Correct: ${winners.length}`) : nobody;
}

// Barra do topo num REVEAL sem pergunta.
export function revealText(data) {
  const { outcome = {} } = data;
  return outcome.dare || outcome.prompt || t('Acabou o tempo!', "Time's up!");
}

// Tempo dentro da fase, pelo relógio do servidor (parado na pausa).
function useElapsed(round) {
  const [elapsed, setElapsed] = useState(() => phaseElapsedMs(round));
  useEffect(() => {
    const id = setInterval(() => setElapsed(phaseElapsedMs(round)), 100);
    return () => clearInterval(id);
  }, [round]);
  return elapsed;
}

// Pergunta que se escreve palavra a palavra. O que falta já ocupa o seu lugar: nada salta.
export function WordByWord({ round, text, everyMs }) {
  const shown = Math.floor(useElapsed(round) / everyMs) + 1;
  return text.split(/\s+/).map((word, i) => (
    <span key={i} className={i < shown ? '' : 'opacity-0'} aria-hidden={i >= shown}>{word} </span>
  ));
}

// Grelha das opções. everyMs: só se vê uma de cada vez. tally: votos em cada uma.
// best: índices a realçar. textColors: cor do texto por opção (tema da TV 3D).
export function OptionGrid(props) {
  return props.everyMs ? <PeekGrid {...props} /> : <Grid {...props} />;
}

function PeekGrid({ round, everyMs, ...props }) {
  return <Grid {...props} only={Math.floor(useElapsed(round) / everyMs) % props.options.length} />;
}

function Grid({ options = [], best = null, tally = null, only = null, textColors = null }) {
  const long = options.some((option) => String(option).length > 55);
  return (
    <div className="grid w-full grid-cols-2 gap-3 2xl:gap-4">
      {options.map((option, i) => {
        const good = best?.includes(i);
        const hidden = only !== null && only !== i;
        return (
          <div
            key={i}
            data-shown={!hidden}
            className={`flex items-center gap-4 rounded-2xl px-5 py-[1.1vh] font-bold leading-tight text-white shadow-lg transition-all duration-300 ${
              long ? 'text-[clamp(1rem,0.8vw+0.5rem,1.5rem)]' : 'text-[clamp(1.25rem,1.2vw+0.6rem,2.1rem)]'
            } ${ANSWER_BG[i % 4]} ${good ? 'ring-4 ring-white shadow-[0_0_44px_rgba(34,197,94,0.8)]' : ''} ${best && !good ? 'opacity-35 saturate-0' : ''} ${hidden ? 'brightness-[0.45]' : ''}`}
            style={textColors ? { color: textColors[i % 4] } : undefined}
          >
            <span className="flex size-[1.7em] shrink-0 items-center justify-center rounded-xl bg-black/25 font-display">{ANSWER_LABELS[i % ANSWER_LABELS.length]}</span>
            {/* escondida continua a ocupar o mesmo espaço */}
            <span className={`min-w-0 flex-1 ${hidden ? 'opacity-0' : ''}`}>{option}</span>
            {tally && <span className="shrink-0 rounded-xl bg-black/35 px-3 font-display tabular-nums">{tally[i]}</span>}
          </div>
        );
      })}
    </div>
  );
}

// As opções que estão na TV nesta fase, ou null.
export function wheelOptions(round, lastQuestion) {
  const data = round.phaseData || {};
  if (round.phase === Phase.CHALLENGE) return data.options ? { options: data.options } : null;
  if (round.phase === Phase.REVEAL && !data.questionId) {
    const { options, tally, best } = data.outcome || {};
    return options ? { options, tally, best } : null;
  }
  const options = (data.question || lastQuestion)?.options;
  if (!options) return null;
  return round.phase === Phase.REVEAL ? { options, best: [data.correct] } : { options, everyMs: data.peek?.everyMs, round };
}
