/**
 * True/False buttons for Streak round
 */
function TrueFalseButtons({ hasAnswered, selectedAnswer, onAnswer }) {
  return (
    <div className="w-full space-y-4">
      <div className="text-center mb-4 p-3 bg-purple-600 rounded-xl">
        <p className="text-sm font-bold">🔥 Answer True or False!</p>
      </div>

      <button
        onClick={() => onAnswer(true)}
        disabled={hasAnswered}
        className={`
          w-full h-24 rounded-2xl
          bg-green-600 hover:bg-green-700
          text-white font-black text-3xl
          shadow-xl
          transform transition-all duration-150
          ${hasAnswered ? (selectedAnswer === true ? 'ring-8 ring-green-400 scale-95' : 'opacity-50') : 'active:scale-95'}
          ${hasAnswered ? 'cursor-not-allowed' : ''}
          relative overflow-hidden
        `}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent" />
        <span className="relative z-10">✓ TRUE</span>
      </button>

      <button
        onClick={() => onAnswer(false)}
        disabled={hasAnswered}
        className={`
          w-full h-24 rounded-2xl
          bg-red-600 hover:bg-red-700
          text-white font-black text-3xl
          shadow-xl
          transform transition-all duration-150
          ${hasAnswered ? (selectedAnswer === false ? 'ring-8 ring-red-400 scale-95' : 'opacity-50') : 'active:scale-95'}
          ${hasAnswered ? 'cursor-not-allowed' : ''}
          relative overflow-hidden
        `}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent" />
        <span className="relative z-10">✗ FALSE</span>
      </button>

      {hasAnswered && (
        <div className="text-center mt-4">
          <p className="text-lg text-gray-300 animate-pulse">
            {selectedAnswer === 'skip' ? 'Time out - Skipped! ⏭️' : 'Answer submitted! ✓'}
          </p>
        </div>
      )}
    </div>
  );
}

export default TrueFalseButtons;

