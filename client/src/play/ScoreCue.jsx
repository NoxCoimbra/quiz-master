import { useStore } from '../state/store';

// "+10" / "−25" a saltar do marcador quando os meus pontos mudam. O dreno da
// Contagem Final (um por segundo) fica de fora; no Salto o resultado só se
// conta depois de a TV o mostrar (SaltoReveal).
export function ScoreCue({ teamId }) {
  const cue = useStore((s) => s.lastScoreCue);
  const roundType = useStore((s) => s.round?.roundType);
  if (!cue || roundType === 'salto' || cue.teamId !== teamId || !cue.delta || cue.reason === 'contagem:dreno') return null;
  const gain = cue.delta > 0;
  return (
    <span
      key={cue.seq}
      aria-hidden="true"
      className={`score-fly pointer-events-none absolute right-0 top-[calc(100%+0.6rem)] z-30 whitespace-nowrap rounded-xl border-2 border-cream px-3 py-1 font-display text-xl text-white shadow-lg ${gain ? 'bg-success' : 'bg-danger'}`}
    >
      {gain ? `+${cue.delta}` : `−${Math.abs(cue.delta)}`}
    </span>
  );
}
