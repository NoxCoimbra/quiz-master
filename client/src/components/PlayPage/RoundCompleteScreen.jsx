/**
 * RoundCompleteScreen - Shows round completion with different styles per round type
 */
function RoundCompleteScreen({ 
  roundType, 
  score, 
  streakCount, 
  totalCorrect,
  lifePoints,
  isEliminated 
}) {
  if (roundType === 'streak') {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-b from-purple-900 via-pink-900 to-gray-900 z-20">
        <div className="text-center">
          <div className="text-9xl mb-6 animate-bounce">🔥</div>
          <h3 className="text-4xl font-bold mb-4">Ronda Streak Terminada!</h3>
          <div className="space-y-3">
            <p className="text-3xl font-bold text-yellow-400">Pontuação Total: {score}</p>
            <p className="text-xl text-purple-300">Streak Final: {streakCount}</p>
            <p className="text-lg text-gray-300">Respostas Corretas: {totalCorrect}</p>
          </div>
          <p className="text-gray-400 mt-6">À espera de outros jogadores...</p>
        </div>
      </div>
    );
  }

  if (roundType === 'decreasing') {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-b from-gray-900 via-red-900/50 to-gray-900 z-20">
        <div className="text-center">
          {!isEliminated ? (
            <>
              <div className="text-9xl mb-6 animate-bounce">👑</div>
              <h3 className="text-5xl font-black mb-4 bg-gradient-to-r from-yellow-400 to-orange-400 bg-clip-text text-transparent">
                VITÓRIA!
              </h3>
              <div className="space-y-4">
                <p className="text-3xl font-bold text-green-400">
                  🏆 Sobreviveste ao Final Countdown! 🏆
                </p>
                <div className="p-4 bg-green-900/50 rounded-xl border-2 border-green-500">
                  <p className="text-xl text-green-300">Pontos de Vida Restantes</p>
                  <p className="text-4xl font-black text-green-400">{Math.floor(lifePoints || 0)} HP</p>
                </div>
                <p className="text-2xl text-yellow-300">Pontuação Final: {score}</p>
              </div>
            </>
          ) : (
            <>
              <div className="text-9xl mb-6">💀</div>
              <h3 className="text-4xl font-bold mb-4 text-red-400">Ronda Terminada</h3>
              <div className="space-y-3">
                <p className="text-2xl text-gray-300">Foste eliminado, mas até estiveste bem (apenas não o suficiente)!</p>
                <p className="text-xl text-gray-400">Pontuação Final: {score}</p>
              </div>
            </>
          )}
          <p className="text-gray-500 mt-8 animate-pulse">À espera da próxima ronda...</p>
        </div>
      </div>
    );
  }

  // Default round complete
  return (
    <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-b from-purple-900 to-gray-900 z-20">
      <div className="text-center">
        <div className="text-6xl mb-4">🏆</div>
        <h3 className="text-3xl font-bold mb-4">Ronda Terminada!</h3>
        <p className="text-2xl font-bold text-yellow-400">A tua Pontuação: {score}</p>
        <p className="text-gray-400 mt-4">Prepara-te para a próxima ronda!</p>
      </div>
    </div>
  );
}

export default RoundCompleteScreen;

