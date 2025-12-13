import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../hooks/useSocket';
import BuzzerButton from '../components/BuzzerButton';
import GameHeader from '../components/GameHeader';
import QuestionTimer from '../components/QuestionTimer';

function Play() {
  const { socket } = useSocket();
  const navigate = useNavigate();
  
  // Check if user has joined via /join page
  const [playerName] = useState(() => {
    try {
      const saved = localStorage.getItem('playerGameState');
      if (!saved) {
        console.error('❌ No player state found - redirecting to join');
        return null;
      }
      const state = JSON.parse(saved);
      if (!state.joined || !state.teamName) {
        console.error('❌ Invalid player state - redirecting to join');
        return null;
      }
      return state.teamName;
    } catch {
      console.error('❌ Failed to parse player state - redirecting to join');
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

  // Redirect to join page if user hasn't joined
  useEffect(() => {
    if (!playerName) {
      console.log('🚫 No player found - redirecting to /join');
      navigate('/join');
    }
  }, [playerName, navigate]);

  useEffect(() => {
    if (!socket || !playerName) return;

    console.log('🔄 Auto-rejoining as:', playerName);
    socket.emit('player:join', playerName);

    const handleJoined = (data) => {
      console.log('✅ Rejoined successfully:', data);
      setMyTeamId(data.teamId);
      
      if (data.reconnected) {
        console.log(`🔄 Reconnected with score: ${data.score}`);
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
      
      console.log('💾 Saved player state:', playerState);
      
      socket.off('game:joined', handleJoined);
    };

    socket.on('game:joined', handleJoined);

    return () => {
      socket.off('game:joined', handleJoined);
    };
  }, [socket, playerName]);

  useEffect(() => {
    if (!socket) return;
  
    socket.on('round:started', (data) => {
      setCurrentRound(data.roundType);
      setScreen('waiting');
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
      console.log('Question received:', { round: data.roundType, timeLimit: data.timeLimit });
    });

    socket.on('answer:received', (data) => {
      setIsCorrect(data.isCorrect);
      setIsFastest(data.isFastest || false);
      setPoints(data.points || 0);
      setTimeBonus(data.timeBonus || 0);
      setResponseTime(data.responseTime || null);
      
      if (data.isCorrect) {
        setScore(prev => prev + data.points);
      } else if (data.points < 0) {
        setScore(prev => prev + data.points); // Apply penalty
      }
      
      setScreen('feedback');
      setTimeout(() => setScreen('waiting'), 3000);
    });

    socket.on('round:complete', () => {
      setScreen('roundComplete');
    });

    socket.on('category:choose', (data) => {
      console.log('📋 Category choice event received:', data);
      console.log(`My team ID: ${myTeamId}, Choosing team ID: ${data.choosingTeam?.id}`);
      
      setCategoryChoice(data);
      // Check if this player is the one who should choose
      if (data.choosingTeam && data.choosingTeam.id === myTeamId) {
        console.log('✅ I am the choosing team!');
        setCanChooseCategory(true);
        setScreen('categoryChoice');
      } else {
        console.log('⏳ Waiting for other team to choose');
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
        console.log('🔴 You buzzed in!');
      } else {
        console.log(`🔴 ${data.teamName} buzzed in first`);
      }
    });

    socket.on('buzz:rejected', (data) => {
      console.log('🚫 Buzz rejected:', data.reason);
    });

    socket.on('answer:result', (data) => {
      console.log('Answer result broadcast:', data);
    });

    socket.on('game:reset', () => {
      console.log('🔄 Game reset received - redirecting to join page');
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
      socket.off('round:complete');
      socket.off('category:choose');
      socket.off('category:selected');
      socket.off('player:buzzed');
      socket.off('buzz:rejected');
      socket.off('answer:result');
      socket.off('game:reset');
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
    console.log('🔴 Buzzing in...');
  };

  const handleBuzzAnswer = (answerIndex) => {
    if (hasAnswered || !socket) return;
    socket.emit('player:buzzAnswer', answerIndex);
    setHasAnswered(true);
    setSelectedAnswer(answerIndex);
    console.log('🔴 Submitted buzz answer:', answerIndex);
  };

  const handleCategorySelect = (categoryName) => {
    if (!socket || !canChooseCategory) return;
    socket.emit('category:select', categoryName);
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

            {/* Regular Multiple Choice (Warmup & Category) */}
            {currentRound !== 'redButton' && (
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

            {hasAnswered && currentRound !== 'redButton' && (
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
          isCorrect ? 'bg-green-600' : 'bg-red-600'
        }`}>
          <div className="text-center p-8 animate-bounce">
            <div className="text-9xl mb-4">{isCorrect ? '✅' : '❌'}</div>
            <h3 className="text-4xl font-bold">{isCorrect ? 'Correct!' : 'Wrong!'}</h3>
            
            {isCorrect && points > 0 && (
              <div className="mt-4">
                <p className="text-5xl font-bold text-yellow-300">+{points} pts</p>
                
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
            
            {!isCorrect && points < 0 && (
              <p className="text-3xl mt-4">{points} pts</p>
            )}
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
    </div>
  );
}

export default Play;
