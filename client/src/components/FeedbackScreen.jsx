/**
 * FeedbackScreen component - shows player if they got the answer right/wrong
 * Displays after each answer with points earned/lost
 */
function FeedbackScreen({
  isCorrect,
  points,
  selectedAnswer,
  currentRound,
  streakCount,
  streakBroken,
  timeBonus,
  responseTime,
  isFastest,
  correctPositions,
  totalPositions,
}) {
  const bgColor = selectedAnswer === 'skip' 
    ? 'bg-yellow-600/40' 
    : isCorrect 
      ? 'bg-green-600/40' 
      : 'bg-red-600/40';

  const icon = selectedAnswer === 'skip' ? '⏭️' : isCorrect ? '✅' : '❌';
  const title = selectedAnswer === 'skip' 
    ? (currentRound === 'streak' ? 'Malandrooo!' : 'Esqueceste-te?!') 
    : isCorrect ? 'Correto!' : 'Errado!';

  return (
    <div className={`h-full w-full z-20 absolute inset-0 flex items-center justify-center ${bgColor}`}>
      <div className="text-center p-8 animate-bounce">
        <div className="text-9xl mb-4">{icon}</div>
        <h3 className="text-4xl font-bold">{title}</h3>
        
        {isCorrect && points > 0 && (
          <div className="mt-4">
            <p className="text-5xl font-bold text-yellow-300">+{points} pts</p>
            
            {currentRound === 'streak' && (
              <div className="mt-4">
                <p className="text-3xl">🔥 Streak: {streakCount}</p>
                {streakCount > 3 && (
                  <p className="text-xl text-yellow-200 mt-2">NÃO FALHAS UMA! 🚀</p>
                )}
              </div>
            )}

            {/* Show time bonus breakdown for Category round */}
            {currentRound === 'category' && timeBonus > 0 && (
              <div className="mt-3 text-xl">
                <p>⚡ Bônus de Velocidade: +{timeBonus}</p>
                {responseTime && (
                  <p className="text-lg text-green-200">Tempo: {responseTime}s</p>
                )}  
              </div>
            )}
            
            {/* Show fastest indicator for Category round */}
            {currentRound === 'category' && isFastest && (
              <p className="text-2xl mt-2">🏃 Super Rápido!</p>
            )}

            {/* Show partial score for Ordering round */}
            {currentRound === 'ordering' && correctPositions !== undefined && (
              <div className="mt-3 text-xl">
                <p className="text-green-200">📊 Posições Corretas: {correctPositions}/{totalPositions}</p>
                {correctPositions === totalPositions && (
                  <p className="text-2xl mt-2">🎯 Ordem Perfeita!</p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Show partial score even if not fully correct */}
        {!isCorrect && currentRound === 'ordering' && correctPositions !== undefined && correctPositions > 0 && (
          <div className="mt-4">
            <p className="text-3xl font-bold text-yellow-300">+{points} pts</p>
            <p className="text-xl text-yellow-200 mt-2">📊 {correctPositions}/{totalPositions} posições correctas</p>
          </div>
        )}

        {/* Skip feedback */}
        {selectedAnswer === 'skip' && currentRound === 'streak' && (
          <div className="mt-4">
            <p className="text-3xl text-yellow-100">Streak Preservada: 🔥 {streakCount}</p>
            <p className="text-xl text-yellow-200 mt-2">Sem pontos, mas streak seguro!</p>
          </div>
        )}
        
        {/* No answer feedback for non-streak rounds */}
        {selectedAnswer === 'skip' && currentRound !== 'streak' && (
          <div className="mt-4">
            <p className="text-2xl text-yellow-100">Tempo esgotado!</p>
            <p className="text-4xl mt-2">🐢💨!</p>
          </div>
        )}

        {currentRound === 'streak' && streakBroken && (
          <div className="mt-4">
            <p className="text-2xl text-orange-200">💔 Streak Quebrada, tal como o meu coração!</p>
          </div>
        )}
              
        {!isCorrect && points < 0 && (
          <p className="text-3xl mt-4">{points} pts</p>
        )}
      </div>
    </div>
  );
}

export default FeedbackScreen;

