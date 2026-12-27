import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { sendAnswer } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { TimerRing } from '../../ui/TimerRing';
import { t } from '../../i18n';
import { PhoneScreen } from '../screens';
import { BEAT, formatSalto, useRevealStep } from '../../display3d/rounds/salto/model';

// Botão − / +: um toque anda um passo; manter carregado repete, cada vez mais depressa.
function StepButton({ label, onStep, children }) {
  const timer = useRef(null);
  const stop = () => {
    clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);

  function start(event) {
    event.preventDefault();
    stop();
    let count = 0;
    const repeat = () => {
      count += 1;
      // acelera: ao fim de ~1 s anda de 5 em 5 passos, depois de 25 em 25
      onStep(count > 28 ? 25 : count > 12 ? 5 : 1);
      timer.current = setTimeout(repeat, count === 1 ? 380 : Math.max(45, 150 - count * 9));
    };
    repeat();
  }

  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(event) => event.preventDefault()}
      className="flex size-16 shrink-0 touch-none select-none items-center justify-center rounded-2xl border-2 border-stage-line bg-stage-800 text-white transition-transform active:scale-90"
    >
      {children}
    </button>
  );
}

// O Salto: escolher um número no slider (começa no mínimo) e saltar.
export function SaltoControls({ round }) {
  const { min = 0, max = 100, step = 1, unit = '' } = round.phaseData?.question || {};
  const [value, setValue] = useState(min);
  const [sent, setSent] = useState(false);
  const steps = Math.round((max - min) / step);

  const moveTo = (index) => {
    const clamped = Math.min(steps, Math.max(0, index));
    setValue(Number((min + clamped * step).toFixed(6)));
  };
  const nudge = (by) => setValue((current) => {
    const index = Math.min(steps, Math.max(0, Math.round((current - min) / step) + by));
    return Number((min + index * step).toFixed(6));
  });

  function jump() {
    if (sent) return;
    setSent(true);
    haptics.lockIn();
    sendAnswer(value);
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-5 p-6 animate-scene-in">
      <div className="flex items-center justify-between">
        <div>
          <div className="font-display text-lg text-accent">{t('O teu salto', 'Your jump')}</div>
          <div className="text-sm text-white/50">{t('Perto da resposta — sem passar', 'Close to the answer — never over')}</div>
        </div>
        {round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={56} />}
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-1 rounded-3xl border-2 border-stage-line bg-stage-900/80 px-4 py-6">
        <div className="font-display text-7xl leading-none text-white tabular-nums">{formatSalto(value, '')}</div>
        <div className="h-7 font-display text-2xl text-accent">{unit}</div>
      </div>

      <div className="flex items-center gap-3">
        <StepButton label={t('Menos um passo', 'One step less')} onStep={(by) => nudge(-by)}>
          <Minus className="size-8" strokeWidth={3} />
        </StepButton>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <input
            type="range"
            min={0}
            max={steps}
            step={1}
            value={Math.round((value - min) / step)}
            onChange={(event) => moveTo(Number(event.target.value))}
            aria-label={t('Comprimento do salto', 'Jump length')}
            aria-valuetext={formatSalto(value, unit)}
            className="h-12 w-full touch-pan-y accent-accent"
          />
          <div className="flex justify-between text-sm font-bold text-white/50 tabular-nums">
            <span>{formatSalto(min, unit)}</span>
            <span>{formatSalto(max, unit)}</span>
          </div>
        </div>
        <StepButton label={t('Mais um passo', 'One step more')} onStep={nudge}>
          <Plus className="size-8" strokeWidth={3} />
        </StepButton>
      </div>

      <button
        type="button"
        onClick={jump}
        disabled={sent}
        className="rounded-3xl bg-accent py-6 font-display text-4xl text-stage-950 shadow-lg transition-transform active:scale-95 disabled:opacity-60"
      >
        {t('SALTAR', 'JUMP')}
      </button>
    </div>
  );
}

// REVEAL no telemóvel: o resultado só aparece quando a TV já o mostrou.
export function SaltoReveal({ round, mine }) {
  const data = round.phaseData || {};
  const shown = useRevealStep(round, [BEAT.result]) >= 1;

  useEffect(() => {
    if (!shown || !mine?.answered) return;
    if (mine.correct) haptics.correct();
    else if (mine.over) haptics.wrong();
  }, [shown, mine]);

  if (!mine || !mine.answered) {
    return <PhoneScreen title={t('Não saltaste', "You didn't jump")} subtitle={t('Na próxima voltas a saltar', 'You jump again next time')} tone="muted" animate="animate-pop-in" />;
  }
  if (!shown) {
    return (
      <PhoneScreen
        title={t('Saltaste!', 'You jumped!')}
        subtitle={t('Olha para a TV — onde acaba a plataforma?', 'Watch the TV — where does the platform end?')}
        tone="accent"
      >
        <div className="font-display text-4xl text-white">{formatSalto(mine.guess, data.unit)}</div>
      </PhoneScreen>
    );
  }
  if (mine.over) {
    return (
      <PhoneScreen
        title={t('Caíste — passaste a resposta', 'You fell — you went over')}
        subtitle={t(`Saltaste ${formatSalto(mine.guess, data.unit)}; a resposta era ${formatSalto(data.answer, data.unit)}`, `You jumped ${formatSalto(mine.guess, data.unit)}; the answer was ${formatSalto(data.answer, data.unit)}`)}
        tone="danger"
        animate="animate-shake"
      />
    );
  }
  const gap = Number((data.answer - mine.guess).toFixed(6));
  return (
    <PhoneScreen
      title={mine.exact ? t('Em cheio!', 'Spot on!') : t(`Aterraste a ${formatSalto(gap, data.unit)} da borda`, `You landed ${formatSalto(gap, data.unit)} from the edge`)}
      subtitle={
        mine.delta > 0
          ? t(`${mine.rank}.º lugar`, `Place: ${mine.rank}`)
          : t(`${mine.rank}.º lugar — só os 3 mais perto pontuam`, `Place: ${mine.rank} — only the closest 3 score`)
      }
      tone={mine.delta > 0 ? 'success' : 'neutral'}
      animate="animate-pop-in"
    >
      {mine.delta > 0 && <div className="font-display text-4xl text-success">+{mine.delta}</div>}
    </PhoneScreen>
  );
}
