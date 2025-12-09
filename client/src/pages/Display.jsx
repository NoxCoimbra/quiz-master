import { useState, useEffect } from 'react';
import { useSocket } from '../hooks/useSocket';
import QuestionDisplay from '../components/QuestionDisplay';
import Leaderboard from '../components/Leaderboard';

function Display() {
  const { socket } = useSocket();
  const [screen, setScreen] = useState('waiting');
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [questionNumber, setQuestionNumber] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(10);
  const [players, setPlayers] = useState([]);
  const [showAnswer, setShowAnswer] = useState(false);

  useEffect(() => {
    if (!socket) return;

    socket.on('question:new', (data) => {
      setCurrentQuestion(data.question);
      setQuestionNumber(data.questionNumber);
      setTotalQuestions(data.totalQuestions);
      setShowAnswer(false);
      setScreen('question');
    });

    socket.on('players:update', (updatedPlayers) => {
      const sorted = [...updatedPlayers].sort((a, b) => b.score - a.score);
      setPlayers(sorted);
    });

    socket.on('display:reveal', () => {
      setShowAnswer(true);
    });

    socket.on('display:leaderboard', () => {
      setScreen('leaderboard');
    });

    socket.on('game:over', (data) => {
      setPlayers(data.players);
      setScreen('gameOver');
    });

    return () => {
      socket.off('question:new');
      socket.off('players:update');
      socket.off('display:reveal');
      socket.off('display:leaderboard');
      socket.off('game:over');
    };
  }, [socket]);

  return (
    <div className="bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 min-h-screen text-white">
      {/* Waiting Screen */}
      {screen === 'waiting' && (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-9xl font-black mb-8 animate-pulse">🎄</h1>
            <h2 className="text-7xl font-black mb-4 bg-gradient-to-r from-red-500 to-green-500 bg-clip-text text-transparent">
              QUIZ MASTER
            </h2>
            <p className="text-3xl text-purple-300">Get Ready to Play!</p>
          </div>
        </div>
      )}

      {/* Question Screen */}
      {screen === 'question' && currentQuestion && (
        <div className="min-h-screen p-12">
          <QuestionDisplay
            question={currentQuestion}
            questionNumber={questionNumber}
            totalQuestions={totalQuestions}
            showAnswer={showAnswer}
            variant="tv"
          />
        </div>
      )}

      {/* Leaderboard Screen */}
      {screen === 'leaderboard' && (
        <div className="min-h-screen flex items-center justify-center p-12">
          <Leaderboard players={players} variant="list" />
        </div>
      )}

      {/* Game Over Screen */}
      {screen === 'gameOver' && (
        <div className="min-h-screen flex flex-col items-center justify-center p-12">
          <Leaderboard players={players} variant="podium" title="🎊 GAME OVER 🎊" />
          <div className="text-4xl text-purple-300 animate-pulse mt-8">
            Thanks for playing! 🎄
          </div>
        </div>
      )}
    </div>
  );
}

export default Display;
