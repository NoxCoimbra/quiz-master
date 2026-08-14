import { ANSWER_LABELS } from '../config';

const COLORS = ['bg-answer-0', 'bg-answer-1', 'bg-answer-2', 'bg-answer-3'];

// Botão de resposta colorido por índice (A/B/C/D). `index % 4` garante que
// nunca rebenta com listas maiores. Estados: idle | selected | locked |
// correct | wrong | dimmed.
export function AnswerButton({ index, label, state = 'idle', onClick, disabled, size = 'lg' }) {
  const color = COLORS[index % 4];
  const letter = ANSWER_LABELS[index % ANSWER_LABELS.length];

  const stateClasses = {
    idle: `${color} text-white`,
    selected: `${color} text-white ring-4 ring-white scale-[0.98]`,
    locked: `${color} text-white opacity-60`,
    correct: 'bg-success text-white ring-4 ring-white animate-pop-in',
    wrong: 'bg-danger text-white animate-shake',
    dimmed: 'bg-stage-700 text-white/40',
  };

  const sizes = {
    lg: 'min-h-20 px-5 text-lg',
    md: 'min-h-14 px-4 text-base',
  };

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center gap-4 rounded-2xl font-bold shadow-lg transition-all active:scale-95 disabled:pointer-events-none ${sizes[size]} ${stateClasses[state]}`}
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-black/25 font-display">
        {letter}
      </span>
      <span className="flex-1 text-left leading-tight">{label}</span>
    </button>
  );
}
