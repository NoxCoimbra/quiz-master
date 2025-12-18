import { useState, useEffect, useRef } from 'react';
import MediaDisplay from '../MediaDisplay';
import AnswerOption from '../AnswerOption';

/**
 * MemoryDisplay - Handles Memory Round display on TV
 * 
 * Two phases:
 * 1. MEMORIZE: Show video/sequence for players to watch
 * 2. QUESTION: Show the question with multiple choice options
 * 
 * The transition from Phase 1 to Phase 2 happens automatically
 * after the video ends or sequence display time passes.
 */
function MemoryDisplay({ 
  question,
  showAnswer,
  onPhaseChange, // Callback when phase changes
}) {
  const [phase, setPhase] = useState('memorize'); // 'memorize' | 'question'
  const [sequenceIndex, setSequenceIndex] = useState(0);
  const phaseChangedRef = useRef(false);

  // Reset phase when question changes
  useEffect(() => {
    setPhase('memorize');
    setSequenceIndex(0);
    phaseChangedRef.current = false;
  }, [question?.questionNumber]);

  // Handle sequence progression (for non-media questions)
  useEffect(() => {
    if (phase !== 'memorize' || question?.hasMedia || !question?.sequence) return;

    const sequence = question.sequence;
    const displayTimePerItem = (question.sequenceDisplayTime || 5000) / sequence.length;

    if (sequenceIndex < sequence.length) {
      const timer = setTimeout(() => {
        setSequenceIndex(prev => prev + 1);
      }, displayTimePerItem);
      return () => clearTimeout(timer);
    } else if (!phaseChangedRef.current) {
      // Sequence complete - transition to question phase
      phaseChangedRef.current = true;
      setTimeout(() => {
        setPhase('question');
        onPhaseChange?.('question');
      }, 500); // Brief pause before showing question
    }
  }, [sequenceIndex, phase, question, onPhaseChange]);

  // Handle video end
  const handleVideoEnd = () => {
    if (!phaseChangedRef.current) {
      phaseChangedRef.current = true;
      setPhase('question');
      onPhaseChange?.('question');
    }
  };

  if (!question) return null;

  // ==========================================
  // PHASE 1: MEMORIZE (Video or Sequence)
  // ==========================================
  if (phase === 'memorize') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-12">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-7xl font-black mb-4 bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">
            🧠 MEMORY ROUND
          </h1>
          <p className="text-4xl text-purple-300 animate-pulse">
            {question.hasMedia ? 'Watch carefully!' : 'Memorize the sequence!'}
          </p>
        </div>

        {/* Video/Image Display */}
        {question.hasMedia && question.media && (
          <div className="w-full max-w-5xl mx-auto">
            <div className="bg-black/50 backdrop-blur-lg rounded-3xl p-8 shadow-2xl">
              <MediaDisplay 
                media={question.media}
                variant="tv"
                onVideoEnd={handleVideoEnd}
                autoPlay={true}
              />
            </div>
          </div>
        )}

        {/* Sequence Display */}
        {!question.hasMedia && question.sequence && (
          <div className="w-full max-w-4xl mx-auto">
            <div className="bg-white/10 backdrop-blur-lg rounded-3xl p-12 shadow-2xl">
              {/* Progress bar */}
              <div className="mb-8">
                <div className="flex justify-between text-purple-300 mb-2">
                  <span>Item {Math.min(sequenceIndex + 1, question.sequence.length)} of {question.sequence.length}</span>
                </div>
                <div className="w-full bg-purple-900/50 rounded-full h-3">
                  <div 
                    className="bg-gradient-to-r from-purple-500 to-pink-500 h-3 rounded-full transition-all duration-300"
                    style={{ width: `${((sequenceIndex + 1) / question.sequence.length) * 100}%` }}
                  />
                </div>
              </div>

              {/* Current sequence item */}
              <div className="min-h-[300px] flex items-center justify-center">
                {sequenceIndex < question.sequence.length ? (
                  <div className="text-center animate-bounce">
                    <span className="text-9xl block mb-6">
                      {typeof question.sequence[sequenceIndex] === 'object' 
                        ? question.sequence[sequenceIndex].value 
                        : question.sequence[sequenceIndex]}
                    </span>
                  </div>
                ) : (
                  <div className="text-center">
                    <span className="text-8xl block mb-4">✅</span>
                    <p className="text-4xl text-green-400">Sequence Complete!</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // PHASE 2: QUESTION
  // ==========================================
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-12">
      {/* Question Text */}
      <div className="text-center mb-12">
        <p className="text-5xl text-purple-300 mb-6">🧠 Memory Question:</p>
        <h2 className="text-6xl font-black text-white max-w-5xl mx-auto leading-tight">
          {question.question}
        </h2>
      </div>

      {/* Answer Options */}
      <div className="grid grid-cols-2 gap-8 w-full max-w-5xl">
        {question.options?.map((option, index) => (
          <AnswerOption
            key={index}
            answer={option}
            index={index}
            isCorrect={index === question.correctAnswer}
            showCorrect={showAnswer}
            variant="tv"
          />
        ))}
      </div>
    </div>
  );
}

export default MemoryDisplay;

