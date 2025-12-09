import { useState, useEffect } from 'react';
import { useSocket } from '../hooks/useSocket';
import BuzzerButton from '../components/BuzzerButton';
import GameHeader from '../components/GameHeader';

function Play() {
  const { socket } = useSocket();
  const [playerName, setPlayerName] = useState('');
  const [score, setScore] = useState(0);
  const [screen, setScreen] = useState('waiting');
  const [hasAnswered, setHasAnswered] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [isCorrect, setIsCorrect] = useState(false);

  useEffect(() => {
    if (!socket) return;

    const name = localStorage.getItem('playerName') || 'Player';
    setPlayerName(name);
    socket.emit('player:join', name);

    socket.on('question:new', () => {
      setHasAnswered(false);
      setSelectedAnswer(null);
      setScreen('question');
    });

    socket.on('answer:received', (data) => {
      setIsCorrect(data.isCorrect);
      if (data.isCorrect) {
        setScore(prev => prev + 10);
      }
      setScreen('feedback');
      setTimeout(() => setScreen('waiting'), 2000);
    });

    socket.on('game:over', () => {
      setScreen('gameOver');
    });

    return () => {
      socket.off('question:new');
      socket.off('answer:received');
      socket.off('game:over');
    };
  }, [socket]);

  const handleBuzzer = (answerIndex) => {
    if (hasAnswered || screen !== 'question' || !socket) return;
    setHasAnswered(true);
    setSelectedAnswer(answerIndex);
    socket.emit('player:answer', answerIndex);
  };

  return (
    <div className="bg-black min-h-screen">
      <GameHeader 
        playerName={playerName} 
        score={score} 
        status={screen === 'question' ? 'live' : 'waiting'}
      />

      {/* Waiting Screen */}
      {screen === 'waiting' && (
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="text-center">
            <div className="text-6xl mb-4 animate-pulse">⏳</div>
            <h3 className="text-2xl font-bold mb-2">Get Ready!</h3>
            <p className="text-gray-400">Next question coming...</p>
          </div>
        </div>
      )}

      {screen === 'question' && (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md">
            <div className="flex justify-center mb-6">
              <BuzzerButton
                index={0}
                variant="circle"
                isSelected={selectedAnswer === 0}
                isDisabled={hasAnswered}
                onClick={() => handleBuzzer(0)}
              />
            </div>

            {/* 4 Rectangular Buttons */}
            <div className="grid grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((index) => (
                <BuzzerButton
                  key={index}
                  index={index}
                  variant="rectangle"
                  isSelected={selectedAnswer === index}
                  isDisabled={hasAnswered}
                  onClick={() => handleBuzzer(index)}
                />
              ))}
            </div>

            {hasAnswered && (
              <div className="text-center mt-6">
                <p className="text-lg text-gray-300 animate-pulse">Answer submitted! ✓</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Feedback Screen */}
      {screen === 'feedback' && (
        <div className={`flex-1 flex items-center justify-center ${
          isCorrect ? 'bg-green-600' : 'bg-red-600'
        }`}>
          <div className="text-center p-8 animate-bounce">
            <div className="text-9xl mb-4">{isCorrect ? '✅' : '❌'}</div>
            <h3 className="text-4xl font-bold">{isCorrect ? 'Correct!' : 'Wrong!'}</h3>
            {isCorrect && <p className="text-2xl mt-2">+10 points!</p>}
          </div>
        </div>
      )}

      {/* Game Over */}
      {screen === 'gameOver' && (
        <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-b from-purple-900 to-gray-900">
          <div className="text-center">
            <div className="text-6xl mb-4">🏆</div>
            <h3 className="text-3xl font-bold mb-4">Game Over!</h3>
            <p className="text-2xl font-bold text-yellow-400">Final Score: {score}</p>
            <p className="text-gray-400 mt-4">Thanks for playing!</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default Play;
