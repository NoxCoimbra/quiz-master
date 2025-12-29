/**
 * DecreasingLifeBar - Life points bar for Final Countdown (Decreasing) Round
 * Shows real-time decreasing HP with visual feedback
 */
function DecreasingLifeBar({ 
  lifePoints, 
  decreasingPoints, 
  hasAnswered, 
  alivePlayers 
}) {
  const percentage = Math.max(2, Math.min(100, ((decreasingPoints || 0) / (lifePoints || 1)) * 100));
  const isLow = decreasingPoints < lifePoints * 0.3;
  const isMedium = decreasingPoints > lifePoints * 0.5;
  const isHigh = decreasingPoints > lifePoints * 0.25;

  return (
    <div className="bg-gradient-to-r from-red-900 via-orange-900 to-red-900 p-4 border-b-4 border-red-600 z-20">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg font-black text-red-200 tracking-wider">FINAL COUNTDOWN</span>
          </div>
          <div className="bg-black/40 px-4 py-1 rounded-full">
            <span className="text-xl font-black text-yellow-400">
              {Math.floor(decreasingPoints || 0)} HP
            </span>
          </div>
        </div>
        
        {/* Life points bar */}
        <div className="relative w-full bg-red-950/80 rounded-full h-8 overflow-hidden border-2 border-red-700">
          {/* Background pulse for urgency */}
          {!hasAnswered && isLow && (
            <div className="absolute inset-0 bg-red-600/30 animate-pulse"></div>
          )}
          
          {/* Life bar */}
          <div 
            className={`h-full transition-all duration-100 flex items-center relative ${
              hasAnswered 
                ? 'bg-gradient-to-r from-green-500 to-emerald-400' 
                : isMedium
                  ? 'bg-gradient-to-r from-yellow-500 to-orange-500'
                  : isHigh
                    ? 'bg-gradient-to-r from-orange-500 to-red-500'
                    : 'bg-gradient-to-r from-red-600 to-red-800'
            }`}
            style={{ width: `${percentage}%` }}
          >
            {/* Shine effect */}
            <div className="absolute inset-0 bg-gradient-to-b from-white/30 to-transparent"></div>
          </div>
          
          {/* Status text overlay */}
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={`text-sm font-black tracking-wider ${
              hasAnswered ? 'text-green-100' : 'text-white'
            } drop-shadow-lg`}>
              {hasAnswered ? 'Resposta bloqueada' : '⏳ Responde rápido...'}
            </span>
          </div>
        </div>
        
        {/* Status footer */}
        <div className="flex justify-between items-center mt-2 text-sm">
          {hasAnswered ? (
            <span className="text-green-400 font-bold animate-pulse">
              ✓ Resposta bloqueada - à espera de resultados
            </span>
          ) : (
            <span className="w-2"></span>
          )}
          <span className="text-red-300">
            {alivePlayers} jogadores restantes
          </span>
        </div>
      </div>
    </div>
  );
}

export default DecreasingLifeBar;

