import { BUZZER_CONFIG } from '../utils/constants';
import { Check } from 'lucide-react';

function AnswerOption({ 
  answer, 
  index, 
  isCorrect, 
  showCorrect, 
  players = [],
  teams = [], // Array of { teamId, teamName, teamImage, points, isCorrect }
  showAnswer = false, // Whether answer is revealed
  variant = 'tv', // 'tv' or 'admin'
  orderPosition = null, // For ordering round: 1, 2, 3, 4 indicating correct position
}) {
  const config = BUZZER_CONFIG[index];

  // Determine if this is showing ordering result
  const showOrderPosition = orderPosition !== null;
  
  // Calculate brightness based on number of teams that selected this answer
  const hasTeams = teams && teams.length > 0;
  const brightnessClass = hasTeams && !showAnswer 
    ? 'brightness-125 scale-105' // Brighter when teams answer (before reveal)
    : '';
  
  // Calculate blur - less blur when teams have answered
  const blurClass = hasTeams && !showAnswer
    ? 'backdrop-blur-sm' // Less blur when teams answer
    : 'backdrop-blur-lg';

  return (
    <div
      className={`
        ${showCorrect && isCorrect ? 'ring-8 ring-yellow-300 scale-105' : ''}
        ${showOrderPosition ? 'ring-4 ring-green-400' : ''}
        ${brightnessClass}
        rounded-3xl p-${variant === 'tv' ? '8' : '4'} shadow-xl
        bg-[#FFFAFA] border-2 ${config.borderColor}
        font-body w-full transition-all duration-300 relative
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
      
      {/* Teams that selected this answer - Show with brightness before reveal, with points after */}
      {variant === 'tv' && teams && teams.length > 0 && (
        <div className={`mt-4 flex flex-wrap gap-2 ${showAnswer ? 'justify-between items-center' : 'justify-center'}`}>
          {teams.map((team) => (
            <div 
              key={team.teamId}
              className={`flex items-center gap-2 ${showAnswer ? 'bg-white/30 backdrop-blur-lg px-4 py-2 rounded-xl border-2' : 'bg-white/40 backdrop-blur-md px-3 py-1 rounded-full'} transition-all duration-300`}
              style={{
                borderColor: showAnswer 
                  ? (team.isCorrect ? '#10b981' : '#ef4444')
                  : 'rgba(255, 255, 255, 0.5)'
              }}
            >
              {team.teamImage ? (
                <img 
                  src={team.teamImage} 
                  alt={team.teamName}
                  className="w-8 h-8 rounded-full object-cover border border-white"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-white text-xs font-bold">
                  {team.teamName.charAt(0).toUpperCase()}
                </div>
              )}
              <span className={`font-bold ${showAnswer ? 'text-lg' : 'text-sm'} text-white`}>
                {team.teamName}
              </span>
              {showAnswer && (
                <span className={`text-lg font-black ${team.isCorrect ? 'text-green-300' : 'text-red-300'}`}>
                  {team.points > 0 ? `+${team.points}` : team.points}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default AnswerOption;

