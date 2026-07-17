import { useServerTimer } from '../hooks/useServerTimer';

// Anel de countdown SVG a partir de um deadline absoluto do servidor.
export function TimerRing({ deadline, totalMs, size = 88 }) {
  const remainingMs = useServerTimer(deadline);
  const ratio = totalMs > 0 ? Math.min(1, remainingMs / totalMs) : 0;
  const seconds = Math.ceil(remainingMs / 1000);
  const r = 40;
  const circumference = 2 * Math.PI * r;
  const urgent = seconds <= 5 && seconds > 0;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="-rotate-90" width={size} height={size}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={urgent ? 'var(--color-danger)' : 'var(--color-accent)'}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
        />
      </svg>
      <div
        className={`absolute inset-0 flex items-center justify-center font-display text-3xl ${
          urgent ? 'text-danger animate-pulse' : 'text-white'
        }`}
      >
        {deadline ? seconds : '–'}
      </div>
    </div>
  );
}
