import { useState, useEffect, useRef } from 'react';
import MediaDisplay from '../MediaDisplay';
import QuestionBox from './QuestionBox';
import AnswerOption from '../AnswerOption';
import QuestionTimer from '../QuestionTimer';
import TeamContainer from './TeamContainer';

function MemoryDisplay({ 
  question,
  showAnswer,
  onPhaseChange,
  timeLimit,
  serverTime,
  teams = [],
  questionPoints = new Map(),
  currentRound = 'memory',
}) {
  const [phase, setPhase] = useState('memorize');
  const [sequenceIndex, setSequenceIndex] = useState(0);
  const phaseChangedRef = useRef(false);

  useEffect(() => {
    setPhase('memorize');
    setSequenceIndex(0);
    phaseChangedRef.current = false;
  }, [question?.questionNumber]);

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
      phaseChangedRef.current = true;
      setTimeout(() => {
        setPhase('question');
        onPhaseChange?.('question');
      }, 500);
    }
  }, [sequenceIndex, phase, question, onPhaseChange]);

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
            🧠 RONDA DE MEMÓRIA
          </h1>
          <p className="text-4xl text-purple-300 animate-pulse">
            Memoriza a sequência!
          </p>
        </div>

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
  // PHASE 2: QUESTION (with timer and teams)
  // ==========================================
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-12 relative w-full">
      {/* Timer - Only show in question phase */}
      {timeLimit && serverTime && (
        <div className="mb-8">
          <QuestionTimer 
            timeLimit={timeLimit}
            serverTime={serverTime}
          />
        </div>
      )}

      <div className="min-w-[50rem] flex flex-col gap-16">
        <QuestionBox question={question.question}/>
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

      {/* Teams playing - Show all teams with avatars BELOW the answers */}
      <div className="flex gap-4 justify-center flex-col absolute right-20 top-1/2 transform -translate-y-1/2">
        {teams.map((team) => (
          <TeamContainer 
            key={team.id}
            team={team} 
            showAnswer={showAnswer} 
            correctAnswer={question.correctAnswer} 
            questionPoints={questionPoints.get(team.id) || 0}
            currentRound={currentRound}
            isInRound={phase === 'question'}
          />
        ))}
      </div>
    </div>
  );
}

export default MemoryDisplay;