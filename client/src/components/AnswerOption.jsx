import { BUZZER_CONFIG } from '../utils/constants';

function AnswerOption({ 
  answer, 
  index, 
  isCorrect, 
  showCorrect, 
  players = [],
  variant = 'tv' // 'tv' or 'admin'
}) {
  const config = BUZZER_CONFIG[index];

  return (
    <div
      className={`
        ${showCorrect && isCorrect ? 'ring-8 ring-yellow-300 scale-105' : ''}
        rounded-2xl p-${variant === 'tv' ? '8' : '4'} shadow-xl
        bg-[#FFFAFA] border-2 ${config.borderColor}
        font-body
      `}
    >
      
      <div className="flex w-full justify-between items-center">
        <div className="flex items-center gap-2">
          <span className={`${config.backgroundColor} w-4 h-4 rounded-full text-white`}>{config.label}</span>
          <h6 className={`${variant === 'tv' ? 'text-5xl' : 'text-2xl'} font-bold text-black`}>{answer}</h6>
        </div>
        {showCorrect && isCorrect && (
          <span className={`${variant === 'tv' ? 'text-6xl' : 'text-3xl'} animate-pulse text-[#FFFAFA] p-2 rounded-full ${config.backgroundColor}`}><Check/></span>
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

