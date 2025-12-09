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
        ${config.bg}
        ${showCorrect && isCorrect ? 'ring-8 ring-yellow-300 scale-105' : ''}
        rounded-2xl p-${variant === 'tv' ? '8' : '4'} shadow-xl
        text-white
        transform transition-all duration-300
        relative overflow-hidden
      `}
    >
      <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent" />
      
      <div className="relative z-10">
        {/* Main content */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-4">
            <span className={`font-black ${variant === 'tv' ? 'text-5xl' : 'text-2xl'}`}>
              {config.emoji} {config.label}
            </span>
            <span className={`font-bold ${variant === 'tv' ? 'text-4xl' : 'text-xl'}`}>
              {answer}
            </span>
            {showCorrect && isCorrect && (
              <span className={`${variant === 'tv' ? 'text-6xl' : 'text-3xl'} animate-pulse`}>✓</span>
            )}
          </div>
          
          {variant === 'admin' && (
            <span className="bg-white/30 px-4 py-1 rounded-full font-bold">
              {players.length} player{players.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* Players who chose this answer (admin only) */}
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

