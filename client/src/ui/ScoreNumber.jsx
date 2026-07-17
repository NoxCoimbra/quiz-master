import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

export function ScoreNumber({ value, className = '' }) {
  const display = useAnimatedNumber(value);
  return <span className={`tabular-nums ${className}`}>{display}</span>;
}
