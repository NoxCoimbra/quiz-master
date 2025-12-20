import BuzzButton from './PlayPage/BuzzButton';
import StandardOptions from './PlayPage/StandardOptions';
import TrueFalseButtons from './PlayPage/TrueFalseButtons';
import OrderingOptions from './PlayPage/OrderingOptions';

/**
 * RoundControls - Main component that decides which controls to show based on round type
 * 
 * Component Logic:
 * - Red Button Round: Show BuzzButton only (big red circular button)
 * - Streak Round: Show TrueFalseButtons (True/False)
 * - Memory Round: Show MemorySequence, then SequenceButtons (order 1-4)
 * - Ordering Round: Show OrderingQuestion (drag & drop)
 * - Life Stealer Round: Show StandardOptions for question, then TeamSelectButtons to steal
 * - All Other Rounds: Show StandardOptions (4 buttons A-D in column)
 */
function RoundControls({
  currentRound,
  hasAnswered,
  selectedAnswer,
  hasBuzzed,
  buzzedTeam,
  myTeamId,
  
  // Handlers
  onBuzzer,
  onBuzzIn,
  onBuzzAnswer,
  onOrderingSubmit,
  onMemoryAnswer,
  onStreakAnswer,
  onDecreasingAnswer,
  
  // Round-specific data
  orderingItems,
  memorySequence, // eslint-disable-line no-unused-vars
  memorySequenceComplete,
  memoryOptions, // eslint-disable-line no-unused-vars
  memoryQuestion,
  memoryMedia,
  sequenceDisplayTime, // eslint-disable-line no-unused-vars
  streakCount,
  totalCorrect,
  questionsRemaining,
  isEliminated,
  lifePoints, // eslint-disable-line no-unused-vars
}) {
  console.log('🎮 RoundControls rendered:', { 
    currentRound, 
    orderingItems, 
    hasAnswered,
    orderingItemsLength: orderingItems?.length
  });

  // Log which condition will be hit
  if (currentRound === 'ordering') {
    console.log('✅ Will render ORDERING round controls');
  } else if (currentRound === null || currentRound === undefined) {
    console.log('⚠️ WARNING: currentRound is', currentRound);
  }
  
  // ==========================================
  // RED BUTTON ROUND - Buzz in to answer
  // ==========================================
  if (currentRound === 'redButton') {
    // Someone else buzzed in
    if (buzzedTeam && buzzedTeam.teamId !== myTeamId) {
      return (
        <div className="w-full max-w-md mx-auto">
          <div className="text-center mb-4 p-4 bg-gray-700 rounded-xl">
            <p className="text-lg font-bold"> {buzzedTeam.teamName} clicou no botão!!! </p>
            <p className="text-sm text-gray-300">À espera da resposta...</p>
          </div>
        </div>
      );
    }

    // No one has buzzed yet - show buzz button
    if (!buzzedTeam && !hasBuzzed) {
      return (
        <div className="w-full max-w-md mx-auto">
          <div className="text-center mb-4 p-3 bg-red-600 rounded-xl">
            <p className="text-sm font-bold"> Clica no botão para responder primeiro!</p>
          </div>
          <div className="flex justify-center">
            <BuzzButton
              onClick={onBuzzIn}
              isDisabled={hasBuzzed}
            />
          </div>
        </div>
      );
    }

    // You buzzed in - show standard answer options
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-6">
          <div className="text-6xl mb-4">🔴</div>
          <h3 className="text-2xl font-bold mb-2">You Buzzed In!</h3>
          <p className="text-gray-400">Choose your answer quickly!</p>
        </div>

        <StandardOptions
          hasAnswered={hasAnswered}
          selectedAnswer={selectedAnswer}
          onAnswer={onBuzzAnswer}
        />
      </div>
    );
  }

  // ==========================================
  // STREAK ROUND - True/False rapid fire
  // ==========================================
  if (currentRound === 'streak') {
    return (
      <div className="w-full max-w-md mx-auto space-y-4">
        {/* 

        <div className="p-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-xl shadow-xl">
          <div className="flex items-center justify-center gap-4">
            <div>
              <p className="text-sm text-purple-200">Streak</p>
              <p className="text-4xl font-bold">🔥 {streakCount}</p>
            </div>
            <div className="h-12 w-px bg-purple-300"></div>
            <div>
              <p className="text-sm text-purple-200">Correct</p>
              <p className="text-2xl font-bold">{totalCorrect}</p>
            </div>
            <div className="h-12 w-px bg-purple-300"></div>
            <div>
              <p className="text-sm text-purple-200">Remaining</p>
              <p className="text-2xl font-bold">{questionsRemaining}</p>
            </div>
          </div>
        </div>
        Streak Progress Display */}

        <TrueFalseButtons
          hasAnswered={hasAnswered}
          selectedAnswer={selectedAnswer}
          onAnswer={onStreakAnswer}
        />
      </div>
    );
  }

  // ==========================================
  // MEMORY ROUND - Players WAIT during sequence, then answer
  // The sequence/video is shown ONLY on the TV Display
  // ==========================================
  if (currentRound === 'memory') {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="bg-gray-800 p-6 rounded-xl">
          {!memorySequenceComplete ? (
            // WAITING PHASE - Players watch the TV
            <div className="text-center py-8">
              <div className="text-7xl mb-6 animate-bounce">👀</div>
              <h3 className="text-2xl font-bold text-purple-300 mb-4">
                Watch the TV!
              </h3>
              <p className="text-gray-400 text-lg mb-6">
                {memoryMedia ? 'A video is playing...' : 'A sequence is being shown...'}
              </p>
              <div className="animate-pulse">
                <p className="text-purple-400 font-semibold">
                  Pay attention and memorize!
                </p>
              </div>
            </div>
          ) : (
            // ANSWER PHASE - Players can now answer
            <>
              <div className="text-center mb-6 p-4 bg-purple-700 rounded-xl">
                <p className="text-sm text-purple-200 mb-2">🧠 Memory Question:</p>
                <p className="text-lg font-bold text-white">{memoryQuestion}</p>
              </div>
              
              {/* Show standard A/B/C/D options */}
              <StandardOptions
                hasAnswered={hasAnswered}
                selectedAnswer={selectedAnswer}
                onAnswer={onMemoryAnswer}
              />
              
              {!hasAnswered && (
                <p className="text-center text-gray-400 text-sm mt-4">
                  Look at the TV for answer options!
                </p>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // ORDERING ROUND - Click buttons in order
  // ==========================================
  if (currentRound === 'ordering') {
    console.log('orderingItems', orderingItems);
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-4 p-3 bg-blue-600 rounded-xl">
          <p className="text-sm font-bold"> Clica nos botões na ordem correta!</p>
        </div>
        <OrderingOptions
          items={orderingItems}
          hasAnswered={hasAnswered}
          onSubmit={onOrderingSubmit}
        />
      </div>
    );
  }

  // ==========================================
  // LIFE STEALER ROUND - Answer, then steal
  // ==========================================
  if (currentRound === 'lifestealer') {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-4 p-3 bg-purple-600 rounded-xl">
          <p className="text-sm font-bold">💀 Answer correctly to steal points!</p>
        </div>
        
        <StandardOptions
          hasAnswered={hasAnswered}
          selectedAnswer={selectedAnswer}
          onAnswer={onBuzzer}
        />
      </div>
    );
  }

  // ==========================================
  // DECREASING ROUND - Answer before points drop to 0
  // ==========================================
  if (currentRound === 'decreasing') {
    if (isEliminated) {
      return (
        <div className="w-full max-w-md mx-auto text-center">
          <div className="p-6 bg-gray-800 rounded-xl border-2 border-red-600">
            <div className="text-6xl mb-4">💀</div>
            <h3 className="text-2xl font-bold text-red-400 mb-2">You've been eliminated!</h3>
            <p className="text-gray-400">Watch the remaining players battle it out</p>
          </div>
        </div>
      );
    }

    return (
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-4 p-3 bg-red-600 rounded-xl">
          <p className="text-sm font-bold">⚠️ Points decrease while you think! Answer quickly!</p>
        </div>
        
        <StandardOptions
          hasAnswered={hasAnswered}
          selectedAnswer={selectedAnswer}
          onAnswer={onDecreasingAnswer}
          isEliminated={isEliminated}
        />
      </div>
    );
  }

  // ==========================================
  // DEFAULT - WARMUP & CATEGORY ROUNDS
  // Standard A, B, C, D options
  // ==========================================
  if (currentRound === 'warmup' || currentRound === 'category') {
    return (
      <div className="w-full max-w-md mx-auto">
        {currentRound === 'category' && (
          <div className="text-center mb-4 p-3 bg-yellow-600 rounded-xl">
            <p className="text-sm font-bold">⚡ Speed matters! Faster = More Points!</p>
          </div>
        )}
        
        <StandardOptions
          hasAnswered={hasAnswered}
          selectedAnswer={selectedAnswer}
          onAnswer={onBuzzer}
        />
      </div>
    );
  }

  // Fallback - shouldn't reach here
  return null;
}

export default RoundControls;
