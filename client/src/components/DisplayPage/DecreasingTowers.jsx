/**
 * DecreasingTowers - Tower visualization for Final Countdown round on Display page
 * Shows life points as towers that decrease in real-time
 */
function DecreasingTowers({ 
  teams, 
  decreasingLifePoints, 
  eliminatedTeams, 
  teamAnswerStatus, 
  showAnswer 
}) {
  const renderTower = (team, index) => {
    const lifePoints = decreasingLifePoints[team.id] || 0;
    const allCurrentLifePoints = Object.values(decreasingLifePoints);
    const maxLife = Math.max(100, ...allCurrentLifePoints, lifePoints);
    const heightPercent = Math.max(5, (lifePoints / maxLife) * 100);
    const isEliminated = eliminatedTeams.has(team.id) || lifePoints <= 0;
    const answerStatus = teamAnswerStatus.get(team.id) || { answered: false, isCorrect: null };
    const hasAnswered = answerStatus.answered;
    const isCorrect = answerStatus.isCorrect;
    
    // Determine tower color based on state
    let towerColorClass = '';
    let towerBorderClass = 'border-4 border-gray-600';
    
    if (isEliminated) {
      towerColorClass = 'bg-gray-600';
      towerBorderClass = 'border-4 border-gray-500';
    } else if (showAnswer && hasAnswered) {
      // Answer revealed - show green for correct, red for wrong
      if (isCorrect === true) {
        towerColorClass = 'bg-gradient-to-t from-green-600 to-green-400';
        towerBorderClass = 'border-4 border-green-400';
      } else if (isCorrect === false) {
        towerColorClass = 'bg-gradient-to-t from-red-700 to-red-500';
        towerBorderClass = 'border-4 border-red-500';
      } else {
        // Fallback
        towerColorClass = heightPercent > 60 
          ? 'bg-gradient-to-t from-green-600 to-green-400' 
          : heightPercent > 30 
            ? 'bg-gradient-to-t from-yellow-600 to-yellow-400' 
            : 'bg-gradient-to-t from-red-700 to-red-500';
      }
    } else if (hasAnswered) {
      // Answered but not revealed - blocked state
      towerColorClass = heightPercent > 60 
        ? 'bg-gradient-to-t from-green-600 to-green-400' 
        : heightPercent > 30 
          ? 'bg-gradient-to-t from-yellow-600 to-yellow-400' 
          : 'bg-gradient-to-t from-red-700 to-red-500';
      towerBorderClass = 'border-4 border-blue-400';
    } else {
      // Not answered - normal decreasing state
      towerColorClass = heightPercent > 60 
        ? 'bg-gradient-to-t from-green-600 to-green-400' 
        : heightPercent > 30 
          ? 'bg-gradient-to-t from-yellow-600 to-yellow-400' 
          : 'bg-gradient-to-t from-red-700 to-red-500 animate-pulse';
    }
    
    return (
      <div key={team.id} className="flex flex-col items-center" style={{ minWidth: '140px' }}>
        {/* Player image */}
        <div className="mb-4">
          {team.image ? (
            <img 
              src={team.image} 
              alt={team.name}
              className="w-24 h-24 rounded-full object-cover border-4 border-white shadow-xl"
            />
          ) : (
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 border-4 border-white shadow-xl flex items-center justify-center text-white text-3xl font-bold">
              {team.name.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        
        {/* Tower */}
        <div className={`relative w-24 h-[75vh] bg-gray-800/80 rounded-t-xl overflow-hidden ${towerBorderClass} shadow-2xl`}>
          {/* Life bar */}
          <div
            className={`absolute bottom-0 left-0 right-0 transition-all duration-300 ${towerColorClass}`}
            style={{ height: `${heightPercent}%` }}
          >
            {/* Animated decreasing effect */}
            {!hasAnswered && !isEliminated && (
              <div className="absolute inset-0 bg-gradient-to-t from-transparent to-white/20"></div>
            )}
            {/* Blocked indicator */}
            {hasAnswered && !showAnswer && (
              <div className="absolute inset-0 bg-blue-500/30 flex items-center justify-center">
                <span className="text-2xl">🔒</span>
              </div>
            )}
          </div>
          
          {/* Life points number overlay */}
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={`text-4xl font-black ${isEliminated ? 'text-gray-400' : 'text-white'} drop-shadow-lg`}>
              {isEliminated ? '💀' : Math.floor(lifePoints)}
            </span>
          </div>
        </div>
        
        {/* Team name */}
        <div className={`mt-4 px-4 py-2 rounded-xl text-center ${
          isEliminated 
            ? 'bg-gray-700/80 text-gray-400' 
            : hasAnswered && !showAnswer
              ? 'bg-blue-900/80 text-white'
              : showAnswer && isCorrect === true
                ? 'bg-green-900/80 text-white'
                : showAnswer && isCorrect === false
                  ? 'bg-red-900/80 text-white'
                  : 'bg-red-900/80 text-white'
        }`}>
          <p className="font-bold text-base truncate max-w-32">{team.name}</p>
          {isEliminated && <p className="text-xs text-red-400">ELIMINADO</p>}
          {hasAnswered && !showAnswer && <p className="text-xs text-blue-300">BLOQUEADO</p>}
          {showAnswer && isCorrect === true && <p className="text-xs text-green-300">✓ CORRETO</p>}
          {showAnswer && isCorrect === false && <p className="text-xs text-red-300">✗ ERRADO</p>}
        </div>
      </div>
    );
  };

  return (
    <div className="absolute inset-0 flex items-end justify-between px-12 pb-12 pointer-events-none">
      {/* Left side towers */}
      <div className="flex gap-8 items-end">
        {teams.slice(0, 2).map((team, index) => renderTower(team, index))}
      </div>

      {/* Right side towers */}
      <div className="flex gap-8 items-end">
        {teams.slice(2, 4).map((team, index) => renderTower(team, index + 2))}
      </div>
    </div>
  );
}

export default DecreasingTowers;

