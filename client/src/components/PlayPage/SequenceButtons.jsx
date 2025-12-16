import { BUZZER_CONFIG } from '../../utils/constants';
import { useState } from 'react';

/**
 * Sequence ordering buttons for Memory round
 * Players click buttons in order (1st, 2nd, 3rd, 4th) to arrange the sequence
 */

function SequenceButtons({ hasAnswered, onSubmit, isEliminated = false }) {
  const [sequence, setSequence] = useState([]);

  const handleButtonClick = (index) => {
    if (hasAnswered || sequence.includes(index)) return;
    
    const newSequence = [...sequence, index];
    setSequence(newSequence);
    
    if (newSequence.length === 4) {
      onSubmit(newSequence);
    }
  };

  const getButtonOrder = (index) => {
    const position = sequence.indexOf(index);
    return position >= 0 ? position + 1 : null;
  };

  return (
    <div className="w-full space-y-4">
      <div className="text-center mb-4 p-3 bg-purple-600 rounded-xl">
        <p className="text-sm font-bold">
          🧠 Click buttons in order (1st → 2nd → 3rd → 4th)
        </p>
        <p className="text-xs mt-1">
          Selected: {sequence.length}/4
        </p>
      </div>

      {[0, 1, 2, 3].map((index) => {
        const config = BUZZER_CONFIG[index];
        const order = getButtonOrder(index);
        const isSelected = sequence.includes(index);

        return (
          <button
            key={index}
            onClick={() => handleButtonClick(index)}
            disabled={hasAnswered || isSelected || isEliminated}
            className={`
              ${config.backgroundColor}
              w-full h-24 rounded-2xl
              text-white font-black text-3xl
              shadow-xl
              transform transition-all duration-150
              ${isSelected ? 'scale-95 opacity-60' : 'active:scale-95'}
              ${hasAnswered || isSelected || isEliminated ? 'cursor-not-allowed' : ''}
              relative overflow-hidden
            `}
          >
            <div className="absolute inset-0 bg-gradient-to-b from-white/20 to-transparent" />
            <div className="relative z-10 flex items-center justify-between px-6">
              <span>{config.label}</span>
              {order && (
                <span className="text-4xl font-bold bg-white text-gray-800 w-12 h-12 rounded-full flex items-center justify-center">
                  {order}
                </span>
              )}
            </div>
          </button>
        );
      })}


      {hasAnswered && (
        <div className="text-center mt-4">
          <p className="text-lg text-green-400 animate-pulse">
            Sequence submitted! ✓
          </p>
        </div>
      )}
    </div>
  );
}

export default SequenceButtons;

