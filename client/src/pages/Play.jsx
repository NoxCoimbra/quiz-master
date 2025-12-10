import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../hooks/useSocket';
import BuzzerButton from '../components/BuzzerButton';
import GameHeader from '../components/GameHeader';

function Play() {
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [playerName, setPlayerName] = useState('');
  const [myTeamId, setMyTeamId] = useState(null);
  const [score, setScore] = useState(0);
  const [screen, setScreen] = useState('waiting');
  const [currentRound, setCurrentRound] = useState(null);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [isCorrect, setIsCorrect] = useState(false);
  const [isFastest, setIsFastest] = useState(false);
  const [categoryChoice, setCategoryChoice] = useState(null);
  const [canChooseCategory, setCanChooseCategory] = useState(false);

  useEffect(() => {
    if (!socket) return;

    const name = localStorage.getItem('playerName') || 'Player';
    setPlayerName(name);
    
    // Restore player state if available
    const savedState = localStorage.getItem('playerGameState');
    if (savedState) {
      try {
        const state = JSON.parse(savedState);
        setScore(state.score || 0);
        setMyTeamId(state.teamId);
        console.log('✅ Restored player state from localStorage');
      } catch (e) {
        console.error('Failed to restore state:', e);
      }
    }
    
    socket.emit('player:join', name);

    socket.on('game:joined', (data) => {
      setMyTeamId(data.teamId);
      console.log(`✅ Joined as ${data.teamName} with ID: ${data.teamId}`);
      
      // Save team ID
      const state = { teamId: data.teamId, score };
      localStorage.setItem('playerGameState', JSON.stringify(state));
    });

    socket.on('round:started', (data) => {
      setCurrentRound(data.roundType);
      setScreen('waiting');
    });

    socket.on('question:new', () => {
      setHasAnswered(false);
      setSelectedAnswer(null);
      setScreen('question');
      setCanChooseCategory(false);
    });

    socket.on('answer:received', (data) => {
      setIsCorrect(data.isCorrect);
      setIsFastest(data.isFastest || false);
      
      if (data.isCorrect) {
        setScore(prev => prev + data.points);
      }
      
      setScreen('feedback');
      setTimeout(() => setScreen('waiting'), 2000);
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
      socket.off('game:reset');
    };
  }, [socket, myTeamId]);

  // Save player state whenever score changes
  useEffect(() => {
    if (myTeamId) {
      const state = { teamId: myTeamId, score };
      localStorage.setItem('playerGameState', JSON.stringify(state));
    }
  }, [score, myTeamId]);

  const handleBuzzer = (answerIndex) => {
    if (hasAnswered || screen !== 'question' || !socket) return;
    setHasAnswered(true);
    setSelectedAnswer(answerIndex);
    socket.emit('player:answer', answerIndex);
  };

  const handleCategorySelect = (categoryName) => {
    if (!socket || !canChooseCategory) return;
    socket.emit('category:select', categoryName);
    setScreen('waiting');
  };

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

      {/* Buzz Controller */}
      {screen === 'question' && (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md">
            {/* Show round-specific instructions */}
            {currentRound === 'category' && (
              <div className="text-center mb-4 p-3 bg-yellow-600 rounded-xl">
                <p className="text-sm font-bold">⚡ Speed matters! Fastest correct answer wins bonus points!</p>
              </div>
            )}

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
            {isCorrect && isFastest && (
              <div className="mt-4">
                <p className="text-3xl">⚡ FASTEST!</p>
                <p className="text-xl">+Bonus Points!</p>
              </div>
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
