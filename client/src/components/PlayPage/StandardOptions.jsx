import OptionButton from './OptionButton';

/**
 * Standard 4-option buttons (A, B, C, D) used in most rounds
 * Displayed as a vertical column taking full width
 */
function StandardOptions({ hasAnswered, selectedAnswer, onAnswer, isEliminated = false }) {
  return (
    <div className="w-full space-y-4">
      {[0, 1, 2, 3].map((index) => (
        <OptionButton
          key={index}
          index={index}
          isSelected={selectedAnswer === index}
          isDisabled={hasAnswered || isEliminated}
          onClick={() => onAnswer(index)}
        />
      ))}
      
      {hasAnswered && (
        <div className="text-center mt-4">
          <p className="text-lg text-gray-300 animate-pulse">
            Answer submitted! ✓
          </p>
        </div>
      )}
    </div>
  );
}

export default StandardOptions;

