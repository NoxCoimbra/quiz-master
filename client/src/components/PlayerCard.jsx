import { Trash } from 'lucide-react';

function PlayerCard({ player, rank, variant = 'default', onRemove }) {
  const getRankDisplay = () => {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    if (rank === 3) return '🥉';
    return `#${rank}`;
  };

  const getBgColor = () => {
    if (variant === 'podium') {
      if (rank === 1) return 'bg-yellow-100';
      if (rank === 2) return 'bg-gray-100';
      if (rank === 3) return 'bg-orange-100';
      return 'bg-gray-50';
    }
    return player.currentAnswer !== null ? 'bg-green-50 border-2 border-green-300' : 'bg-gray-50';
  };

  return (
    <div className={`flex items-center justify-between p-4 rounded-lg ${getBgColor()}`}>
      <div className="flex items-center space-x-3">
        <span className={`${variant === 'podium' ? 'text-3xl' : 'text-xl'} font-bold text-gray-400`}>
          {getRankDisplay()}
        </span>
        {player.image && (
          <img 
            src={player.image} 
            alt={player.name}
            className="w-10 h-10 rounded-full object-cover border-2 border-gray-300"
          />
        )}
        <div>
          <p className={`font-bold ${variant === 'podium' ? 'text-xl' : ''}`}>{player.name}</p>
          <p className="text-sm text-gray-500">Score: {player.score}</p>
        </div>
      </div>
      <div>
        {variant === 'default' && (
          player.currentAnswer !== null ? (
            <span className="text-green-600 text-2xl">✓</span>
          ) : (
            <span className="text-gray-300 text-2xl">⏳</span>
          )
        )}
        
        <span className="font-bold text-2xl text-green-600">{player.score}</span>
        <Trash className="w-6 h-6 text-gray-400 cursor-pointer mr-2" onClick={onRemove} />
      </div>
    </div>
  );
}

export default PlayerCard;

