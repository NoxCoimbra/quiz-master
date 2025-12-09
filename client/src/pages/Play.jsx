import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000');

function Play() {
  const [playerName, setPlayerName] = useState('');
  const [score, setScore] = useState(0);
  const [screen, setScreen] = useState('waiting'); // 'waiting', 'question', 'feedback', 'gameOver'
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [questionNumber, setQuestionNumber] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [isCorrect, setIsCorrect] = useState(false);
  const [rank, setRank] = useState(0);

  useEffect(() => {
    const name = localStorage.getItem('playerName') || 'Player';
    if (name) {
      setPlayerName(name);
    }

    // Rejoin game if page is refreshed
    socket.emit('player:join', name);

    // Listen for new questions
    socket.on('question:new', (data) => {
      setHasAnswered(false);
      setSelectedAnswer(null);
      setCurrentQuestion(data.question);
      setQuestionNumber(data.questionNumber);
      setTotalQuestions(data.totalQuestions);
      setScreen('question');
    });

    // Listen for answer feedback
    socket.on('answer:received', (data) => {
      setIsCorrect(data.isCorrect);
      if (data.isCorrect) {
        setScore(prev => prev + 10);
      }
      setScreen('feedback');

      // Return to waiting after 2 seconds
      setTimeout(() => {
        setScreen('waiting');
      }, 2000);
    });

    // Listen for game over
    socket.on('game:over', (data) => {
      const { players } = data;
      const myRank = players.findIndex(p => p.name === name) + 1;
      setRank(myRank);
      setScreen('gameOver');
    });

    return () => {
      socket.off('question:new');
      socket.off('answer:received');
      socket.off('game:over');
    };
  }, []);

  const handleAnswer = (answerIndex) => {
    if (hasAnswered) return;
    
    setHasAnswered(true);
    setSelectedAnswer(answerIndex);
    socket.emit('player:answer', answerIndex);
  };

  const answerColors = [
    'bg-red-600 hover:bg-red-700',
    'bg-blue-600 hover:bg-blue-700',
    'bg-green-600 hover:bg-green-700',
    'bg-yellow-600 hover:bg-yellow-700'
  ];

  return (
    <div className="bg-gray-900 min-h-screen text-white">
      {/* Header */}
      <div className="bg-gray-800 p-4 shadow-lg">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-xl font-bold">{playerName}</h2>
            <p className="text-sm text-gray-400">Score: {score}</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-gray-400">
              {screen === 'question' ? `Question ${questionNumber}/${totalQuestions}` : 'Waiting...'}
            </p>
          </div>
        </div>
      </div>

      {/* Waiting Screen */}
      {screen === 'waiting' && (
        <div className="flex items-center justify-center h-[calc(100vh-88px)] p-8">
          <div className="text-center">
            <div className="text-6xl mb-4 animate-bounce">🎄</div>
            <h3 className="text-2xl font-bold mb-2">Waiting for next question...</h3>
            <p className="text-gray-400">Get ready!</p>
          </div>
        </div>
      )}

      {/* Question Screen */}
      {screen === 'question' && currentQuestion && (
        <div className="flex flex-col h-[calc(100vh-88px)]">
          {/* Question */}
          <div className="bg-gradient-to-r from-purple-600 to-blue-600 p-6 shadow-lg">
            <h3 className="text-2xl font-bold text-center">{currentQuestion.question}</h3>
          </div>

          {/* Answer Buttons */}
          <div className="flex-1 grid grid-cols-1 grid-rows-4 gap-4 p-4">
            {currentQuestion.answers.map((answer, index) => (
              <button
                key={index}
                onClick={() => handleAnswer(index)}
                disabled={hasAnswered}
                className={`${answerColors[index]} ${
                  hasAnswered ? 'opacity-50 cursor-not-allowed' : ''
                } ${
                  selectedAnswer === index ? 'ring-4 ring-white' : ''
                } rounded-2xl text-2xl font-bold shadow-xl transition-all active:scale-95 disabled:active:scale-100`}
              >
                {answer}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Feedback Screen */}
      {screen === 'feedback' && (
        <div className={`flex items-center justify-center h-[calc(100vh-88px)] ${
          isCorrect ? 'bg-green-600' : 'bg-red-600'
        }`}>
          <div className="text-center p-8">
            <div className="text-9xl mb-4">{isCorrect ? '✅' : '❌'}</div>
            <h3 className="text-3xl font-bold">{isCorrect ? 'Correct!' : 'Wrong!'}</h3>
          </div>
        </div>
      )}

      {/* Game Over Screen */}
      {screen === 'gameOver' && (
        <div className="flex items-center justify-center h-[calc(100vh-88px)] p-8">
          <div className="text-center">
            <div className="text-6xl mb-4">🏆</div>
            <h3 className="text-3xl font-bold mb-4">Game Over!</h3>
            <p className="text-xl mb-2">Your Rank: #{rank}</p>
            <p className="text-2xl font-bold text-yellow-400">Score: {score}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default Play;