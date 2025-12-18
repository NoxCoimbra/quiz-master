import { BUZZER_CONFIG } from '../utils/constants';
import { Check } from 'lucide-react';

function AnswerOption({ 
  answer, 
  index, 
  isCorrect, 
  showCorrect, 
  players = [],
  variant = 'tv', // 'tv' or 'admin'
  orderPosition = null, // For ordering round: 1, 2, 3, 4 indicating correct position
}) {
  const config = BUZZER_CONFIG[index];

  // Determine if this is showing ordering result
  const showOrderPosition = orderPosition !== null;

  return (
    <div
      className={`
        ${showCorrect && isCorrect ? 'ring-8 ring-yellow-300 scale-105' : ''}
        ${showOrderPosition ? 'ring-4 ring-green-400' : ''}
        rounded-3xl p-${variant === 'tv' ? '8' : '4'} shadow-xl
        bg-[#FFFAFA] border-2 ${config.borderColor}
        font-body w-full transition-all duration-300
      `}
    >
      
      <div className="flex w-full justify-between items-center">
        <div className="flex items-center gap-4">
          <span className={`${config.backgroundColor} ${variant === 'tv' ? 'min-w-[80px] min-h-[80px] text-4xl' : 'min-w-[48px] min-h-[48px] text-2xl'} flex items-center justify-center rounded-full text-white font-bold`}>
            {config.label}
          </span>
          <h6 className={`${variant === 'tv' ? 'text-5xl' : 'text-2xl'} font-bold text-black`}>
            {answer}
          </h6>
        </div>
        
        {/* Standard correct answer indicator */}
        {showCorrect && isCorrect && (
          <span className={`${variant === 'tv' ? 'text-6xl' : 'text-3xl'} animate-pulse text-[#FFFAFA] p-2 rounded-full border-box ${config.backgroundColor}`}>
            <Check/>
          </span>
        )}

        {/* Ordering round position indicator */}
        {showOrderPosition && (
          <span className={`
            ${variant === 'tv' ? 'min-w-[60px] min-h-[60px] text-3xl' : 'min-w-[40px] min-h-[40px] text-xl'} 
            flex items-center justify-center rounded-full 
            bg-green-500 text-white font-bold shadow-lg
          `}>
            #{orderPosition}
          </span>
        )}

        {variant === 'admin' && players.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {players.map(player => (
              <span
                key={player.id}
                className="bg-white/20 backdrop-blur px-3 py-1 rounded-full text-sm"
              >
                {player.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default AnswerOption;

