import { useState } from 'react';
import { DoorOpen, Lock } from 'lucide-react';
import { sendAnswer, sendPick } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { AnswerButton } from '../../ui/AnswerButton';
import { ControlHeader, Points } from '../parts';
import { PhoneScreen } from '../screens';
import { t } from '../../i18n';

// O Cofre no telemóvel: as 4 respostas e, depois de cada pergunta, SAIR ou FICAR.

// O meu saco e a mesa, sempre à vista: é com estes dois números que se decide.
export function BagAndTable({ bag, table }) {
  const cell = 'screen flex min-w-0 flex-1 flex-col items-center rounded-2xl px-3 py-1.5';
  const label = 'text-xs font-bold uppercase tracking-widest text-cream/70';
  return (
    <div className="flex w-full gap-3">
      <div className={cell}>
        <span className={label}>{t('O teu saco', 'Your bag')}</span>
        <span className="font-display text-3xl tabular-nums text-accent">{bag}</span>
      </div>
      <div className={cell}>
        <span className={label}>{t('Na mesa', 'On the table')}</span>
        <span className="font-display text-3xl tabular-nums text-cream">{table}</span>
      </div>
    </div>
  );
}

const place = (data) => t(`Assalto ${data.heist}/${data.heists} · pergunta ${data.questionInHeist}/${data.maxQuestions}`, `Heist ${data.heist}/${data.heists} · question ${data.questionInHeist}/${data.maxQuestions}`);

export function CofreControls({ round, myTeam }) {
  const data = round.phaseData || {};
  const options = data.question?.options || [];
  const [picked, setPicked] = useState(null);
  const hint = data.last
    ? t('Última pergunta: tudo ou nada', 'Last question: all or nothing')
    : t(`Certa: +${data.stepValue} no saco · errada: perdes o saco`, `Right: +${data.stepValue} in the bag · wrong: you lose the bag`);
  return (
    <div className="flex flex-1 flex-col justify-center gap-[clamp(0.5rem,1.8dvh,0.9rem)] px-5 py-[clamp(0.6rem,2.2dvh,1.1rem)] short:gap-2">
      <ControlHeader title={place(data)} hint={hint} round={round} />
      <BagAndTable bag={data.bags?.[myTeam?.teamId] ?? 0} table={data.table ?? 0} />
      <div className="stagger flex flex-1 flex-col justify-center gap-[clamp(0.5rem,1.7dvh,1rem)] short:grid short:grid-cols-2 short:content-center">
        {options.map((option, i) => (
          <AnswerButton
            key={i}
            index={i}
            label={option}
            size="md"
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

// Sair ou ficar, em segredo. `decision`: o que já decidi ('leave' | 'stay'), vindo do
// servidor depois de religar; o toque local responde logo.
export function CofreDecision({ round, myTeamId, decision = null }) {
  const data = round.phaseData || {};
  const [picked, setPicked] = useState(null);
  const bag = data.bags?.[myTeamId] ?? 0;
  const table = data.table ?? 0;
  const mine = picked ?? decision;

  if (mine) {
    return (
      <PhoneScreen
        title={t('Decisão fechada', 'Decision locked')}
        subtitle={t('Só se revela quando todas as equipas tiverem decidido', 'It is only revealed once every team has decided')}
        tone="accent"
        badge={<Lock strokeWidth={3} />}
        animate="animate-pop-in"
      >
        <div className="screen rounded-2xl px-6 py-2 font-display text-3xl text-accent">{mine === 'leave' ? t('Vais sair', 'You leave') : t('Vais ficar', 'You stay')}</div>
      </PhoneScreen>
    );
  }

  const choose = (leave) => {
    haptics.lockIn();
    setPicked(leave ? 'leave' : 'stay');
    sendPick('leave', leave);
  };
  const big = 'key flex min-w-0 flex-col items-center justify-center gap-1 rounded-3xl px-4 [--key-depth:12px]';
  const title = 'flex items-center gap-3 font-display text-[clamp(1.8rem,10vw,2.6rem)] leading-none';
  const note = 'text-base font-bold leading-tight';
  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-5 short:gap-2 short:py-2">
      <ControlHeader title={t('Sair ou ficar?', 'Leave or stay?')} hint={t('Em segredo · sem resposta a tempo, sais', 'In secret · no answer in time and you leave')} round={round} />
      <BagAndTable bag={bag} table={table} />
      <div className="stagger grid flex-1 grid-rows-2 gap-5 py-2 short:grid-cols-2 short:grid-rows-1">
        <button onClick={() => choose(true)} className={`${big} key-success`}>
          <span className={title}>
            <DoorOpen className="size-9 shrink-0" strokeWidth={2.5} aria-hidden="true" /> {t('SAIR', 'LEAVE')}
          </span>
          <span className={note}>
            {table > 0
              ? t(`Guardas ${bag} + a tua parte da mesa`, `You bank ${bag} + your share of the table`)
              : t(`Guardas ${bag} pontos`, `You bank ${bag} points`)}
          </span>
        </button>
        <button onClick={() => choose(false)} className={`${big} key-accent`}>
          <span className={title}>{t('FICAR', 'STAY')}</span>
          <span className={note}>
            {data.nextIsLast
              ? t(`Última pergunta: +${data.nextStepValue} ou perdes o saco`, `Last question: +${data.nextStepValue} or you lose the bag`)
              : t(`Próxima certa: +${data.nextStepValue} · errada: perdes o saco`, `Next right answer: +${data.nextStepValue} · wrong: you lose the bag`)}
          </span>
        </button>
      </div>
    </div>
  );
}

export const CofreChip = ({ children }) => <div className="screen rounded-2xl px-5 py-2 font-display text-2xl tabular-nums text-accent">{children}</div>;

// Quem já não está no cofre neste assalto: saiu com o saco ou foi apanhado.
export function CofreWatching({ was, data }) {
  const next = data.heist < data.heists ? t('Voltas a entrar no próximo assalto', 'You are back in for the next heist') : t('Era o último assalto', 'That was the last heist');
  if (was?.how === 'left') {
    return (
      <PhoneScreen title={t('Cá fora, com o saco', 'Outside, with the bag')} subtitle={next} tone="success">
        <Points value={was.amount} />
      </PhoneScreen>
    );
  }
  if (was?.how === 'caught') return <PhoneScreen title={t('Apanhados', 'Caught')} subtitle={next} tone="muted" />;
  return <PhoneScreen title={t('A assistir', 'Watching')} subtitle={t('Entras no próximo assalto', 'You join in the next heist')} tone="muted" />;
}
