import { Check, X } from 'lucide-react';
import { ANSWER_LABELS } from '../config';

const COLORS = ['key-0', 'key-1', 'key-2', 'key-3'];

const STATES = {
  idle: '',
  selected: 'ring-4 ring-cream',
  locked: 'opacity-60',
  correct: 'key-success ring-4 ring-cream animate-pop-in',
  wrong: 'key-danger animate-shake',
  dimmed: 'key-quiet opacity-60',
};

const SIZES = {
  lg: 'min-h-[clamp(3.25rem,11dvh,6rem)] px-4 py-2 text-lg short:min-h-14 short:text-base',
  md: 'min-h-[clamp(2.75rem,7.6dvh,3.75rem)] px-3.5 py-1 text-base',
};

// Botão de resposta colorido por índice (A/B/C/D). `index % 4` garante que
// nunca rebenta com listas maiores. Estados: idle | selected | locked |
// correct | wrong | dimmed. O ícone acompanha a cor: o estado lê-se sem ela.
export function AnswerButton({ index, label, state = 'idle', onClick, disabled, size = 'lg' }) {
  const color = ['correct', 'wrong', 'dimmed'].includes(state) ? '' : COLORS[index % 4];
  const letter = ANSWER_LABELS[index % ANSWER_LABELS.length];

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-pressed={state === 'selected'}
      className={`key flex w-full items-center gap-4 rounded-2xl text-left font-bold disabled:pointer-events-none ${SIZES[size]} ${color} ${STATES[state]}`}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-ink font-display text-cream">
        {state === 'correct' ? <Check strokeWidth={4} /> : state === 'wrong' ? <X strokeWidth={4} /> : letter}
      </span>
      <span className="min-w-0 flex-1 break-words leading-tight">{label}</span>
      {state === 'selected' && <Check className="size-7 shrink-0 badge-stamp" strokeWidth={4} aria-hidden="true" />}
    </button>
  );
}
