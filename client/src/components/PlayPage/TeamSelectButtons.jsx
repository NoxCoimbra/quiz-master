/**
 * Team selection buttons for Life Stealer round
 * Players choose which team to steal points from
 */
function TeamSelectButtons({ teams, onSelectTeam, hasSelected }) {
  if (!teams || teams.length === 0) {
    return (
      <div className="w-full p-6 bg-gray-800 rounded-xl text-center">
        <p className="text-gray-400">No teams available to steal from</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4">
      <div className="text-center mb-4 p-3 bg-purple-600 rounded-xl">
        <p className="text-sm font-bold">💀 Choose your victim!</p>
        <p className="text-xs mt-1">Steal points from another team</p>
      </div>

      {teams.map((team) => (
        <button
          key={team.id}
          onClick={() => onSelectTeam(team.id)}
          disabled={hasSelected}
          className={`
            w-full p-6 rounded-2xl
            bg-gradient-to-r from-red-600 to-purple-600
            hover:from-red-700 hover:to-purple-700
            text-white font-bold text-xl
            shadow-xl
            transform transition-all duration-150
            active:scale-95
            ${hasSelected ? 'opacity-50 cursor-not-allowed' : ''}
            relative overflow-hidden
          `}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent" />
          <div className="relative z-10 flex justify-between items-center">
            <span>{team.name}</span>
            <span className="text-yellow-400 font-bold">{team.score} pts</span>
          </div>
        </button>
      ))}

      {hasSelected && (
        <div className="text-center mt-4">
          <p className="text-lg text-green-400 animate-pulse">
            Victim selected! 💀
          </p>
        </div>
      )}
    </div>
  );
}

export default TeamSelectButtons;

