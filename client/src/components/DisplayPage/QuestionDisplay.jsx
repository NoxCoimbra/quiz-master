import AnswerOption from '../AnswerOption';
import MediaDisplay from '../MediaDisplay';

/**
 * QuestionDisplay - Shows question answers/items on the TV Display
 * 
 * Handles different round types:
 * - Standard rounds (warmup, category, lifestealer): Show A/B/C/D options with correct highlight
 * - Ordering round: Show items as A/B/C/D (no single correct answer - order matters)
 * - Memory round: Show sequence first, then options
 */
function QuestionDisplay({ 
  question, 
  showAnswer, 
  variant = 'tv',
  roundType,
  correctOrder, // For ordering round - array of indices in correct order
  teamAnswers, // Map of answerIndex -> Array of { teamId, teamName, teamImage, points, isCorrect }
  correctAnswer, // Correct answer index
}) {
  // Guard against null/undefined question
  if (!question) return null;

  // Get answers array - handle different data structures
  const answers = question.answers || [];

  // For ordering round, determine if we should show the correct order
  const isOrderingRound = roundType === 'ordering'; 
  
  return (
    <div className="w-full">
      {question.media ? (
        <div className="w-full flex gap-4"> 
          <MediaDisplay 
            media={question.media}
            variant="tv"
          />
          <div className="flex flex-col gap-2 w-max">
            {answers.length > 0 && answers.map((answer, index) => {
              // For ordering round, show position number when revealing
              const orderPosition = isOrderingRound && showAnswer && correctOrder 
                ? correctOrder.indexOf(index) + 1 
                : null;
              
              // Get teams that selected this answer
              const teamsForAnswer = teamAnswers?.get(index) || [];
              
              return (
                <AnswerOption
                  key={index}
                  answer={answer}
                  index={index}
                  isCorrect={!isOrderingRound && index === (correctAnswer ?? question.correctAnswer)}
                  showCorrect={showAnswer && !isOrderingRound}
                  variant={variant}
                  orderPosition={orderPosition}
                  teams={teamsForAnswer}
                  showAnswer={showAnswer}
                />
              );
            })}
          </div>
        </div>
      ) : (
      <div className="grid grid-cols-2 gap-12 w-full">
        {answers.length > 0 && answers.map((answer, index) => {
          // For ordering round, show position number when revealing
          const orderPosition = isOrderingRound && showAnswer && correctOrder 
            ? correctOrder.indexOf(index) + 1 
            : null;
          
          // Get teams that selected this answer
          const teamsForAnswer = teamAnswers?.get(index) || [];
          
          return (
            <AnswerOption
              key={index}
              answer={answer}
              index={index}
              isCorrect={!isOrderingRound && index === (correctAnswer ?? question.correctAnswer)}
              showCorrect={showAnswer && !isOrderingRound}
              variant={variant}
              orderPosition={orderPosition}
              teams={teamsForAnswer}
              showAnswer={showAnswer}
            />
          );
        })}
      </div>
      )}
      {/* Ordering Round - Show correct order when revealed */}
      {isOrderingRound && showAnswer && correctOrder && (
        <div className="mt-8 p-6 bg-green-500/20 backdrop-blur-lg rounded-2xl border-2 border-green-400">
          <p className="text-2xl font-bold text-green-300 mb-4 text-center">✅ Correct Order:</p>
          <div className="flex gap-4 justify-center flex-wrap">
            {correctOrder.map((itemIndex, position) => (
              <div 
                key={position} 
                className="bg-green-500/30 backdrop-blur rounded-xl p-4 min-w-[60px] text-center border-2 border-green-400"
              >
                <span className="text-lg font-bold text-green-200">#{position + 1}</span>
                <p className="text-white text-lg mt-1">{answers[itemIndex]}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sequence for Memory Round */}
      {question.sequence && (
        <div className="mt-6">
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8">
            <p className="text-3xl font-bold text-white mb-6 text-center">Sequence:</p>
            <div className="flex gap-4 justify-center flex-wrap">
              {question.sequence.map((item, index) => (
                <div key={index} className="bg-white/20 backdrop-blur rounded-xl p-6 min-w-[120px] text-center">
                  <span className="text-4xl">
                    {typeof item === 'object' ? item.value : item}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default QuestionDisplay;
