import BuzzerButton from './BuzzerButton';
import OrderingQuestion from './OrderingQuestion';
import MemorySequence from './MemorySequence';

/**
 * RoundControls component - displays only the interactive controls for each round
 * Players should NOT see questions or options - only buttons to answer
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
  memorySequence,
  memorySequenceComplete,
  memoryOptions,
  memoryQuestion,
  sequenceDisplayTime,
  onMemorySequenceComplete,
  streakCount,
  totalCorrect,
  questionsRemaining,
  isEliminated,
  lifePoints, // eslint-disable-line no-unused-vars
}) {
  
  // Warmup & Category: Big circle + 4 rectangles (no question text)
  if (currentRound === 'warmup' || currentRound === 'category') {
    return (
      <div className="w-full max-w-md mx-auto">
        {currentRound === 'category' && (
          <div className="text-center mb-4 p-3 bg-yellow-600 rounded-xl">
            <p className="text-sm font-bold">⚡ Speed matters! Faster = More Points!</p>
          </div>
        )}
        
        {/* Big Red Circular Button */}
        <div className="flex justify-center mb-6">
          <BuzzerButton
            index={0}
            variant="circle"
            isSelected={selectedAnswer === 0}
            isDisabled={hasAnswered}
            onClick={() => onBuzzer(0)}
          />
        </div>

        {/* 4 Rectangular Buttons */}
        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((index) => (
            <BuzzerButton
              key={index}
              index={index}
              variant="rectangle"
              isSelected={selectedAnswer === index}
              isDisabled={hasAnswered}
              onClick={() => onBuzzer(index)}
            />
          ))}
        </div>

        {hasAnswered && (
          <div className="text-center mt-6">
            <p className="text-lg text-gray-300 animate-pulse">
              Answer submitted! ✓
            </p>
          </div>
        )}
      </div>
    );
  }

  // Red Button: Just the buzz button
  if (currentRound === 'redButton') {
    if (buzzedTeam && buzzedTeam.teamId !== myTeamId) {
      return (
        <div className="w-full max-w-md mx-auto">
          <div className="text-center mb-4 p-4 bg-gray-700 rounded-xl">
            <p className="text-lg font-bold">🔒 {buzzedTeam.teamName} buzzed in!</p>
            <p className="text-sm text-gray-300">Waiting for their answer...</p>
          </div>
        </div>
      );
    }

    if (!buzzedTeam) {
      return (
        <div className="w-full max-w-md mx-auto">
          <div className="text-center mb-4 p-3 bg-red-600 rounded-xl">
            <p className="text-sm font-bold">🔴 Buzz in first to answer!</p>
          </div>
          <div className="flex justify-center">
            <button
              onClick={onBuzzIn}
              disabled={hasBuzzed}
              className={`w-48 h-48 rounded-full text-6xl font-bold shadow-2xl transform transition-all ${
                hasBuzzed
                  ? 'bg-gray-600 cursor-not-allowed'
                  : 'bg-red-600 hover:bg-red-700 active:scale-95 hover:shadow-red-500/50'
              }`}
            >
              🔴
            </button>
          </div>
        </div>
      );
    }

    // Player buzzed in - show answer buttons
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-6">
          <div className="text-6xl mb-4">🔴</div>
          <h3 className="text-2xl font-bold mb-2">You Buzzed In!</h3>
          <p className="text-gray-400">Choose your answer quickly!</p>
        </div>

        <div className="flex justify-center mb-6">
          <BuzzerButton
            index={0}
            variant="circle"
            isSelected={selectedAnswer === 0}
            isDisabled={hasAnswered}
            onClick={() => onBuzzAnswer(0)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((index) => (
            <BuzzerButton
              key={index}
              index={index}
              variant="rectangle"
              isSelected={selectedAnswer === index}
              isDisabled={hasAnswered}
              onClick={() => onBuzzAnswer(index)}
            />
          ))}
        </div>

        {hasAnswered && (
          <div className="text-center mt-6">
            <p className="text-lg text-gray-300 animate-pulse">
              Answer submitted! ✓
            </p>
          </div>
        )}
      </div>
    );
  }

  // Ordering Round: Drag & drop interface only
  if (currentRound === 'ordering') {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-4 p-3 bg-blue-600 rounded-xl">
          <p className="text-sm font-bold">📊 Drag to arrange in correct order!</p>
        </div>
        <div className="bg-gray-800 p-6 rounded-xl">
          <OrderingQuestion
            items={orderingItems}
            onSubmit={onOrderingSubmit}
            disabled={hasAnswered}
          />
        </div>
      </div>
    );
  }

  // Memory Round: Show sequence, then answer buttons
  if (currentRound === 'memory') {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="bg-gray-800 p-6 rounded-xl">
          {!memorySequenceComplete ? (
            <>
              <div className="text-center mb-4 p-3 bg-purple-600 rounded-xl">
                <p className="text-sm font-bold">🧠 Memorize the sequence!</p>
              </div>
              <MemorySequence
                sequence={memorySequence}
                displayTime={sequenceDisplayTime}
                onSequenceComplete={onMemorySequenceComplete}
              />
            </>
          ) : (
            <>
              <div className="text-center mb-4">
                <p className="text-xl font-bold text-gray-200">{memoryQuestion}</p>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {memoryOptions.map((option, index) => (
                  <button
                    key={index}
                    onClick={() => onMemoryAnswer(index)}
                    disabled={hasAnswered}
                    className={`
                      p-4 rounded-lg font-semibold text-lg transition-all
                      ${hasAnswered
                        ? selectedAnswer === index
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-600 text-gray-400 cursor-not-allowed'
                        : 'bg-blue-500 text-white hover:bg-blue-600 active:scale-95'
                      }
                    `}
                  >
                    {option}
                  </button>
                ))}
              </div>
              {hasAnswered && (
                <div className="text-center mt-4">
                  <p className="text-lg text-gray-300 animate-pulse">
                    Answer submitted! ✓
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  }

  // Streak Round: True/False buttons only
  if (currentRound === 'streak') {
    return (
      <div className="w-full max-w-md mx-auto space-y-4">
        {/* Streak indicator */}
        <div className="text-center p-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-xl shadow-xl">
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

        {/* True/False buttons - NO QUESTION TEXT */}
        <div className="bg-gray-800 p-6 rounded-xl">
          <div className="text-center mb-6 p-3 bg-purple-600 rounded-xl">
            <p className="text-sm font-bold">🔥 Answer True or False!</p>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => onStreakAnswer(true)}
              disabled={hasAnswered}
              className={`p-8 text-3xl font-bold rounded-xl shadow-lg transform transition-all ${
                hasAnswered
                  ? selectedAnswer === true
                    ? 'bg-green-700 scale-95'
                    : 'bg-gray-600 cursor-not-allowed opacity-50'
                  : 'bg-green-600 hover:bg-green-700 active:scale-95 hover:shadow-green-500/50'
              }`}
            >
              ✓ TRUE
            </button>
            <button
              onClick={() => onStreakAnswer(false)}
              disabled={hasAnswered}
              className={`p-8 text-3xl font-bold rounded-xl shadow-lg transform transition-all ${
                hasAnswered
                  ? selectedAnswer === false
                    ? 'bg-red-700 scale-95'
                    : 'bg-gray-600 cursor-not-allowed opacity-50'
                  : 'bg-red-600 hover:bg-red-700 active:scale-95 hover:shadow-red-500/50'
              }`}
            >
              ✗ FALSE
            </button>
          </div>

          {hasAnswered && (
            <div className="text-center mt-4">
              <p className="text-lg text-gray-300 animate-pulse">
                {selectedAnswer === 'skip' ? 'Time out - Skipped! ⏭️' : 'Answer submitted! ✓'}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Life-stealer: Same as warmup/category buttons
  if (currentRound === 'lifestealer') {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="text-center mb-4 p-3 bg-purple-600 rounded-xl">
          <p className="text-sm font-bold">💀 Answer correctly to steal points!</p>
        </div>
        
        <div className="flex justify-center mb-6">
          <BuzzerButton
            index={0}
            variant="circle"
            isSelected={selectedAnswer === 0}
            isDisabled={hasAnswered}
            onClick={() => onBuzzer(0)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((index) => (
            <BuzzerButton
              key={index}
              index={index}
              variant="rectangle"
              isSelected={selectedAnswer === index}
              isDisabled={hasAnswered}
              onClick={() => onBuzzer(index)}
            />
          ))}
        </div>

        {hasAnswered && (
          <div className="text-center mt-6">
            <p className="text-lg text-gray-300 animate-pulse">
              Answer submitted! ✓
            </p>
          </div>
        )}
      </div>
    );
  }

  // Decreasing Round: Similar to warmup but with survival theme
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
        
        <div className="flex justify-center mb-6">
          <BuzzerButton
            index={0}
            variant="circle"
            isSelected={selectedAnswer === 0}
            isDisabled={hasAnswered || isEliminated}
            onClick={() => onDecreasingAnswer && onDecreasingAnswer(0)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((index) => (
            <BuzzerButton
              key={index}
              index={index}
              variant="rectangle"
              isSelected={selectedAnswer === index}
              isDisabled={hasAnswered || isEliminated}
              onClick={() => onDecreasingAnswer && onDecreasingAnswer(index)}
            />
          ))}
        </div>

        {hasAnswered && (
          <div className="text-center mt-6">
            <p className="text-lg text-green-400 animate-pulse">
              Points locked! ✓
            </p>
          </div>
        )}
      </div>
    );
  }

  return null;
}

export default RoundControls;

