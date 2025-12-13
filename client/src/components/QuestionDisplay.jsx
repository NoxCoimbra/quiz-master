import AnswerOption from './AnswerOption';
import QuestionTimer from './QuestionTimer';

function QuestionDisplay({ 
  question, 
  questionNumber, 
  totalQuestions, 
  showAnswer, 
  variant = 'tv',
  timeLimit = null,
  serverTime = null
}) {
  if (!question) return null;

  return (
    <div className="flex flex-col space-y-8">
      {/* Header */}
      {variant === 'tv' && (
        <div className="flex justify-between items-center">
          <div className="text-4xl font-bold text-white">
            Question {questionNumber}/{totalQuestions}
          </div>
          <div className="text-3xl bg-white/10 px-8 py-3 rounded-full text-white">
            🎯 Round {questionNumber}
          </div>
        </div>
      )}

      {/* Timer */}
      {timeLimit && variant === 'tv' && (
        <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-6">
          <QuestionTimer 
            timeLimit={timeLimit} 
            serverTime={serverTime}
          />
        </div>
      )}

      {/* Question Text */}
      <div className="bg-white/10 backdrop-blur-lg rounded-3xl p-12 shadow-2xl">
        <h2 className={`${variant === 'tv' ? 'text-6xl' : 'text-3xl'} font-bold text-center leading-tight text-white`}>
          {question.question || question}
        </h2>
      </div>

      {/* Answer Options for Multiple Choice */}
      {question.answers && (
      <div className="space-y-6">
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
      </div>
      )}

      {/* Items for Ordering Round */}
      {question.items && (
        <div className="mt-6">
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8">
            <p className="text-3xl font-bold text-white mb-6 text-center">Items to Order:</p>
            <div className="grid grid-cols-2 gap-4">
              {question.items.map((item, index) => (
                <div key={index} className="bg-white/20 backdrop-blur rounded-xl p-6 text-white">
                  <span className="text-2xl font-semibold">{item}</span>
                </div>
              ))}
            </div>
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

