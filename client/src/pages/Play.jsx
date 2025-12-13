import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../hooks/useSocket';
import BuzzerButton from '../components/BuzzerButton';
import GameHeader from '../components/GameHeader';
import QuestionTimer from '../components/QuestionTimer';
import OrderingQuestion from '../components/OrderingQuestion';
import MemorySequence from '../components/MemorySequence';

function Play() {
  const { socket } = useSocket();
  const navigate = useNavigate();
  
  // Check if user has joined via /join page
  const [playerName] = useState(() => {
    try {
      const saved = localStorage.getItem('playerGameState');
      if (!saved) {
        navigate('/join');
        return null;
      }
      const state = JSON.parse(saved);
      if (!state.joined || !state.teamName) {
        navigate('/join');
        return null;
      }
      return state.teamName;
    } catch {
      navigate('/join');
      return null;
    }
  });
  
  const [myTeamId, setMyTeamId] = useState(() => {
    try {
      const saved = localStorage.getItem('playerGameState');
      return saved ? JSON.parse(saved).teamId : null;
    } catch { return null; }
  });
  
  const [score, setScore] = useState(() => {
    try {
      const saved = localStorage.getItem('playerGameState');
      return saved ? JSON.parse(saved).score || 0 : 0;
    } catch { return 0; }
  });
  const [screen, setScreen] = useState('waiting');
  const [currentRound, setCurrentRound] = useState(null);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [isCorrect, setIsCorrect] = useState(false);
  const [isFastest, setIsFastest] = useState(false);
  const [categoryChoice, setCategoryChoice] = useState(null);
  const [canChooseCategory, setCanChooseCategory] = useState(false);
  
  // Timer state
  const [timeLimit, setTimeLimit] = useState(null);
  const [serverTime, setServerTime] = useState(null);
  
  // Red Button state
  const [hasBuzzed, setHasBuzzed] = useState(false);
  const [buzzedTeam, setBuzzedTeam] = useState(null);
  
  // Feedback state
  const [points, setPoints] = useState(0);
  const [timeBonus, setTimeBonus] = useState(0);
  const [responseTime, setResponseTime] = useState(null);
  
  // Ordering Round state
  const [orderingItems, setOrderingItems] = useState([]);
  
  // Memory Round state
  const [memorySequence, setMemorySequence] = useState([]);
  const [memoryOptions, setMemoryOptions] = useState([]);
  const [memoryQuestion, setMemoryQuestion] = useState('');
  const [memorySequenceComplete, setMemorySequenceComplete] = useState(false);
  const [sequenceDisplayTime, setSequenceDisplayTime] = useState(5000);

  // Streak Round state
  const [streakCount, setStreakCount] = useState(0);
  const [questionsRemaining, setQuestionsRemaining] = useState(0);
  const [streakQuestion, setStreakQuestion] = useState('');
  const [streakBroken, setStreakBroken] = useState(false);
  const [totalCorrect, setTotalCorrect] = useState(0);

  // Life-Stealer Round state
  const [canStealPoints, setCanStealPoints] = useState(false);
  const [availableTeams, setAvailableTeams] = useState([]);

  // Redirect to join page if user hasn't joined
  useEffect(() => {
    if (!playerName) {
      navigate('/join');
    }
  }, [playerName, navigate]);

  useEffect(() => {
    if (!socket || !playerName) return;

    socket.emit('player:join', playerName);

    const handleJoined = (data) => {
      setMyTeamId(data.teamId);
      
      if (data.reconnected) {
        setScore(data.score || 0);
      }
      
      // Update saved state with latest data
      // IMPORTANT: Always preserve the playerName we used to join!
      const playerState = {
        teamId: data.teamId,
        teamName: playerName, // Use the playerName we already have, not from data
        score: data.score || 0,
        joined: true
      };
      localStorage.setItem('playerGameState', JSON.stringify(playerState));
      
      
      socket.off('game:joined', handleJoined);
    };

    socket.on('game:joined', handleJoined);

    return () => {
      socket.off('game:joined', handleJoined);
    };
  }, [socket, playerName]);

  useEffect(() => {
    if (!socket || !playerName || !myTeamId) return;

    const handleTeamsUpdate = (teams) => {
      const playerExists = teams.some(
        team => team.id === myTeamId || team.name === playerName
      );

      if (!playerExists && teams.length > 0) {
        localStorage.removeItem('playerGameState');
        navigate('/join');
      }
    };

    socket.on('teams:update', handleTeamsUpdate);

    return () => {
      socket.off('teams:update', handleTeamsUpdate);
    };
  }, [socket, playerName, myTeamId, navigate]);

  useEffect(() => {
    
    if (!socket) {
      return;
    }
  
    socket.on('round:started', (data) => {
      setCurrentRound(data.roundType);
      setScreen('waiting');
    });

    socket.on('streak:complete', () => {
      setScreen('streakComplete');
    });

    socket.on('question:new', (data) => {
      setHasAnswered(false);
      setSelectedAnswer(null);
      setHasBuzzed(false);
      setBuzzedTeam(null);
      setTimeLimit(data.timeLimit || null);
      setServerTime(data.serverTime || null);
      setScreen('question');
      setCanChooseCategory(false);
      setCurrentRound(data.roundType); // Make sure we set the current round!
      
      // Ordering round specific
      if (data.roundType === 'ordering') {
        console.log('📊 Setting ordering items:', data.items);
        setOrderingItems(data.items || []); // ← FIXED: Use data.items, not data.question.items!
        console.log('✅ setOrderingItems called');
      }
      
      // Memory round specific
      if (data.roundType === 'memory') {
        console.log('🧠 Setting memory data...');
        setMemorySequence(data.sequence || []);
        setMemoryOptions(data.options || []);
        setMemoryQuestion(data.question || '');
        setMemorySequenceComplete(false);
        setSequenceDisplayTime(data.sequenceDisplayTime || 5000);
        console.log('✅ All memory setters called');
      }

      if (data.roundType === 'streak') {
        setStreakQuestion(data.question || '');
        setStreakCount(data.streak || 0);
        setQuestionsRemaining(data.totalQuestions - data.questionNumber);
        setTotalCorrect(data.correctAnswers || 0);
        setStreakBroken(false);
      }
      
    });

    socket.on('teams:list', (teams) => {
      setAvailableTeams(teams.filter(t => t.id !== myTeamId));
    });

    socket.on('steal:complete', (data) => {
      // Show steal notification
      console.log(`${data.stealerTeam} stole ${data.stolenPoints} from ${data.victimTeam}`);
    });

    socket.on('answer:received', (data) => {
      setIsCorrect(data.isCorrect);
      setIsFastest(data.isFastest || false);
      setPoints(data.points || 0);
      setTimeBonus(data.timeBonus || 0);
      setResponseTime(data.responseTime || null);

      if (currentRound === 'streak') {
        setStreakCount(data.streak || 0);
        setStreakBroken(data.streakBroken || false);
        setTotalCorrect(data.correctAnswers || 0);
        setQuestionsRemaining(data.questionsRemaining || 0);
      }

      if (currentRound === 'lifestealer' && data.canSteal) {
        setCanStealPoints(true);
        socket.emit('request:teams');
      }
      
      if (data.isCorrect) {
        setScore(prev => prev + data.points);
      } else if (data.points < 0) {
        setScore(prev => prev + data.points); // Apply penalty
      }
      
      setScreen('feedback');
      
      // Streak round shows feedback briefly, then waits for next question
      if (currentRound === 'streak') {
        setTimeout(() => setScreen('waiting'), 2500);
      } else {
        setTimeout(() => setScreen('waiting'), 3000);
      }
    });

    socket.on('answer:reveal', (data) => {
      // If user hasn't answered yet (timer ran out), show them the correct answer
      if (!hasAnswered && currentRound === 'streak') {
        // Auto-skip for this user
        setSelectedAnswer('skip');
        setIsCorrect(false);
        setPoints(0);
        setScreen('feedback');
        
        setTimeout(() => setScreen('waiting'), 2500);
      }
    });

    socket.on('round:complete', () => {
      setScreen('roundComplete');
    });

    socket.on('category:choose', (data) => {
      
      setCategoryChoice(data);
      // Check if this player is the one who should choose
      if (data.choosingTeam && data.choosingTeam.id === myTeamId) {
        setCanChooseCategory(true);
        setScreen('categoryChoice');
      } else {
        setCanChooseCategory(false);
        setScreen('waiting');
      }
    });

    socket.on('category:selected', () => {
      setCanChooseCategory(false);
      setScreen('waiting');
    });

    // Red Button Round Events
    socket.on('player:buzzed', (data) => {
      setBuzzedTeam(data);
      if (data.teamId === myTeamId) {
        setHasBuzzed(true);
        setScreen('textAnswer');
      }
    });

    socket.on('game:reset', () => {
      setScore(0);
      setScreen('waiting');
      setHasAnswered(false);
      setSelectedAnswer(null);
      setCurrentRound(null);
      setMyTeamId(null);
      localStorage.removeItem('playerGameState');
      localStorage.removeItem('playerName');
      
      // Redirect back to join page
      navigate('/join');
    });

    return () => {
      socket.off('game:joined');
      socket.off('round:started');
      socket.off('question:new');
      socket.off('answer:received');
      socket.off('answer:reveal');
      socket.off('round:complete');
      socket.off('category:choose');
      socket.off('category:selected');
      socket.off('player:buzzed');
      socket.off('buzz:rejected');
      socket.off('answer:result');
      socket.off('game:reset');
      socket.off('streak:complete');
    };
  }, [socket, myTeamId, navigate, score]);

  // Save player state whenever score changes
  useEffect(() => {
    if (myTeamId && playerName) {
      const state = { 
        teamId: myTeamId, 
        teamName: playerName, 
        score,
        joined: true 
      };
      localStorage.setItem('playerGameState', JSON.stringify(state));
    }
  }, [score, myTeamId, playerName]);

  const handleBuzzer = (answerIndex) => {
    if (hasAnswered || screen !== 'question' || !socket) return;
    setHasAnswered(true);
    setSelectedAnswer(answerIndex);
    socket.emit('player:answer', answerIndex);
  };

  const handleBuzzIn = () => {
    if (hasBuzzed || !socket) return;
    socket.emit('player:buzzIn');
  };

  const handleBuzzAnswer = (answerIndex) => {
    if (hasAnswered || !socket) return;
    socket.emit('player:buzzAnswer', answerIndex);
    setHasAnswered(true);
    setSelectedAnswer(answerIndex);
  };

  const handleCategorySelect = (categoryName) => {
    if (!socket || !canChooseCategory) return;
    socket.emit('category:select', categoryName);
    setScreen('waiting');
  };

  const handleOrderingSubmit = (orderIndices) => {
    if (hasAnswered || !socket) return;
    socket.emit('player:orderingAnswer', orderIndices);
    setHasAnswered(true);
  };

  const handleMemoryAnswer = (answerIndex) => {
    if (hasAnswered || !socket) return;
    socket.emit('player:answer', answerIndex);
    setHasAnswered(true);
    setSelectedAnswer(answerIndex);
  };

  const handleStreakAnswer = (answer) => {
    if (hasAnswered || !socket) return;
    socket.emit('player:streakAnswer', answer);
    setHasAnswered(true);
    setSelectedAnswer(answer);
  };

  const handleStealPoints = (victimTeamId) => {
    if (!socket || !canStealPoints) return;
    socket.emit('player:stealPoints', victimTeamId);
    setCanStealPoints(false);
    setScreen('waiting');
  };

  // Guard: Don't render if no player found
  if (!playerName) {
    return (
      <div className="bg-gray-900 min-h-screen text-white flex items-center justify-center">
        <div className="text-center">
          <div className="text-6xl mb-4 animate-spin">⏳</div>
          <p className="text-xl">Redirecting to join page...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-900 min-h-screen text-white flex flex-col">
      <GameHeader 
        playerName={playerName} 
        score={score} 
        status={screen === 'question' ? 'live' : 'waiting'}
      />

      {/* Category Choice Screen */}
      {screen === 'categoryChoice' && canChooseCategory && categoryChoice && (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md">
            <div className="text-center mb-6">
              <h3 className="text-2xl font-bold mb-2">📁 Choose a Category</h3>
              <p className="text-gray-400">You're in last place - pick wisely!</p>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {categoryChoice.categories.map((category) => (
                <button
                  key={category}
                  onClick={() => handleCategorySelect(category)}
                  className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-2xl py-6 px-8 rounded-2xl shadow-xl transform transition-all active:scale-95"
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Waiting Screen */}
      {screen === 'waiting' && (
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="text-center">
            <div className="text-6xl mb-4 animate-pulse">⏳</div>
            <h3 className="text-2xl font-bold mb-2">Get Ready!</h3>
            <p className="text-gray-400">
              {categoryChoice && !canChooseCategory 
                ? `Waiting for ${categoryChoice.choosingTeam?.name} to choose...`
                : 'Next question coming...'}
            </p>
          </div>
        </div>
      )}

      {/* Question Screen */}
      {screen === 'question' && (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md">
            {/* Timer */}
            {timeLimit && (
              <div className="mb-4">
                <QuestionTimer 
                  timeLimit={timeLimit}
                  serverTime={serverTime}
                />
              </div>
            )}

            {/* Round-specific instructions */}
            {currentRound === 'category' && (
              <div className="text-center mb-4 p-3 bg-yellow-600 rounded-xl">
                <p className="text-sm font-bold">⚡ Speed matters! Faster = More Points!</p>
              </div>
            )}

            {currentRound === 'redButton' && !buzzedTeam && (
              <div className="text-center mb-4 p-3 bg-red-600 rounded-xl">
                <p className="text-sm font-bold">🔴 Buzz in first to answer!</p>
              </div>
            )}

            {currentRound === 'redButton' && buzzedTeam && buzzedTeam.teamId !== myTeamId && (
              <div className="text-center mb-4 p-4 bg-gray-700 rounded-xl">
                <p className="text-lg font-bold">🔒 {buzzedTeam.teamName} buzzed in!</p>
                <p className="text-sm text-gray-300">Waiting for their answer...</p>
              </div>
            )}

            {/* Red Button: Buzz Button */}
            {currentRound === 'redButton' && !buzzedTeam && (
              <div className="flex justify-center">
                <button
                  onClick={handleBuzzIn}
                  disabled={hasBuzzed}
                  className={`w-48 h-48 rounded-full text-6xl font-bold shadow-2xl transform transition-all ${
                    hasBuzzed
                      ? 'bg-gray-600 cursor-not-allowed'
                      : 'bg-red-600 hover:bg-red-700 active:scale-95 hover:shadow-red-500/50'
                  }`}
                >
                  🔴
                </button>
              </div>
            )}

            {/* Ordering Round */}
              <div className="bg-gray-800 p-6 rounded-xl">
                <OrderingQuestion
                  items={orderingItems}
                  onSubmit={handleOrderingSubmit}
                  disabled={hasAnswered}
                />
              </div>

            {/* Memory Round */}
            {currentRound === 'memory' && (
              <div className="bg-gray-800 p-6 rounded-xl">
                {!memorySequenceComplete ? (
                  <MemorySequence
                    sequence={memorySequence}
                    displayTime={sequenceDisplayTime}
                    onSequenceComplete={() => setMemorySequenceComplete(true)}
                  />
                ) : (
                  <>
                    <div className="text-center mb-4">
                      <p className="text-xl font-bold text-gray-200">{memoryQuestion}</p>
                    </div>
                    <div className="grid grid-cols-1 gap-3">
                      {memoryOptions.map((option, index) => (
                        <button
                          key={index}
                          onClick={() => handleMemoryAnswer(index)}
                          disabled={hasAnswered}
                          className={`
                            p-4 rounded-lg font-semibold text-lg transition-all
                            ${hasAnswered
                              ? selectedAnswer === index
                                ? 'bg-blue-600 text-white'
                                : 'bg-gray-600 text-gray-400 cursor-not-allowed'
                              : 'bg-blue-500 text-white hover:bg-blue-600 active:scale-95'
                            }
                          `}
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                    {hasAnswered && (
                      <div className="text-center mt-4">
                        <p className="text-lg text-gray-300 animate-pulse">
                          Answer submitted! ✓
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {currentRound === 'streak' && (
              <div className="space-y-4">
                {/* Streak indicator */}
                <div className="text-center p-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-xl shadow-xl">
                  <div className="flex items-center justify-center gap-4">
                    <div>
                      <p className="text-sm text-purple-200">Streak</p>
                      <p className="text-4xl font-bold">🔥 {streakCount}</p>
                    </div>
                    <div className="h-12 w-px bg-purple-300"></div>
                    <div>
                      <p className="text-sm text-purple-200">Correct</p>
                      <p className="text-2xl font-bold">{totalCorrect}</p>
                    </div>
                    <div className="h-12 w-px bg-purple-300"></div>
                    <div>
                      <p className="text-sm text-purple-200">Remaining</p>
                      <p className="text-2xl font-bold">{questionsRemaining}</p>
                    </div>
                  </div>
                </div>

                {/* Question */}
                <div className="bg-gray-800 p-6 rounded-xl">
                  <p className="text-2xl font-bold text-center mb-6 text-gray-100">
                    {streakQuestion}
                  </p>

                  {/* True/False buttons */}
                  <div className="grid grid-cols-2 gap-4">
                    <button
                      onClick={() => handleStreakAnswer(true)}
                      disabled={hasAnswered}
                      className={`p-8 text-3xl font-bold rounded-xl shadow-lg transform transition-all ${
                        hasAnswered
                          ? selectedAnswer === true
                            ? 'bg-green-700 scale-95'
                            : 'bg-gray-600 cursor-not-allowed opacity-50'
                          : 'bg-green-600 hover:bg-green-700 active:scale-95 hover:shadow-green-500/50'
                      }`}
                    >
                      ✓ TRUE
                    </button>
                    <button
                      onClick={() => handleStreakAnswer(false)}
                      disabled={hasAnswered}
                      className={`p-8 text-3xl font-bold rounded-xl shadow-lg transform transition-all ${
                        hasAnswered
                          ? selectedAnswer === false
                            ? 'bg-red-700 scale-95'
                            : 'bg-gray-600 cursor-not-allowed opacity-50'
                          : 'bg-red-600 hover:bg-red-700 active:scale-95 hover:shadow-red-500/50'
                      }`}
                    >
                      ✗ FALSE
                    </button>
                  </div>

                  {hasAnswered && (
                    <div className="text-center mt-4">
                      <p className="text-lg text-gray-300 animate-pulse">
                        {selectedAnswer === 'skip' ? 'Time out - Skipped! ⏭️' : 'Answer submitted! ✓'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Regular Multiple Choice (Warmup & Category) */}
            {(currentRound === 'warmup' || currentRound === 'category') && (
              <>
                {/* Big Red Circular Button */}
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
              </>
            )}

            {hasAnswered && (currentRound === 'warmup' || currentRound === 'category') && (
              <div className="text-center mt-6">
                <p className="text-lg text-gray-300 animate-pulse">
                  Answer submitted! ✓
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Buzzer Answer Screen (Red Button) */}
      {screen === 'textAnswer' && (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md">
            <div className="text-center mb-6">
              <div className="text-6xl mb-4">🔴</div>
              <h3 className="text-2xl font-bold mb-2">You Buzzed In!</h3>
              <p className="text-gray-400">Choose your answer quickly!</p>
            </div>

            {timeLimit && (
              <div className="mb-4">
                <QuestionTimer 
                  timeLimit={timeLimit}
                  serverTime={serverTime}
                />
              </div>
            )}

            {/* Show buzzer buttons */}
            <div className="flex justify-center mb-6">
              <BuzzerButton
                index={0}
                variant="circle"
                isSelected={selectedAnswer === 0}
                isDisabled={hasAnswered}
                onClick={() => handleBuzzAnswer(0)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((index) => (
                <BuzzerButton
                  key={index}
                  index={index}
                  variant="rectangle"
                  isSelected={selectedAnswer === index}
                  isDisabled={hasAnswered}
                  onClick={() => handleBuzzAnswer(index)}
                />
              ))}
            </div>

            {hasAnswered && (
              <div className="text-center mt-6">
                <p className="text-lg text-gray-300 animate-pulse">
                  Answer submitted! ✓
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Feedback Screen */}
      {screen === 'feedback' && (
        <div className={`flex-1 flex items-center justify-center ${
          selectedAnswer === 'skip' ? 'bg-yellow-600' : isCorrect ? 'bg-green-600' : 'bg-red-600'
        }`}>
          <div className="text-center p-8 animate-bounce">
            <div className="text-9xl mb-4">
              {selectedAnswer === 'skip' ? '⏭️' : isCorrect ? '✅' : '❌'}
            </div>
            <h3 className="text-4xl font-bold">
              {selectedAnswer === 'skip' ? 'Skipped!' : isCorrect ? 'Correct!' : 'Wrong!'}
            </h3>
            
            {isCorrect && points > 0 && (
              <div className="mt-4">
                <p className="text-5xl font-bold text-yellow-300">+{points} pts</p>
                
                {currentRound === 'streak' && (
                  <div className="mt-4">
                    <p className="text-3xl">🔥 Streak: {streakCount}</p>
                    {streakCount > 3 && (
                      <p className="text-xl text-yellow-200 mt-2">On Fire! 🚀</p>
                    )}
                  </div>
                )}
                {/* Show time bonus breakdown for Category round */}
                {currentRound === 'category' && timeBonus > 0 && (
                  <div className="mt-3 text-xl">
                    <p>⚡ Speed Bonus: +{timeBonus}</p>
                    {responseTime && (
                      <p className="text-lg text-green-200">Time: {responseTime}s</p>
                    )}
                  </div>
                )}
                
                {/* Show fastest indicator for Category round */}
                {currentRound === 'category' && isFastest && (
                  <p className="text-2xl mt-2">🏃 Super Fast!</p>
                )}
              </div>
            )}

            {/* Skip feedback */}
            {currentRound === 'streak' && selectedAnswer === 'skip' && (
              <div className="mt-4">
                <p className="text-3xl text-yellow-100">Streak Preserved: 🔥 {streakCount}</p>
                <p className="text-xl text-yellow-200 mt-2">No points, but streak safe!</p>
              </div>
            )}

            {currentRound === 'streak' && streakBroken && (
              <div className="mt-4">
                <p className="text-2xl text-orange-200">💔 Streak Broken!</p>
                <p className="text-lg">Starting over...</p>
              </div>
            )}
                  
            {!isCorrect && points < 0 && (
              <p className="text-3xl mt-4">{points} pts</p>
            )}
          </div>
        </div>
      )}

      {screen === 'steal' && canStealPoints && (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md">
            <div className="text-center mb-6">
              <div className="text-6xl mb-4">💀</div>
              <h3 className="text-2xl font-bold mb-2">Choose Your Victim!</h3>
              <p className="text-gray-400">Steal 10 points from another team</p>
            </div>

            <div className="space-y-3">
              {availableTeams.map((team) => (
                <button
                  key={team.id}
                  onClick={() => handleStealPoints(team.id)}
                  className="w-full bg-gradient-to-r from-red-600 to-purple-600 hover:from-red-700 hover:to-purple-700 text-white font-bold text-xl py-4 px-6 rounded-xl shadow-xl transform transition-all active:scale-95"
                >
                  {team.name} ({team.score} pts)
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Round Complete */}
      {screen === 'roundComplete' && (
        <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-b from-purple-900 to-gray-900">
          <div className="text-center">
            <div className="text-6xl mb-4">🏆</div>
            <h3 className="text-3xl font-bold mb-4">Round Complete!</h3>
            <p className="text-2xl font-bold text-yellow-400">Your Score: {score}</p>
            <p className="text-gray-400 mt-4">Get ready for the next round!</p>
          </div>
        </div>
      )}
      {screen === 'streakComplete' && (
        <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-b from-purple-900 via-pink-900 to-gray-900">
          <div className="text-center">
            <div className="text-9xl mb-6 animate-bounce">🔥</div>
            <h3 className="text-4xl font-bold mb-4">Streak Round Complete!</h3>
            <div className="space-y-3">
              <p className="text-3xl font-bold text-yellow-400">Total Score: {score}</p>
              <p className="text-xl text-purple-300">Final Streak: {streakCount}</p>
              <p className="text-lg text-gray-300">Correct Answers: {totalCorrect}</p>
            </div>
            <p className="text-gray-400 mt-6">Waiting for other players...</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default Play;
