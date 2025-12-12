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
          {question.question}
        </h2>
      </div>

      {/* Answer Options */}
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
    </div>
  );
}

export default QuestionDisplay;

