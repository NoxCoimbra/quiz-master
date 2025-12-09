import PlayerCard from './PlayerCard';

function Leaderboard({ players, variant = 'list', title = '🏆 LEADERBOARD 🏆' }) {
  if (variant === 'podium') {
    return (
      <div className="flex flex-col items-center">
        <h2 className="text-7xl font-black mb-12">{title}</h2>
        
        {/* Podium */}
        <div className="flex items-end justify-center space-x-8 mb-12">
          {/* 2nd Place */}
          {players[1] && (
            <div className="text-center">
              <div className="bg-gray-400 rounded-t-3xl p-8 h-48 flex flex-col items-center justify-end shadow-2xl">
                <div className="text-6xl mb-2">🥈</div>
                <div className="text-3xl font-bold">{players[1].name}</div>
                <div className="text-4xl font-black">{players[1].score}</div>
              </div>
              <div className="bg-gray-600 h-12 rounded-b-xl" />
            </div>
          )}

          {/* 1st Place */}
          {players[0] && (
            <div className="text-center">
              <div className="bg-yellow-500 rounded-t-3xl p-8 h-64 flex flex-col items-center justify-end shadow-2xl">
                <div className="text-8xl mb-4 animate-bounce">🥇</div>
                <div className="text-4xl font-bold">{players[0].name}</div>
                <div className="text-5xl font-black">{players[0].score}</div>
              </div>
              <div className="bg-yellow-700 h-12 rounded-b-xl" />
            </div>
          )}

          {/* 3rd Place */}
          {players[2] && (
            <div className="text-center">
              <div className="bg-orange-600 rounded-t-3xl p-8 h-40 flex flex-col items-center justify-end shadow-2xl">
                <div className="text-5xl mb-2">🥉</div>
                <div className="text-2xl font-bold">{players[2].name}</div>
                <div className="text-3xl font-black">{players[2].score}</div>
              </div>
              <div className="bg-orange-800 h-12 rounded-b-xl" />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 w-full max-w-4xl">
      <h2 className="text-7xl font-black mb-8 text-center">{title}</h2>
      {players.slice(0, 10).map((player, index) => {
        const rank = index + 1;
        const bgColor = rank === 1 ? 'bg-yellow-500' : 
                       rank === 2 ? 'bg-gray-400' : 
                       rank === 3 ? 'bg-orange-600' : 'bg-white/10';
        
        return (
          <div
            key={player.id}
            className={`${bgColor} backdrop-blur-lg rounded-2xl p-6 shadow-xl transform transition-all ${rank <= 3 ? 'scale-105' : ''}`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-6">
                <span className="text-5xl font-black w-16">
                  {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`}
                </span>
                <span className="text-4xl font-bold">{player.name}</span>
              </div>
              <span className="text-5xl font-black">{player.score}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default Leaderboard;

