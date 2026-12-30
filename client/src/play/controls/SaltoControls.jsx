import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { sendAnswer } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useMyTeam } from '../../state/store';
import { ScoreNumber } from '../../ui/ScoreNumber';
import { TeamAvatar } from '../../ui/TeamAvatar';
import { t } from '../../i18n';
import { ControlHeader, Points } from '../parts';
import { PhoneScreen } from '../screens';
import { BEAT, formatGap, formatSalto, useRevealStep } from '../../display3d/rounds/salto/model';

const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));

// Arrastar anda por números redondos (no máximo ~200 paragens); o − / + acerta ao passo.
function dragStep(min, max, step) {
  const nice = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((times) => (max - min) / (step * times) <= 200);
  return step * (nice || Math.ceil((max - min) / (step * 200)));
}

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
      className="key key-quiet flex h-18 [@media(max-height:640px)]:h-14 short:h-12 flex-1 touch-none select-none items-center justify-center rounded-2xl"
    >
      {children}
    </button>
  );
}

// O Salto: arrastar a personagem pela ponte até ao número e saltar. O botão só
// acende depois de mexer, para ninguém saltar para o meio sem querer.
export function SaltoControls({ round }) {
  const { min = 0, max = 100, step = 1, unit = '' } = round.phaseData?.question || {};
  const coarse = dragStep(min, max, step);
  // encosta à grelha do servidor (min + k·passo)
  const snap = (raw) => Number(clamp(min + Math.round((raw - min) / step) * step, min, max).toFixed(6));
  const roundTo = (raw) => (raw <= min ? min : raw >= max ? max : snap(Math.round(raw / coarse) * coarse));

  const [value, setValue] = useState(() => roundTo((min + max) / 2));
  const [touched, setTouched] = useState(false);
  const [sent, setSent] = useState(false);
  const myTeam = useMyTeam();
  const track = useRef(null);
  const at = max > min ? (value - min) / (max - min) : 0;

  const move = (next) => {
    setTouched(true);
    setValue(next);
  };
  const drag = (event) => {
    const box = track.current.getBoundingClientRect();
    move(roundTo(min + clamp((event.clientX - box.left) / box.width, 0, 1) * (max - min)));
  };

  function jump() {
    if (sent || !touched) return;
    setSent(true);
    haptics.lockIn();
    sendAnswer(value);
  }

  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-5 animate-scene-in [@media(max-height:640px)]:gap-3 [@media(max-height:640px)]:py-3 short:gap-2 short:py-1">
      <ControlHeader title={t('Qual é o número?', "What's the number?")} hint={t('Perto ganha. Se passares, cais!', 'Closest wins. Go over and you fall!')} round={round} />

      <div
        className="screen relative flex min-h-0 flex-1 cursor-grab touch-none select-none flex-col items-center justify-center gap-6 rounded-3xl border-[6px] border-wood px-4 py-5 [@media(max-height:640px)]:gap-2 [@media(max-height:640px)]:py-2 short:flex-row short:gap-4 short:py-2"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag(event);
        }}
        onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && drag(event)}
      >
        <div className="max-w-full text-center short:w-1/3 short:shrink-0">
          <div className="font-display text-[clamp(3.6rem,25vw,7rem)] leading-none [@media(max-height:640px)]:text-6xl text-cream tabular-nums short:text-4xl">{formatSalto(value, unit && ' ').trim()}</div>
          <div className="mt-1 break-words font-display text-2xl text-accent">{unit}</div>
        </div>

        <div className="w-full min-w-0">
          <div ref={track} className="relative mx-7 h-16">
            <div className="absolute bottom-0 w-max -translate-x-1/2" style={{ left: `${at * 100}%` }}>
              {myTeam && (
                <div className={touched ? '' : 'animate-bounce'}>
                  <TeamAvatar team={myTeam} size="lg" />
                </div>
              )}
            </div>
          </div>
          <div className="relative h-6 rounded-lg border-t-4 border-accent bg-wood">
            <input
              type="range"
              min={0}
              max={Math.round((max - min) / step)}
              value={Math.round((value - min) / step)}
              onChange={(event) => move(snap(min + Number(event.target.value) * step))}
              aria-label={t('O teu número', 'Your number')}
              aria-valuetext={formatSalto(value, unit)}
              className="pointer-events-none absolute inset-0 size-full opacity-0"
            />
          </div>
          <div className="mt-1 flex justify-between short:mt-0 font-display text-lg text-cream tabular-nums">
            <span>{formatSalto(min, '')}</span>
            <span aria-hidden="true" className="text-base text-accent">{touched ? '' : t('← arrasta →', '← drag →')}</span>
            <span>{formatSalto(max, '')}</span>
          </div>
        </div>
      </div>

      {/* − e + por cima do botão; em paisagem, um de cada lado dele */}
      <div className="flex flex-wrap gap-4 [@media(max-height:640px)]:gap-3 short:flex-nowrap">
        <StepButton label={t('Um passo abaixo', 'One step down')} onStep={(by) => { setTouched(true); setValue((now) => snap(now - by * step)); }}>
          <Minus className="size-9" strokeWidth={4} />
        </StepButton>
        <button
          type="button"
          onClick={jump}
          disabled={sent || !touched}
          className="key key-accent order-last basis-full rounded-3xl py-6 font-display text-3xl [--key-depth:10px] disabled:opacity-50 [@media(max-height:640px)]:py-4 [@media(max-height:640px)]:text-2xl short:order-none short:basis-1/2 short:py-1 short:text-xl"
        >
          {touched ? t(`SALTAR PARA ${formatSalto(value, '')}`, `JUMP TO ${formatSalto(value, '')}`) : t('ESCOLHE O NÚMERO', 'PICK A NUMBER')}
        </button>
        <StepButton label={t('Um passo acima', 'One step up')} onStep={(by) => { setTouched(true); setValue((now) => snap(now + by * step)); }}>
          <Plus className="size-9" strokeWidth={4} />
        </StepButton>
      </div>
    </div>
  );
}

// Marcador do cabeçalho no REVEAL: os pontos só sobem quando a TV mostra o resultado.
export function SaltoHeaderScore({ round, team, className }) {
  const shown = useRevealStep(round, [BEAT.result]) >= 1;
  const delta = round.phaseData?.perTeam?.find((entry) => entry.teamId === team.teamId)?.delta || 0;
  return <ScoreNumber value={shown ? team.score : team.score - delta} className={className} />;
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
        subtitle={t('Olha para a TV: a ponte aguenta?', 'Watch the TV: will the bridge hold?')}
        tone="accent"
      >
        <div className="screen rounded-2xl px-6 py-2 font-display text-4xl">{formatSalto(mine.guess, data.unit)}</div>
      </PhoneScreen>
    );
  }
  const gap = formatGap(data.answer, mine.guess, data.unit);
  const right = formatSalto(data.answer, data.unit);
  const guess = formatSalto(mine.guess, data.unit);
  const sums = t(`Era ${right} · disseste ${guess}`, `It was ${right} · you said ${guess}`);
  if (mine.over) {
    return <PhoneScreen title={t(`Caíste! Passaste por ${gap}`, `You fell! Over by ${gap}`)} subtitle={sums} tone="danger" animate="animate-shake" />;
  }
  return (
    <PhoneScreen
      title={mine.exact ? t('Em cheio!', 'Spot on!') : mine.rank === 1 ? t('Foste quem ficou mais perto!', 'You were the closest!') : t(`${mine.rank}.º mais perto`, `Closest: no. ${mine.rank}`)}
      subtitle={mine.exact ? t(`Era mesmo ${right}`, `It really was ${right}`) : sums}
      tone={mine.delta > 0 ? 'success' : 'neutral'}
      confetti={mine.exact || mine.rank === 1}
      animate="animate-pop-in"
    >
      <Points value={mine.delta} />
    </PhoneScreen>
  );
}
