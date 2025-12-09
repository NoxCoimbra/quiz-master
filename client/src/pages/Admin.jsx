import { useState, useEffect } from 'react';
import { useSocket } from '../hooks/useSocket';
import QRCodeCard from '../components/QRCodeCard';
import AnswerOption from '../components/AnswerOption';
import PlayerCard from '../components/PlayerCard';

function Admin() {
  const { socket } = useSocket();
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [questionNumber, setQuestionNumber] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(10);
  const [players, setPlayers] = useState([]);
  const [gameOver, setGameOver] = useState(false);
  const [answerRevealed, setAnswerRevealed] = useState(false);

  const joinUrl = `${window.location.protocol}//${window.location.hostname}:5173/join`;

  useEffect(() => {
    if (!socket) return;

    socket.on('question:new', (data) => {
      setCurrentQuestion(data.question);
      setQuestionNumber(data.questionNumber);
      setTotalQuestions(data.totalQuestions);
      setGameOver(false);
      setAnswerRevealed(false);
    });

    socket.on('players:update', (updatedPlayers) => {
      const sorted = [...updatedPlayers].sort((a, b) => b.score - a.score);
      setPlayers(sorted);
    });

    socket.on('game:over', (data) => {
      setPlayers(data.players);
      setGameOver(true);
    });

    return () => {
      socket.off('question:new');
      socket.off('players:update');
      socket.off('game:over');
    };
  }, [socket]);

  const handleNextQuestion = () => {
    if (socket) socket.emit('admin:nextQuestion');
  };

  const handleRevealAnswer = () => {
    setAnswerRevealed(true);
    if (socket) socket.emit('display:reveal');
  };

  const handleShowLeaderboard = () => {
    if (socket) socket.emit('display:leaderboard');
  };

  const getPlayersByAnswer = (answerIndex) => {
    return players.filter(p => p.currentAnswer === answerIndex);
  };

  const answeredCount = players.filter(p => p.currentAnswer !== null).length;

  return (
    <div className="bg-gray-100 min-h-screen">
      {/* Header */}
      <header className="bg-gradient-to-r from-purple-600 via-blue-600 to-indigo-600 text-white p-6 shadow-lg">
        <div className="container mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold">🎮 Quiz Master - Admin</h1>
            <p className="text-purple-100 mt-1">Control Panel</p>
          </div>
          <div className="text-right bg-white/20 px-6 py-3 rounded-xl backdrop-blur">
            <p className="text-sm opacity-90">Question</p>
            <p className="text-2xl font-bold">{questionNumber} / {totalQuestions}</p>
          </div>
        </div>
      </header>

      <div className="container mx-auto p-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            <QRCodeCard url={joinUrl} />

            {/* Controls */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold mb-4 text-gray-800">🎮 Controls</h2>
              <div className="space-y-3">
                <button
                  onClick={handleNextQuestion}
                  disabled={gameOver}
                  className={`w-full ${gameOver ? 'bg-gray-400' : 'bg-green-600 hover:bg-green-700'} text-white font-bold py-3 px-4 rounded-xl transition shadow-lg`}
                >
                  {questionNumber === 0 ? '▶ Start' : '⏭ Next'}
                </button>

                {currentQuestion && !answerRevealed && (
                  <button
                    onClick={handleRevealAnswer}
                    className="w-full bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-3 px-4 rounded-xl transition shadow-lg"
                  >
                    👁 Reveal
                  </button>
                )}

                <button
                  onClick={handleShowLeaderboard}
                  disabled={questionNumber === 0}
                  className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 text-white font-bold py-3 px-4 rounded-xl transition shadow-lg"
                >
                  🏆 Leaderboard
                </button>
              </div>
            </div>

            {/* Stats */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold mb-4 text-gray-800">📊 Stats</h2>
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                  <span className="text-gray-600">Players:</span>
                  <span className="font-bold text-2xl text-green-600">{players.length}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
                  <span className="text-gray-600">Answered:</span>
                  <span className="font-bold text-2xl text-blue-600">{answeredCount}/{players.length}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3 space-y-6">
            {/* Question */}
            <div className="bg-white rounded-xl shadow-lg p-8">
              <h2 className="text-2xl font-bold mb-6 text-gray-800">📝 Current Question</h2>
              
              {!currentQuestion && !gameOver && (
                <div className="text-center py-12">
                  <div className="text-6xl mb-4">🎯</div>
                  <p className="text-gray-400 text-xl">Click "Start" to begin</p>
                </div>
              )}

              {currentQuestion && !gameOver && (
                <div>
                  <h3 className="text-3xl font-bold mb-8 text-center p-6 bg-gradient-to-r from-purple-50 to-blue-50 rounded-xl">
                    {currentQuestion.question}
                  </h3>

                  <div className="space-y-4">
                    {currentQuestion.answers.map((answer, index) => (
                      <AnswerOption
                        key={index}
                        answer={answer}
                        index={index}
                        isCorrect={index === currentQuestion.correctAnswer}
                        showCorrect={answerRevealed}
                        players={getPlayersByAnswer(index)}
                        variant="admin"
                      />
                    ))}
                  </div>
                </div>
              )}

              {gameOver && (
                <div className="text-center py-8">
                  <div className="text-6xl mb-4">🏆</div>
                  <h3 className="text-4xl font-bold mb-6">Game Over!</h3>
                  <div className="space-y-3 max-w-2xl mx-auto">
                    {players.slice(0, 5).map((player, index) => (
                      <PlayerCard
                        key={player.id}
                        player={player}
                        rank={index + 1}
                        variant="podium"
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* All Players */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-2xl font-bold mb-4 text-gray-800">👥 All Players ({players.length})</h2>
              
              {players.length === 0 ? (
                <p className="text-gray-400 text-center py-8">No players yet. Share the QR code!</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {players.map((player, index) => (
                    <PlayerCard
                      key={player.id}
                      player={player}
                      rank={index + 1}
                      variant="default"
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Admin;
