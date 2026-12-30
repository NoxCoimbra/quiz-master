import { useEffect, useRef, useState } from 'react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { sendAnswer, sendPick } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { stageNow } from '../../state/stageClock';
import { useStore } from '../../state/store';
import { AnswerButton } from '../../ui/AnswerButton';
import { BigRedButton } from '../../ui/BigRedButton';
import { Button } from '../../ui/primitives';
import { TimerRing } from '../../ui/TimerRing';
import { ControlHeader, Points } from '../parts';
import { CountdownScreen, LockedInScreen, PhoneScreen, SpectatorScreen } from '../screens';
import { TargetPicker } from './TargetPicker';
import { t } from '../../i18n';

// Os comandos dos desafios da Roleta da Sorte: um por passo (phaseData.step).
// Remonta a cada fase (key = phaseId): o que se escolheu aqui não passa à seguinte.

function OptionPicker({ round, title, hint, options, onPick }) {
  return (
    <div className="flex flex-1 flex-col justify-center gap-5 p-5 short:gap-2 short:py-2">
      <ControlHeader title={title} hint={hint} round={round} />
      <div className="stagger flex flex-col gap-4 short:grid short:grid-cols-2">
        {options.map((option, i) => (
          <AnswerButton key={option} index={i} label={option} onClick={() => onPick(i)} />
        ))}
      </div>
    </div>
  );
}

// Conta aqui e manda o TOTAL: uma mensagem perdida não perde toques.
const SEND_EVERY_MS = 200;
function TapPad({ round, startAt }) {
  const { tapMs } = round.phaseData;
  // o servidor deixa uma folga no fim para a última contagem chegar
  const endsAt = round.deadline ? round.deadline - (round.durationMs - tapMs) : null;
  const [count, setCount] = useState(startAt);
  const [over, setOver] = useState(false);
  const live = useRef({ count: startAt, endsAt });

  useEffect(() => {
    live.current.endsAt = endsAt;
  }, [endsAt]);
  useEffect(() => {
    const id = setInterval(() => {
      const now = live.current;
      // repete mesmo sem toques novos: o servidor pode ter cortado uma rajada
      if (now.count > 0) sendPick('taps', now.count);
      if (now.endsAt && stageNow() >= now.endsAt) setOver(true);
    }, SEND_EVERY_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex flex-1 touch-none select-none flex-col items-center justify-center gap-6 p-5 short:gap-2 short:py-2">
      <div className="flex w-full max-w-sm items-center justify-between">
        <div role="status" className="screen rounded-2xl px-6 py-2 font-display text-6xl tabular-nums text-accent short:text-4xl">{count}</div>
        <TimerRing deadline={endsAt} totalMs={tapMs} size={84} />
      </div>
      <BigRedButton
        disabled={over}
        onPress={() => {
          if (endsAt && stageNow() >= endsAt) return;
          haptics.bombTick();
          live.current.count += 1;
          setCount(live.current.count);
        }}
        label={over ? t('FIM', 'DONE') : t('JÁ!', 'TAP!')}
        sublabel={over ? t('Olha para a TV…', 'Look at the TV…') : t('O mais depressa que conseguires', 'As fast as you can')}
      />
    </div>
  );
}

function DareControls({ round, onPick }) {
  const { dare, canSwap } = round.phaseData;
  useEffect(() => {
    haptics.yourTurn();
  }, []);
  return (
    <div className="flex flex-1 flex-col justify-center gap-5 p-5 short:gap-2 short:py-2">
      <ControlHeader title={t('O palco é vosso!', 'The stage is yours!')} hint={t('Uma pessoa da equipa faz, a sala vota', 'One person does it, the room votes')} round={round} />
      <div className="screen rounded-3xl border-2 border-cream/70 px-5 py-6 text-center font-display text-2xl leading-snug text-cream short:py-3 short:text-xl">{dare}</div>
      <Button onClick={() => onPick('done')} className="w-full rounded-3xl px-6 py-5 font-display text-2xl [--key-depth:10px] short:py-2">
        {t('JÁ FIZ!', 'DONE!')}
      </Button>
      <button type="button" onClick={() => onPick(canSwap ? 'swap' : 'pass')} className="key key-quiet w-full rounded-2xl px-4 py-3 font-bold text-cream">
        {canSwap ? t('Prefiro outro desafio', "I'd rather have another dare") : t('Passo (sem castigo)', 'Pass (no penalty)')}
      </button>
    </div>
  );
}

const ICON = 'size-16 short:size-10';
function JudgeControls({ round, name, onPick }) {
  const votes = [
    { value: 1, icon: <ThumbsUp className={ICON} strokeWidth={2.5} aria-hidden="true" />, label: t('Aprovado', 'Approved'), tone: 'key-success' },
    { value: 0, icon: <ThumbsDown className={ICON} strokeWidth={2.5} aria-hidden="true" />, label: t('Não convenceu', 'Not convinced'), tone: 'key-danger' },
  ];
  return (
    <div className="flex flex-1 flex-col justify-center gap-5 p-5 short:gap-2 short:py-2">
      <ControlHeader title={t(`${name} merece os pontos?`, `Did ${name} earn the points?`)} hint={t('Se a sala aprovar, quem votou 👍 ganha 5', 'If the room approves, every 👍 earns 5')} round={round} />
      <div className="stagger grid flex-1 grid-rows-2 gap-5 py-2 short:grid-cols-2 short:grid-rows-1">
        {votes.map(({ value, icon, label, tone }) => (
          <button key={value} type="button" onClick={() => onPick(value)} className={`key flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl font-display text-2xl [--key-depth:10px] ${tone}`}>
            {icon}
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function WheelChallengeControls({ round, you, teams, myId }) {
  const data = round.phaseData || {};
  const [picked, setPicked] = useState(null);
  // depois de religar, o que já se escolheu vem do servidor (e só vale para esta fase)
  const saved = you?.wheel?.phaseId === round.phaseId ? you.wheel : null;
  const mine = picked ?? saved?.input ?? null;
  const canAct = (data.voterIds || []).includes(myId);
  const teamOf = (id) => teams.find((team) => team.teamId === id);
  const nameOf = (id) => teamOf(id)?.name || '?';
  const spinner = teamOf(data.spinnerTeamId);
  const spinnerName = nameOf(data.spinnerTeamId);
  const iSpin = data.spinnerTeamId === myId;
  const pick = (kind) => (value) => {
    haptics.lockIn();
    setPicked(value);
    sendPick(kind, value);
  };
  const locked = (subtitle, props) => (
    <PhoneScreen title={t('Está escolhido!', 'Locked in!')} subtitle={subtitle} tone="accent" animate="animate-pop-in" {...props} />
  );
  const watch = (title, subtitle) => <SpectatorScreen team={spinner} title={title} subtitle={subtitle} />;
  // só as equipas que se podem escolher
  const others = teams.filter((team) => !(data.candidates || []).includes(team.teamId)).map((team) => team.teamId);
  const teamPicker = (title, subtitle) => (
    <TargetPicker kind="challenge" title={title} subtitle={subtitle} deadline={round.deadline} totalMs={round.durationMs} excludeTeamIds={others} onPicked={setPicked} />
  );

  switch (data.step) {
    case 'rival':
      if (!canAct) return watch(t(`${spinnerName} procura um rival…`, `${spinnerName} is looking for a rival…`), t('Pode calhar-te a ti', 'It could be you'));
      if (mine) return locked(t(`Contra ${nameOf(mine)}`, `Against ${nameOf(mine)}`), { team: teamOf(mine), badge: '⚔️' });
      return teamPicker(t('Quem desafias?', 'Who do you challenge?'), t('O primeiro a acertar rouba 20 ao outro', 'First to answer right steals 20 from the other'));

    case 'bet':
      if (!canAct) {
        const rivalId = iSpin ? data.targetTeamId : data.spinnerTeamId;
        return (data.candidates || []).includes(myId)
          ? <PhoneScreen team={teamOf(rivalId)} title={t(`Vais defrontar ${nameOf(rivalId)}`, `You're up against ${nameOf(rivalId)}`)} subtitle={t('Prepara-te: ganha o primeiro a acertar', 'Get ready: first right answer wins')} tone="accent" badge="⚔️" haptic="yourTurn" />
          : watch(t('Vem aí um duelo', 'A duel is coming'), t('Olha para a TV…', 'Look at the TV…'));
      }
      if (mine) return locked(t(`Apostaste em ${nameOf(mine)}`, `You bet on ${nameOf(mine)}`), { team: teamOf(mine) });
      return teamPicker(t('Quem ganha o duelo?', 'Who wins the duel?'), t('Acertar na aposta vale +10', 'A right bet is worth +10'));

    case 'theme':
      if (!canAct) return iSpin ? <PhoneScreen title={t('Estás na cadeira quente', "You're in the hot seat")} subtitle={t('A sala está a escolher o teu tema…', 'The room is picking your category…')} mood="wait" badge="🔥" haptic="yourTurn" /> : watch(t('A sala está a votar', 'The room is voting'));
      if (mine !== null) return locked(data.options[mine]);
      return <OptionPicker round={round} options={data.options} onPick={pick('vote')} title={t('Escolhe o tema', 'Pick the category')} hint={t(`${spinnerName} responde sozinho. Sê mauzinho!`, `${spinnerName} answers alone. Be mean!`)} />;

    case 'finger':
      if (!canAct) return watch(t(`${spinnerName} vai apontar o dedo`, `${spinnerName} is about to point`), t('Lê a pergunta na TV: pode ser para ti', 'Read the question on the TV: it could be yours'));
      if (mine) return locked(t(`Responde ${nameOf(mine)}`, `${nameOf(mine)} answers`), { team: teamOf(mine), badge: '👉' });
      return teamPicker(t('Quem tem de responder?', 'Who has to answer?'), t('Lê a pergunta na TV. Se falhar, os 20 são teus', 'Read the question on the TV. If they miss, the 20 are yours'));

    case 'tapReady':
      return <CountdownScreen deadline={round.deadline} seconds={9} />;

    case 'taps':
      return <TapPad round={round} startAt={saved?.taps || 0} />;

    case 'mind':
      if (!canAct) return watch(t('A sala está a votar', 'The room is voting'));
      if (mine !== null) return locked(data.options[mine], { badge: '🧠' });
      return <OptionPicker round={round} options={data.options} onPick={pick('vote')} title={t('Pensa como os outros', 'Think like the others')} hint={t('Não há resposta certa: ganha a maioria', 'No right answer: the majority wins')} />;

    case 'dare':
      if (!canAct) return watch(t(`${spinnerName} em palco!`, `${spinnerName} on stage!`), data.dare);
      if (mine !== null) return locked(t('A sala vai votar', 'The room will vote'), { badge: '🎤' });
      return <DareControls round={round} onPick={pick('dare')} />;

    case 'judge':
      if (!canAct) return iSpin ? <PhoneScreen title={t('A sala está a decidir…', 'The room is deciding…')} subtitle={t('Faz olhinhos', 'Puppy eyes, now')} mood="wait" badge="🎤" /> : watch(t('A sala está a votar', 'The room is voting'));
      if (mine !== null) return locked(mine === 1 ? t('Votaste: aprovado', 'You voted: approved') : t('Votaste: não convenceu', 'You voted: not convinced'), { badge: mine === 1 ? '👍' : '👎' });
      return <JudgeControls round={round} name={spinnerName} onPick={pick('vote')} />;

    default:
      return <PhoneScreen title={t('Olha para a TV', 'Look at the TV')} />;
  }
}

// Às cegas: só as cores. As respostas passam uma a uma na TV.
export function BlindAnswers({ round }) {
  const [picked, setPicked] = useState(null);
  return (
    <div className="flex flex-1 flex-col justify-center gap-5 p-5 short:gap-2 short:py-2">
      <ControlHeader title={t('De que cor era?', 'Which colour was it?')} hint={t('As respostas passam uma a uma na TV', 'The answers go by one at a time on the TV')} round={round} />
      <div className="stagger flex flex-1 flex-col justify-center gap-4 short:grid short:grid-cols-2 short:content-center">
        {round.phaseData.question.options.map((_, i) => (
          <AnswerButton
            key={i}
            index={i}
            label=""
            state={picked === i ? 'selected' : 'idle'}
            onClick={() => {
              haptics.lockIn();
              setPicked(i);
              sendAnswer(i);
            }}
          />
        ))}
      </div>
    </div>
  );
}

// Perguntas em que só respondem algumas equipas: a plateia assiste.
export function WheelQuestionLocked({ round }) {
  const teams = useStore((s) => s.teams);
  const { playerIds } = round.phaseData;
  return <LockedInScreen deadline={round.deadline} totalMs={round.durationMs} exclude={playerIds ? teams.map((team) => team.teamId).filter((id) => !playerIds.includes(id)) : []} />;
}

// Fim de um desafio para quem não respondeu a pergunta nenhuma.
function resultText({ data, mine, myId }) {
  const { outcome = {}, effect } = data;
  const delta = mine?.delta || 0;
  switch (effect?.id) {
    case 'taps':
      return { title: t(`${outcome.taps?.[myId] || 0} toques`, `${outcome.taps?.[myId] || 0} taps`), subtitle: mine?.correct ? t('Os dedos mais rápidos da sala!', 'Fastest fingers in the room!') : null };
    case 'mind':
      if (delta > 0) return { title: t('Pensaste como a sala!', 'You think like the room!') };
      return mine?.played ? { title: t('Tens ideias só tuas', 'You think differently') } : { title: t('Não votaste', "You didn't vote") };
    case 'dare':
      if (data.spinnerTeamId !== myId) break;
      if (outcome.passed) return { title: t('Fica para a próxima', 'Maybe next time') };
      return { title: outcome.approved ? t('A sala aprovou!', 'The room approves!') : t('A sala não se deixou convencer', "The room wasn't convinced") };
    case 'duel':
      if (delta > 0) return { title: t('Aposta certa!', 'Good bet!') };
      break;
    default:
  }
  if (delta > 0) return { title: t('Ganhaste pontos!', 'You won points!') };
  return { title: t('Desta vez nada', 'Nothing this time'), subtitle: t('O resultado está na TV', 'The result is on the TV') };
}

export function ChallengeResult({ data, mine, myId }) {
  const { title, subtitle } = resultText({ data, mine, myId });
  const won = (mine?.delta || 0) > 0;
  return (
    <PhoneScreen title={title} subtitle={subtitle} tone={won ? 'success' : 'neutral'} confetti={won} haptic={won ? 'correct' : undefined} animate="animate-pop-in">
      <Points value={mine?.delta} />
    </PhoneScreen>
  );
}
