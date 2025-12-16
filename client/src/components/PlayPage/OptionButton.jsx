import { BUZZER_CONFIG } from '../../utils/constants';

function OptionButton({ index, isSelected, isDisabled, onClick }) {
  const config = BUZZER_CONFIG[index];

  return (
    <button
      onClick={onClick}
      disabled={isDisabled}
      className={`
        ${config.backgroundColor} 
        h-20 rounded-2xl
        text-white font-black text-2xl
        shadow-xl
        transform transition-all duration-150
        active:scale-95
        ${isSelected ? `ring-8 ${config.borderColor}` : ''}
        ${isDisabled ? 'opacity-50 cursor-not-allowed' : 'active:shadow-inner'}
        relative overflow-hidden
        w-full
      `}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent" />
      <span className="relative z-10">{config.label}</span>
    </button>
  );
}

export default OptionButton;
