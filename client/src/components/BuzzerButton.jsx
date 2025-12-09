import { BUZZER_CONFIG } from '../utils/constants';

function BuzzerButton({ index, isSelected, isDisabled, onClick, variant = 'rectangle' }) {
  const config = BUZZER_CONFIG[index];

  if (variant === 'circle') {
    return (
      <button
        onClick={onClick}
        disabled={isDisabled}
        className={`
          ${config.bg} ${config.hover}
          w-48 h-48 rounded-full
          text-white font-black text-4xl
          shadow-2xl
          transform transition-all duration-150
          active:scale-95
          ${isSelected ? `ring-8 ${config.ring}` : ''}
          ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'active:shadow-inner'}
          relative overflow-hidden
        `}
      >
        <div className="absolute inset-0 rounded-full bg-gradient-to-b from-white/20 to-transparent" />
        <span className="relative z-10">{config.emoji}</span>
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      disabled={isDisabled}
      className={`
        ${config.bg} ${config.hover}
        h-24 rounded-2xl
        text-white font-black text-3xl
        shadow-xl
        transform transition-all duration-150
        active:scale-95
        ${isSelected ? `ring-8 ${config.ring}` : ''}
        ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'active:shadow-inner'}
        relative overflow-hidden
      `}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent" />
      <span className="relative z-10">{config.emoji}</span>
    </button>
  );
}

export default BuzzerButton;

