function GameHeader({ playerName, score, status, questionNumber, totalQuestions }) {
  return (
    <div className="bg-gray-800 p-3 shadow-lg">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-lg font-bold text-white">{playerName}</h2>
          <p className="text-xs text-gray-400">Score: {score}</p>
        </div>
        <div className="flex items-center space-x-4">
          {questionNumber && totalQuestions && (
            <span className="text-xs text-gray-400">
              {questionNumber}/{totalQuestions}
            </span>
          )}
          <div className={`text-xs px-3 py-1 rounded-full ${
            status === 'live' ? 'bg-green-600' : 'bg-gray-600'
          } text-white`}>
            {status === 'live' ? '🔴 LIVE' : '⏸ Waiting'}
          </div>
        </div>
      </div>
    </div>
  );
}

export default GameHeader;

