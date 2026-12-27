import { useId } from 'react';
import { NAME_MAX, cutName, nameLength } from '../lib/names';

const COUNTER_FROM = NAME_MAX - 4;

// Campo de nome: para no limite e, perto dele, mostra quantos caracteres já leva.
export function NameInput({ value, onChange, className = '', ...props }) {
  const counterId = useId();
  const length = nameLength(value);
  const showCounter = length >= COUNTER_FROM;
  return (
    <div className="relative w-full">
      <input
        {...props}
        value={value}
        onChange={(e) => onChange(cutName(e.target.value))}
        // maxLength conta unidades UTF-16 (um emoji vale 2 ou mais): só tranca com o nome cheio
        maxLength={length >= NAME_MAX ? value.length : undefined}
        aria-describedby={showCounter ? counterId : undefined}
        className={`field w-full ${className}`}
      />
      {showCounter && (
        <span id={counterId} className="absolute right-2 top-full text-xs font-bold leading-4 text-cream/85">
          {length}/{NAME_MAX}
        </span>
      )}
    </div>
  );
}
