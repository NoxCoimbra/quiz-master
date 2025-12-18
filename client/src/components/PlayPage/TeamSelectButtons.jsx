/**
 * Team selection buttons for Life Stealer round
 * Players choose which team to steal points from
 */
function TeamSelectButtons({ teams, onSelectTeam, hasSelected, stealPoints = 10 }) {
  if (!teams || teams.length === 0) {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="p-8 bg-gray-800/80 backdrop-blur rounded-2xl text-center border-2 border-gray-600">
          <div className="text-6xl mb-4">⏳</div>
          <p className="text-gray-300 text-lg">Loading teams...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md mx-auto space-y-4">
      {/* Header */}
      <div className="text-center p-6 bg-gradient-to-r from-purple-900 to-red-900 rounded-2xl border-2 border-purple-500 shadow-lg">
        <div className="text-5xl mb-3 animate-bounce">💀</div>
        <h2 className="text-2xl font-black text-white mb-2">STEAL TIME!</h2>
        <p className="text-purple-200">Choose a team to steal <span className="text-yellow-400 font-bold">{stealPoints} points</span> from</p>
      </div>

      {/* Team Buttons */}
      <div className="space-y-3">
        {teams.map((team) => (
          <button
            key={team.id}
            onClick={() => onSelectTeam(team.id)}
            disabled={hasSelected}
            className={`
              w-full p-5 rounded-2xl
              bg-gradient-to-r from-red-600 via-purple-600 to-red-600
              hover:from-red-500 hover:via-purple-500 hover:to-red-500
              text-white font-bold text-xl
              shadow-xl border-2 border-red-400/50
              transform transition-all duration-200
              hover:scale-[1.02] active:scale-95
              ${hasSelected ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
              relative overflow-hidden
            `}
          >
            {/* Shine effect */}
            <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent pointer-events-none" />
            
            <div className="relative z-10 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <span className="text-2xl">🎯</span>
                <span className="text-lg">{team.name}</span>
              </div>
              <div className="bg-black/30 px-3 py-1 rounded-full">
                <span className="text-yellow-400 font-bold">{team.score} pts</span>
              </div>
            </div>
          </button>
        ))}
      </div>

      {hasSelected && (
        <div className="text-center p-4 bg-green-900/50 rounded-xl border-2 border-green-500">
          <div className="text-4xl mb-2">✅</div>
          <p className="text-lg text-green-400 font-bold">
            Points stolen! 💰
          </p>
        </div>
      )}
    </div>
  );
}

export default TeamSelectButtons;

