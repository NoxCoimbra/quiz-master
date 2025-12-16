import AnswerOption from '../AnswerOption';
import MediaDisplay from '../MediaDisplay';

function QuestionDisplay({ 
  question, 
  showAnswer, 
  variant = 'tv',
}) {
  
  if (!question) return null;

  return (
    <div className="w-full">
      {/* Media Display (if question has media) */}
      {question.media && (
        <MediaDisplay 
          media={question.media}
          variant={variant}
        />
      )}

      <div className="grid grid-cols-2 gap-12 w-full">
      {question.answers && (
        <>
          {question.answers.map((answer, index) => (
            <AnswerOption
              key={index}
              answer={answer}
              index={index}
              isCorrect={index === question.correctAnswer}
              showCorrect={showAnswer}
              variant={variant}
            />
          ))}
        </>
      )}

      {/* Items for Ordering Round - Show as standard A/B/C/D options */}
      {question.items && question.roundType === 'ordering' && (
        <>
          {question.items.map((item, index) => (
            <AnswerOption
              key={index}
              answer={item}
              index={index}
              isCorrect={false}
              showCorrect={false}
              variant={variant}
            />
          ))}
        </>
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
    </div>
  );
}

export default QuestionDisplay;

