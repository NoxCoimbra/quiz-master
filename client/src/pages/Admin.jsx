import { useState, useEffect } from 'react';
import { useSocket } from '../hooks/useSocket';
import QRCodeCard from '../components/QRCodeCard';
import AnswerOption from '../components/AnswerOption';
import PlayerCard from '../components/PlayerCard';
import QuestionTimer from '../components/QuestionTimer';

function Admin() {
  const { socket } = useSocket();
  
  // Lazy initialization from localStorage
  const [currentRound, setCurrentRound] = useState(() => {
    try {
      const saved = localStorage.getItem('adminGameState');
      return saved ? JSON.parse(saved).currentRound : null;
    } catch { return null; }
  });
  const [gameStarted, setGameStarted] = useState(() => {
    try {
      const saved = localStorage.getItem('adminGameState');
      return saved ? JSON.parse(saved).gameStarted : false;
    } catch { return false; }
  });
  const [questionNumber, setQuestionNumber] = useState(() => {
    try {
      const saved = localStorage.getItem('adminGameState');
      return saved ? JSON.parse(saved).questionNumber || 0 : 0;
    } catch { return 0; }
  });
  
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [totalQuestions, setTotalQuestions] = useState(10);
  const [teams, setTeams] = useState([]);
  const [roundComplete, setRoundComplete] = useState(false);
  const [answerRevealed, setAnswerRevealed] = useState(false);
  const [categoryChoiceActive, setCategoryChoiceActive] = useState(false);
  const [categoryChoices, setCategoryChoices] = useState(null);
  const [timeLimit, setTimeLimit] = useState(null);
  const [serverTime, setServerTime] = useState(null);
  const [timerStopped, setTimerStopped] = useState(false); // For Red Button and LifeStealer rounds
  const [lifestealerWinner, setLifestealerWinner] = useState(null); // Track LifeStealer winner
  const [showResetConfirm, setShowResetConfirm] = useState(false); // For reset confirmation modal

  const joinUrl = `http://192.168.1.163:5173/`;

  const availableRounds = [
    { type: 'warmup', name: 'Warm-up Round', emoji: '🎯' },
    { type: 'category', name: 'Category Choice', emoji: '📁' },
    { type: 'redButton', name: 'Red Button Round', emoji: '🔴' },
    { type: 'ordering', name: 'Ordering Challenge', emoji: '📊' },
    { type: 'memory', name: 'Memory Round', emoji: '🧠' },
    { type: 'lifestealer', name: 'Life-Stealer Round', emoji: '💀' },
    { type: 'streak', name: 'Streak Master', emoji: '🔥' },
    { type: 'decreasing', name: 'Final Countdown', emoji: '⏰' }
  ];

  useEffect(() => {
    if (!socket) return;

    socket.on('round:started', (data) => {
      setCurrentRound(data.roundType);
      setGameStarted(true);
      setRoundComplete(false);
      setCurrentQuestion(null);
    });

    socket.on('question:new', (data) => {
      if (data.success === false && data.reason === "No more questions available") {
        setRoundComplete(true);
        return;
      }

      
      setCurrentQuestion(data.question);
      setCurrentRound(data.roundType);
      setQuestionNumber(data.questionNumber);
      setTotalQuestions(data.totalQuestions);
      setAnswerRevealed(false);
      setCategoryChoiceActive(false);
      setTimeLimit(data.timeLimit || null);
      setServerTime(data.serverTime || null);
      setTimerStopped(false); // Reset timer stopped state for new question
      setLifestealerWinner(null); // Reset lifestealer winner for new question
    });

    socket.on('teams:update', (updatedTeams) => {
      const sorted = [...updatedTeams].sort((a, b) => b.score - a.score);
      setTeams(sorted);
    });

    socket.on('round:complete', (data) => {
      setRoundComplete(true);
      setTeams(data.leaderboard);
    });
    
    socket.on('memory:timerStart', (data) => {
      if (currentRound === 'memory') {
        setServerTime(data.serverTime);
        setTimeLimit(data.timeLimit);
        console.log('⏲️ Memory timer started in admin:', data);
      }
    });

    socket.on('category:choose', (data) => {
      setCategoryChoiceActive(true);
      setCategoryChoices(data);
      setCurrentQuestion(null);
    });

    socket.on('category:selected', () => {
      setCategoryChoiceActive(false);
    });

    // Red Button Round: Stop timer when player answers
    socket.on('player:answered', () => {
      if (currentRound === 'redButton') {
        setTimerStopped(true);
        console.log('⏸️ Red Button: Timer stopped - player answered');
      }
    });

    // LifeStealer Round: Stop timer when someone wins (first correct answer)
    socket.on('lifestealer:winner', (data) => {
      if (currentRound === 'lifestealer') {
        setTimerStopped(true);
        setLifestealerWinner(data);
        console.log(`🏆 LifeStealer: ${data.teamName} answered first - timer stopped`);
      }
    });

    // LifeStealer Round: Someone stole points
    socket.on('steal:complete', (data) => {
      console.log(`💰 Steal complete: ${data.stealerTeam} stole ${data.stolenPoints} from ${data.victimTeam}`);
    });

    // Red Button Round: Allow advance after answer is revealed
    socket.on('answer:reveal', () => {
      setAnswerRevealed(true);
      if (currentRound === 'redButton') {
        console.log('✅ Red Button: Answer revealed - admin can advance');
      }
    });

    socket.on('game:reset', () => {
      setCurrentRound(null);
      setGameStarted(false);
      setRoundComplete(false);
      setCurrentQuestion(null);
      setQuestionNumber(0);
      setTeams([]);
      setCategoryChoiceActive(false);
      setLifestealerWinner(null);
      setTimerStopped(false);
      localStorage.removeItem('adminGameState');
    });

    return () => {
      socket.off('round:started');
      socket.off('question:new');
      socket.off('teams:update');
      socket.off('round:complete');
      socket.off('category:choose');
      socket.off('category:selected');
      socket.off('player:answered');
      socket.off('answer:reveal');
      socket.off('game:reset');
      socket.off('lifestealer:winner');
      socket.off('steal:complete');
    };
  }, [socket, currentRound]);

  // Save state to localStorage whenever it changes
  useEffect(() => {
    const state = {
      currentRound,
      gameStarted,
      questionNumber
    };
    localStorage.setItem('adminGameState', JSON.stringify(state));
  }, [currentRound, gameStarted, questionNumber]);

  const handleStartRound = (roundType) => {
    if (socket) {
      console.log('starting round', roundType);
      socket.emit('admin:startRound', roundType);
      setRoundComplete(false);
      setQuestionNumber(0);
    }
  };

  const handleNextQuestion = () => {
    if (socket) socket.emit('admin:nextQuestion');
  };

  const handleRevealAnswer = () => {
    setAnswerRevealed(true);
    if (socket) socket.emit('admin:revealAnswer');
  };

  const handleShowLeaderboard = () => {
    if (socket) socket.emit('admin:showLeaderboard');
  };

  const handleResetGame = () => {
    setShowResetConfirm(true);
  };

  const confirmResetGame = () => {
    if (socket) socket.emit('admin:resetGame');
    setShowResetConfirm(false);
  };

  const cancelResetGame = () => {
    setShowResetConfirm(false);
  };

  const handleRemoveTeam = (teamId) => {
    if (socket) socket.emit('admin:removeTeam', teamId);
    setTeams(teams.filter(t => t.id !== teamId));
  };

  useEffect(() => {
    console.log('🎮 Current round:', currentRound);
  }, [currentRound]);

  const getTeamsByAnswer = (answerIndex) => {
    return teams.filter(t => t.currentAnswer === answerIndex);
  };

  const answeredCount = teams.filter(t => t.currentAnswer !== null).length;

  return (
    <div className="bg-gray-100 min-h-screen font-body">
      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 max-w-md w-full mx-4 shadow-2xl">
            <h2 className="text-2xl font-bold text-gray-800 mb-4">Reset Game?</h2>
            <p className="text-gray-600 mb-6">
              Are you sure you want to reset the entire game? This will clear all scores and progress.
            </p>
            <div className="flex gap-4 justify-end">
              <button
                onClick={cancelResetGame}
                className="px-6 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 font-semibold rounded-lg transition"
              >
                Cancel
              </button>
              <button
                onClick={confirmResetGame}
                className="px-6 py-2 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-lg transition"
              >
                Reset Game
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* Header */}
      <header className="bg-gradient-to-r from-purple-600 via-blue-600 to-indigo-600 text-white p-6 shadow-lg">
        <div className="container mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold">🎮 Quiz Master - Admin</h1>
            <p className="text-purple-100 mt-1">
              {currentRound ? `Round: ${currentRound}` : 'Control Panel'}
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <button
              onClick={handleResetGame}
              className="bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded-lg transition shadow-lg"
              title="Reset entire game"
            >
              🔄 Reset Game
            </button>
            <div className="text-right bg-white/20 px-6 py-3 rounded-xl backdrop-blur">
              <p className="text-sm opacity-90">Question</p>
              <p className="text-2xl font-bold">{questionNumber} / {totalQuestions}</p>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto p-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            <QRCodeCard url={joinUrl} />
            {!gameStarted && (
              <div className="bg-white rounded-xl shadow-lg p-6">
                <h2 className="text-xl font-bold mb-4 text-gray-800">🎯 Start Round</h2>
                <div className="space-y-2">
                  {availableRounds.map((round) => (
                    <button
                      key={round.type}
                      onClick={() => handleStartRound(round.type)}
                      className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-bold py-3 px-4 rounded-xl transition shadow-lg text-left"
                    >
                      {round.emoji} {round.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Game Controls */}
            {gameStarted && !roundComplete && (
              <div className="bg-white rounded-xl shadow-lg p-6">
                <h2 className="text-xl font-bold mb-4 text-gray-800">🎮 Controls</h2>
                <div className="space-y-3">
                  <button onClick={() => setGameStarted(false)} className="w-full bg-red-500 hover:bg-red-600 text-white font-bold py-3 px-4 rounded-xl transition shadow-lg text-left">Go Back To Round Selection</button>

                  <button
                    onClick={handleNextQuestion}
                    disabled={categoryChoiceActive}
                    className={`w-full ${
                      categoryChoiceActive 
                        ? 'bg-gray-400' 
                        : 'bg-green-600 hover:bg-green-700'
                    } text-white font-bold py-3 px-4 rounded-xl transition shadow-lg`}
                  >
                    {questionNumber === 0 ? '▶ First Question' : '⏭ Next Question'}
                  </button>
                
                  {/* Streak round info */}
                  {currentRound === 'streak' && (
                    <div className="p-4 bg-purple-50 border-2 border-purple-300 rounded-xl">
                      <p className="text-sm font-semibold text-purple-700">
                        🔥 Streak Round - All teams see same question
                      </p>
                      <p className="text-xs text-gray-600 mt-1">
                        Auto-advances when all teams answer
                      </p>
                    </div>
                  )}

                    {currentQuestion && !answerRevealed && currentRound !== 'streak' && (
                    <button
                      onClick={handleRevealAnswer}
                      className="w-full bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-3 px-4 rounded-xl transition shadow-lg"
                    >
                      👁 Reveal Answer
                    </button>
                  )}

                  <button
                    onClick={handleShowLeaderboard}
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-4 rounded-xl transition shadow-lg"
                  >
                    🏆 Show Leaderboard
                  </button>
                </div>
              </div>
            )}

            {/* Round Complete - Start Next Round */}
            {roundComplete && (
              <div className="bg-white rounded-xl shadow-lg p-6">
                <h2 className="text-xl font-bold mb-4 text-gray-800">✅ Round Complete</h2>
                <div className="space-y-2">
                  {availableRounds.map((round) => (
                    <button
                      key={round.type}
                      onClick={() => handleStartRound(round.type)}
                      className="w-full bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-700 hover:to-blue-700 text-white font-bold py-3 px-4 rounded-xl transition shadow-lg text-left"
                    >
                      {round.emoji} Start {round.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Stats */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold mb-4 text-gray-800">📊 Stats</h2>
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                  <span className="text-gray-600">Teams:</span>
                  <span className="font-bold text-2xl text-green-600">{teams.length}</span>
                </div>
                {currentQuestion && (
                  <div className="flex justify-between items-center p-3 bg-blue-50 rounded-lg">
                    <span className="text-gray-600">Answered:</span>
                    <span className="font-bold text-2xl text-blue-600">
                      {answeredCount}/{teams.length}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-3 space-y-6">
            {/* Category Choice Screen */}
            {categoryChoiceActive && categoryChoices && (
              <div className="bg-white rounded-xl shadow-lg p-8">
                <h2 className="text-2xl font-bold mb-6 text-gray-800">📁 Category Selection</h2>
                <div className="text-center p-8 bg-gradient-to-r from-purple-50 to-blue-50 rounded-xl mb-6">
                  <p className="text-3xl font-bold text-purple-600 mb-2">
                    {categoryChoices.choosingTeam.name}
                  </p>
                  <p className="text-xl text-gray-600">Choose a category!</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {categoryChoices.categories.map((cat, index) => (
                    <AnswerOption
                      key={cat}
                      answer={cat}
                      index={index}
                      isCorrect={false}
                      showCorrect={false}
                      variant="admin"
                    />
                  ))}
                </div>
                <p className="text-center text-black mt-4">
                  Waiting for {categoryChoices.choosingTeam.name} to choose...
                </p>
              </div>
            )}

            {/* Current Question */}
            {currentQuestion && !categoryChoiceActive && (
              <div className="bg-white rounded-xl shadow-lg p-8">
                <h2 className="text-2xl font-bold mb-6 text-gray-800">📝 Current Question</h2>
                {currentRound === 'streak' && (
                  <div className="mb-6 p-4 bg-purple-50 border-2 border-purple-300 rounded-xl">
                    <p className="text-lg font-semibold text-purple-700 mb-2">
                      🔥 Streak Round - Independent Progress
                    </p>
                    <p className="text-sm text-gray-600">
                      Each team progresses at their own pace. Watch the Display screen for live progress!
                    </p>
                  </div>
                )}
                
                {/* LifeStealer winner notification */}
                {currentRound === 'lifestealer' && lifestealerWinner && (
                  <div className="mb-6 p-4 bg-gradient-to-r from-green-100 to-emerald-100 border-2 border-green-400 rounded-xl">
                    <p className="text-lg font-semibold text-green-700 mb-2">
                      🏆 {lifestealerWinner.teamName} answered first!
                    </p>
                    <p className="text-sm text-gray-600">
                      ROUBA OTARIO!
                    </p>
                  </div>
                )}
                {/* Timer */}
                {timeLimit && (
                  <div className="mb-6">
                    <QuestionTimer 
                      timeLimit={timeLimit} 
                      serverTime={serverTime}
                      isStopped={timerStopped}
                      onTimeUp={() =>  ('⏰ Time expired!')}
                    />
                  </div>
                )}
                
                {/* Waiting for admin message */}
                {answerRevealed && currentRound !== 'streak' && (
                  <div className="mb-6 p-4 bg-yellow-100 border-2 border-yellow-400 rounded-xl text-center">
                    <p className="text-xl font-bold text-yellow-800">
                      ⏳ Waiting for admin to advance to next question...
                    </p>
                  </div>
                )}
                
                <h3 className="text-3xl font-bold mb-8 text-center p-6 bg-gradient-to-r from-purple-50 to-blue-50 rounded-xl">
                  {currentQuestion.question || currentQuestion}
                </h3>

                {currentRound === 'streak' && (
                  <div className="grid grid-cols-2 gap-6 max-w-2xl mx-auto">
                    <div className="p-8 bg-green-100 border-4 border-green-500 rounded-2xl text-center">
                      <p className="text-4xl font-bold text-green-700">✓ TRUE</p>
                    </div>
                    <div className="p-8 bg-red-100 border-4 border-red-500 rounded-2xl text-center">
                      <p className="text-4xl font-bold text-red-700">✗ FALSE</p>
                    </div>
                  </div>
                )}

                {/* Show answers for multiple choice rounds */}
                {currentQuestion.answers && (
                  <div className="space-y-4">
                    {currentQuestion.answers.map((answer, index) => (
                      <AnswerOption
                        key={index}
                        answer={answer}
                        index={index}
                        isCorrect={index === currentQuestion.correctAnswer}
                        showCorrect={answerRevealed}
                        teams={getTeamsByAnswer(index)}
                        variant="admin"
                      />
                    ))}
                  </div>
                )}

                {/* Show sequence for memory round */}
                {currentQuestion.sequence && currentRound === 'memory' && (
                  <div className="mt-6 p-6 bg-gray-50 rounded-xl">
                    {/* Timer for memory round - only show after sequence completes */}
                    {timeLimit && serverTime && (
                      <div className="mb-4">
                        <QuestionTimer 
                          timeLimit={timeLimit} 
                          serverTime={serverTime}
                        />
                      </div>
                    )}
                    
                    <p className="text-lg font-semibold text-gray-700 mb-4">Sequence:</p>
                    <div className="flex gap-2 justify-center flex-wrap">
                      {currentQuestion.sequence.map((item, index) => (
                        <div key={index} className="p-3 bg-white rounded-lg border-2 border-purple-200 min-w-[80px] text-center">
                          <span className="text-2xl">{typeof item === 'object' ? item.value : item}</span>
                        </div>
                      ))}
                    </div>
                    {currentQuestion.options && (
                      <div className="mt-4">
                        <p className="text-sm text-gray-600 mb-2">Options:</p>
                        <div className="grid grid-cols-2 gap-2">
                          {currentQuestion.options.map((opt, index) => (
                            <div key={index} className="p-2 bg-white rounded border border-gray-300 text-sm">
                              {opt}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Waiting State */}
            {!gameStarted && !currentQuestion && (
              <div className="bg-white rounded-xl shadow-lg p-8">
                <div className="text-center py-12">
                  <div className="text-6xl mb-4">🎯</div>
                  <p className="text-gray-400 text-xl">Select a round to begin</p>
                </div>
              </div>
            )}

            {/* Round Complete State */}
            {roundComplete && (
              <div className="bg-white rounded-xl shadow-lg p-8">
                <div className="text-center py-8">
                  <div className="text-6xl mb-4">🏆</div>
                  <h3 className="text-4xl font-bold mb-6">Round Complete!</h3>
                  <p className="text-xl text-gray-600 mb-8">Current Standings:</p>
                  <div className="space-y-3 max-w-2xl mx-auto">
                    {teams.slice(0, 5).map((team, index) => (
                      <PlayerCard
                        key={team.id}
                        player={team}
                        rank={index + 1}
                        variant="podium"
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* All Teams */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-2xl font-bold mb-4 text-gray-800">
                👥 All Teams ({teams.length})
              </h2>
              
              {teams.length === 0 ? (
                <p className="text-gray-400 text-center py-8">
                  No teams yet. Share the QR code!
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {teams.map((team, index) => (
                    <PlayerCard
                      key={team.id}
                      player={team}
                      rank={index + 1}
                      variant="default"
                      onRemove={() => handleRemoveTeam(team.id)}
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
