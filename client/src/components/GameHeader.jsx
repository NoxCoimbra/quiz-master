function GameHeader({ playerName, score, status, questionNumber, totalQuestions }) {
  return (
    <div className="relative bg-white/20 mx-4 shadow-2xl p-2 z-10 rounded-3xl my-2">      
      <div className="flex justify-between items-center relative z-10">
        <h2 className="text-xl font-bold text-white drop-shadow-lg pl-2">{playerName}</h2>
        
        <div className="flex items-center space-x-3">
          {questionNumber && totalQuestions && (
            <span className="text-sm text-white/90 bg-white/10 px-2 py-1 rounded-lg">
              Q {questionNumber}/{totalQuestions}
            </span>
          )}
          <div className={`text-sm px-4 py-2 rounded-full font-bold shadow-lg ${
            status === 'live' 
              ? 'bg-green-600 animate-pulse ring-2 ring-green-400' 
              : 'bg-gray-700'
          } text-white`}>
            {status === 'live' ? '🔴 LIVE' : '⏸ Waiting'}
          </div>
        </div>
      </div>
    </div>
  );
}

export default GameHeader;