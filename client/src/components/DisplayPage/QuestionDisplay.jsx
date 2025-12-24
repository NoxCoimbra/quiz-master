import AnswerOption from '../AnswerOption';
import MediaDisplay from '../MediaDisplay';

function QuestionDisplay({ 
  question, 
  showAnswer, 
  variant = 'tv',
  roundType,
  correctOrder, // For ordering round - array of indices in correct order
  teamAnswers, // Map of answerIndex -> Array of { teamId, teamName, teamImage, points, isCorrect }
  correctAnswer, // Correct answer index
}) {
  if (!question) return null;

  const answers = question.answers || [];
  const isOrderingRound = roundType === 'ordering'; 
  
  return (
    <div className="w-full flex flex-col items-center">
      <div className="w-full flex items-center">
        {question.media ? (
          <div className="w-full flex gap-20 items-center"> 
            <MediaDisplay 
              media={question.media}
              variant="tv"
            />
            <div className="flex flex-col gap-4 w-max">
              {answers.length > 0 && answers.map((answer, index) => {
                const orderPosition = isOrderingRound && showAnswer && correctOrder 
                  ? correctOrder.indexOf(index) + 1 
                  : null;
                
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
          <div className={`grid grid-cols-2 ${roundType === 'decreasing' ? 'gap-16' : 'gap-12'} w-full`}>
            {answers.length > 0 && answers.map((answer, index) => {
              const orderPosition = isOrderingRound && showAnswer && correctOrder 
                ? correctOrder.indexOf(index) + 1 
                : null;
              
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
      </div>
    </div>
  );
}

export default QuestionDisplay;