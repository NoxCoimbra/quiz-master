import { TimerRing } from '../../ui/TimerRing';

// Peças DOM partilhadas pelos HUDs das rondas com palco próprio. As zonas que
// ocupam têm de bater certo com a `region` do plano de câmara da ronda.

export const PANEL = 'rounded-[2.2rem] border-[3px] border-stage-line bg-stage-950/95 shadow-2xl';

// Barra do topo: rótulo + texto grande + (relógio | o que a ronda quiser).
export function QuestionBar({ kicker, text, round, right = null, showTimer = true }) {
  const long = (text?.length || 0) > 120;
  return (
    <div data-question-bar className={`${PANEL} flex items-center gap-6 px-8 py-[1.6vh] animate-slide-up`}>
      <div className="min-w-0 flex-1">
        <div className="text-[clamp(0.8rem,0.5vw+0.5rem,1.15rem)] font-bold uppercase tracking-[0.2em] text-accent">{kicker}</div>
        <h1 className={`font-display leading-[1.12] text-white ${long ? 'text-[clamp(1.25rem,1.35vw+0.6rem,2.3rem)]' : 'text-[clamp(1.5rem,1.9vw+0.7rem,3.1rem)]'}`}>
          {text}
        </h1>
      </div>
      {right}
      {/* reserva sempre o espaço: o texto não salta quando o relógio sai */}
      <div className="size-[104px] shrink-0">
        {showTimer && round.deadline && <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={104} />}
      </div>
    </div>
  );
}

// Faixa de destaque (vencedor, veredicto, …).
export function Banner({ children, tone = 'accent' }) {
  const tones = {
    accent: 'border-accent/60 text-accent',
    success: 'border-success/70 text-success',
    danger: 'border-danger/70 text-danger',
  };
  return (
    <div className={`self-center rounded-full border-2 bg-stage-950/92 px-8 py-2 font-display text-[clamp(1.2rem,1.3vw+0.6rem,2.2rem)] animate-pop-in ${tones[tone] || tones.accent}`}>
      {children}
    </div>
  );
}
