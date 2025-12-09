import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import { QRCodeSVG } from 'qrcode.react';

const socket = io('http://localhost:3000');

function Admin() {
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [questionNumber, setQuestionNumber] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [players, setPlayers] = useState([]);
  const [gameOver, setGameOver] = useState(false);
  const [joinUrl, setJoinUrl] = useState('');

  useEffect(() => {
    // Get the join URL (using window.location)
    const url = `${window.location.protocol}//${window.location.hostname}:5173/join`;
    setJoinUrl(url);

    // Listen for new questions
    socket.on('question:new', (data) => {
      setCurrentQuestion(data.question);
      setQuestionNumber(data.questionNumber);
      setTotalQuestions(data.totalQuestions);
      setGameOver(false);
    });

    // Listen for player updates
    socket.on('players:update', (updatedPlayers) => {
      // Sort by score (highest first)
      const sorted = [...updatedPlayers].sort((a, b) => b.score - a.score);
      setPlayers(sorted);
    });

    // Listen for game over
    socket.on('game:over', (data) => {
      const { players: finalPlayers } = data;
      setPlayers(finalPlayers);
      setGameOver(true);
    });

    return () => {
      socket.off('question:new');
      socket.off('players:update');
      socket.off('game:over');
    };
  }, []);

  const handleNextQuestion = () => {
    socket.emit('admin:nextQuestion');
  };

  const answeredCount = players.filter(p => p.currentAnswer !== null).length;

  return (
    <div className="bg-gray-100 min-h-screen">
      {/* Header */}
      <header className="bg-gradient-to-r from-red-600 to-green-600 text-white p-6 shadow-lg">
        <div className="container mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold">🎄 Quiz Master - Admin</h1>
            <p className="text-red-100 mt-1">Control Panel</p>
          </div>
          <div className="text-right">
            <p className="text-sm opacity-90">
              Question {questionNumber} / {totalQuestions}
            </p>
          </div>
        </div>
      </header>

      <div className="container mx-auto p-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: QR Code & Controls */}
          <div className="lg:col-span-1 space-y-6">
            {/* QR Code Card */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold mb-4 text-gray-800">Players Join Here</h2>
              <div className="flex justify-center mb-4 bg-white p-4 rounded-lg">
                <QRCodeSVG value={joinUrl} size={200} level="H" />
              </div>
              <p className="text-center text-sm text-gray-600 break-all">{joinUrl}</p>
            </div>

            {/* Controls Card */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold mb-4 text-gray-800">Game Controls</h2>
              <button
                onClick={handleNextQuestion}
                disabled={gameOver}
                className={`w-full ${
                  gameOver
                    ? 'bg-gray-400 cursor-not-allowed'
                    : 'bg-green-600 hover:bg-green-700'
                } text-white font-bold py-4 px-6 rounded-xl text-xl transition shadow-lg`}
              >
                {questionNumber === 0 ? 'Start Game' : 'Next Question'} →
              </button>
              <p className="text-sm text-gray-500 mt-2 text-center">
                Click to advance to the next question
              </p>
            </div>

            {/* Stats Card */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold mb-4 text-gray-800">Statistics</h2>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Connected Players:</span>
                  <span className="font-bold text-green-600">{players.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Answers Received:</span>
                  <span className="font-bold text-blue-600">
                    {answeredCount} / {players.length}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Current Question & Players */}
          <div className="lg:col-span-2 space-y-6">
            {/* Current Question Card */}
            <div className="bg-white rounded-xl shadow-lg p-8">
              <h2 className="text-2xl font-bold mb-6 text-gray-800">Current Question</h2>
              
              {!currentQuestion && !gameOver && (
                <div className="text-center py-12">
                  <p className="text-gray-400 text-xl">Click "Start Game" to begin</p>
                </div>
              )}

              {currentQuestion && !gameOver && (
                <div>
                  <h3 className="text-3xl font-bold mb-8 text-gray-800 text-center">
                    {currentQuestion.question}
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    {currentQuestion.answers.map((answer, index) => (
                      <div
                        key={index}
                        className={`p-4 rounded-lg text-left ${
                          index === currentQuestion.correctAnswer
                            ? 'bg-green-100 border-2 border-green-500'
                            : 'bg-gray-100'
                        }`}
                      >
                        <span className="font-bold text-lg">{index + 1}.</span>
                        <span className="text-lg ml-2">{answer}</span>
                        {index === currentQuestion.correctAnswer && (
                          <span className="ml-2 text-green-600 font-bold">✓</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {gameOver && (
                <div className="text-center py-8">
                  <div className="text-6xl mb-4">🏆</div>
                  <h3 className="text-4xl font-bold mb-6">Game Over!</h3>
                  <div className="text-left max-w-md mx-auto space-y-3">
                    {players.slice(0, 3).map((player, index) => (
                      <div
                        key={player.id}
                        className={`flex items-center justify-between p-4 rounded-lg ${
                          index === 0
                            ? 'bg-yellow-100'
                            : index === 1
                            ? 'bg-gray-100'
                            : 'bg-orange-100'
                        }`}
                      >
                        <div className="flex items-center space-x-3">
                          <span className="text-3xl">
                            {index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}
                          </span>
                          <span className="font-bold text-xl">{player.name}</span>
                        </div>
                        <span className="font-bold text-2xl text-green-600">
                          {player.score}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Players & Scores Card */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-2xl font-bold mb-4 text-gray-800">Players & Scores</h2>
              
              {players.length === 0 ? (
                <p className="text-gray-400 text-center py-8">No players connected yet</p>
              ) : (
                <div className="space-y-3">
                  {players.map((player, index) => (
                    <div
                      key={player.id}
                      className={`flex items-center justify-between p-4 rounded-lg ${
                        player.currentAnswer !== null
                          ? 'bg-blue-50 border-2 border-blue-300'
                          : 'bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <span className="text-2xl font-bold text-gray-400">#{index + 1}</span>
                        <div>
                          <p className="font-bold text-lg">{player.name}</p>
                          <p className="text-sm text-gray-500">Score: {player.score}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        {player.currentAnswer !== null ? (
                          <span className="text-green-600 text-2xl">✓</span>
                        ) : (
                          <span className="text-gray-300 text-2xl">⏳</span>
                        )}
                      </div>
                    </div>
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