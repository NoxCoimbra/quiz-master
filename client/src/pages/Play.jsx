import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../hooks/useSocket';
import GameHeader from '../components/GameHeader';
import RoundControls from '../components/RoundControls';
import FeedbackScreen from '../components/FeedbackScreen';
import TeamSelectButtons from '../components/PlayPage/TeamSelectButtons';
import DecreasingLifeBar from '../components/PlayPage/DecreasingLifeBar';
import WaitingScreen from '../components/PlayPage/WaitingScreen';
import CategoryChoiceScreen from '../components/PlayPage/CategoryChoiceScreen';
import RoundCompleteScreen from '../components/PlayPage/RoundCompleteScreen';
import EliminatedScreen from '../components/PlayPage/EliminatedScreen';
import BackgroundDecorations from '../components/PlayPage/BackgroundDecorations';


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
  const currentRoundRef = useRef(null); // Track in ref to avoid closure issues
  const [hasAnswered, setHasAnswered] = useState(false);
  const hasAnsweredRef = useRef(false); // Track in ref to avoid closure issues
  const canStealPointsRef = useRef(false); // Track in ref to avoid closure issues
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [isCorrect, setIsCorrect] = useState(false);
  const [isFastest, setIsFastest] = useState(false);
  const [categoryChoice, setCategoryChoice] = useState(null);
  const [canChooseCategory, setCanChooseCategory] = useState(false);
  
  // Timer state (for future use)
  const [_timeLimit, setTimeLimit] = useState(null);
  const [_serverTime, setServerTime] = useState(null);
  
  // Red Button state
  const [hasBuzzed, setHasBuzzed] = useState(false);
  const [buzzedTeam, setBuzzedTeam] = useState(null);
  
  // Feedback state
  const [points, setPoints] = useState(0);
  const [timeBonus, setTimeBonus] = useState(0);
  const [responseTime, setResponseTime] = useState(null);
  
  // Ordering Round state
  const [orderingItems, setOrderingItems] = useState([]);
  const [correctPositions, setCorrectPositions] = useState(null);
  const [totalPositions, setTotalPositions] = useState(null);
  
  // Memory Round state
  const [memoryQuestion, setMemoryQuestion] = useState('');
  const [memoryMedia, setMemoryMedia] = useState(null);
  const [memorySequenceComplete, setMemorySequenceComplete] = useState(false);

  // Streak Round state
  const [streakCount, setStreakCount] = useState(0);
  const [questionsRemaining, setQuestionsRemaining] = useState(0);
  const [streakBroken, setStreakBroken] = useState(false);
  const [totalCorrect, setTotalCorrect] = useState(0);

  // Life-Stealer Round state
  const [canStealPoints, setCanStealPoints] = useState(false);
  const [availableTeams, setAvailableTeams] = useState([]);
  const [hasSelectedSteal, setHasSelectedSteal] = useState(false);

  // Decreasing Round state
  const [lifePoints, setLifePoints] = useState(null);
  const [isEliminated, setIsEliminated] = useState(false);
  const [decreasingPoints, setDecreasingPoints] = useState(null);
  const [alivePlayers, setAlivePlayers] = useState([]);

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
      currentRoundRef.current = data.roundType; // Update ref too
      setScreen('waiting');
    });

    socket.on('streak:complete', () => {
      setScreen('streakComplete');
    });

    socket.on('question:new', (data) => {
      // SET CURRENT ROUND FIRST!
      setCurrentRound(data.roundType);
      currentRoundRef.current = data.roundType; // Update ref too
      
      setHasAnswered(false);
      hasAnsweredRef.current = false; // Reset ref too
      setSelectedAnswer(null);
      setHasBuzzed(false);
      setBuzzedTeam(null);
      setTimeLimit(data.timeLimit || null);
      setServerTime(data.serverTime || null);
      setScreen('question');
      setCanChooseCategory(false);
      setCorrectPositions(null);
      setTotalPositions(null);
      
      // Life-Stealer round: Reset steal state for new question
      if (data.roundType === 'lifestealer') {
        setCanStealPoints(false);
        setAvailableTeams([]);
        setHasSelectedSteal(false);
      }
      
      // Ordering round specific
      // Data structure: { originalItems: [...], question: { answers: [...] } }
      if (data.roundType === 'ordering') {
        // originalItems is at top level, fallback to nested question.answers
        const items = data.originalItems || data.question?.answers || [];
        setOrderingItems(items);
      }
      
      // Memory round specific
      // Data structure: { sequence, media, options, question (text), sequenceDisplayTime, hasMedia }
      if (data.roundType === 'memory') {
        setMemoryMedia(data.media || null);
        // Question text is at top level (not nested)
        setMemoryQuestion(data.question || '');
        setMemorySequenceComplete(false);
      }

      if (data.roundType === 'streak') {
        setStreakCount(data.streak || 0);
        setQuestionsRemaining(data.totalQuestions - data.questionNumber);
        setTotalCorrect(data.correctAnswers || 0);
        setStreakBroken(false);
      }

      // Final Countdown (Decreasing) round specific
      if (data.roundType === 'decreasing') {
        const myLife = data.lifePoints?.[myTeamId] || 0;
        setLifePoints(myLife);
        setDecreasingPoints(myLife);
        setAlivePlayers(data.alivePlayers || 0);
        
        // Check if we're already eliminated
        if (myLife <= 0 || isEliminated) {
          setScreen('eliminated');
        }
      }
      
    });

    socket.on('teams:list', (teams) => {
      setAvailableTeams(teams.filter(t => t.id !== myTeamId));
    });

    socket.on('steal:complete', () => {
      // If we were the stealer, go back to waiting
      if (canStealPoints) {
        setCanStealPoints(false);
        setHasSelectedSteal(false);
        setScreen('feedback');
        // Show success feedback briefly then go to waiting
        setTimeout(() => setScreen('waiting'), 3000);
      }
    });

    // Decreasing Round Events
    socket.on('decreasing:lifePoints', (data) => {
      setLifePoints(data.lifePoints);
      setIsEliminated(data.isEliminated);
      if (data.isEliminated) {
        setScreen('eliminated');
      }
    });

    socket.on('decreasing:results', (data) => {
      // Update life points after question results
      const myResult = data.results.find(r => r.teamId === myTeamId);
      if (myResult) {
        setLifePoints(myResult.newLife);
        setDecreasingPoints(myResult.newLife); // Update the visual bar
        setIsEliminated(myResult.eliminated);
        setPoints(myResult.pointChange);
        setIsCorrect(myResult.correct);
        setAlivePlayers(data.alivePlayers);
        
        if (myResult.eliminated) {
          setScreen('eliminated');
        } else {
          // Show feedback briefly, server will auto-send next question in 7s
          setScreen('feedback');
        }
      }
    });

    socket.on('decreasing:winner', () => {
      setScreen('decreasingComplete');
    });

    socket.on('answer:received', (data) => {
      // If we haven't manually answered yet, this must be from gamepad
      if (!hasAnsweredRef.current) {
        setHasAnswered(true);
        hasAnsweredRef.current = true;
        setSelectedAnswer(data.correctAnswer !== undefined ? 'gamepad' : null);
      }
      
      // Store the answer data but DON'T show feedback yet
      // Feedback will be shown when timer expires (answer:reveal event)
      setIsCorrect(data.isCorrect);
      setIsFastest(data.isFastest || false);
      setPoints(data.points || 0);
      setTimeBonus(data.timeBonus || 0);
      setResponseTime(data.responseTime || null);

      // Ordering round specific - store partial score data
      if (currentRoundRef.current === 'ordering') {
        setCorrectPositions(data.correctPositions || null);
        setTotalPositions(data.totalPositions || null);
      }

      if (currentRoundRef.current === 'streak') {
        setStreakCount(data.streak || 0);
        setStreakBroken(data.streakBroken || false);
        setTotalCorrect(data.correctAnswers || 0);
        setQuestionsRemaining(data.questionsRemaining || 0);
        
        // Streak round: Show feedback immediately for streak
        setScreen('feedback');
        setTimeout(() => setScreen('waiting'), 2000);
      }
      // For other rounds: DON'T show feedback yet, wait for answer:reveal

      // Life Stealer: If this player can steal, show the steal screen
      if (currentRoundRef.current === 'lifestealer' && data.canSteal) {
        setCanStealPoints(true);
        canStealPointsRef.current = true;
        socket.emit('request:teams');
        setScreen('steal');
      }
      
      // Update score
      if (data.isCorrect) {
        setScore(prev => prev + data.points);
      } else if (data.points < 0) {
        setScore(prev => prev + data.points); // Apply penalty
      }
    });

    socket.on('answer:reveal', () => {
      // Streak round: handle auto-skip
      if (currentRoundRef.current === 'streak') {
        if (!hasAnsweredRef.current) {
          setSelectedAnswer('skip');
          setIsCorrect(false);
          setPoints(0);
        }
        setScreen('feedback');
        return;
      }
      
      // Life Stealer: If player can steal, keep them on steal screen
      if (currentRoundRef.current === 'lifestealer' && canStealPointsRef.current) {
        return;
      }
      
      // For ALL other rounds: Show feedback now that timer expired
      if (!hasAnsweredRef.current) {
        setSelectedAnswer('skip');
        setIsCorrect(false);
        setPoints(0);
      }
      
      setScreen('feedback');
      
      // Fallback: If server doesn't auto-advance, go back to waiting after 6s
      setTimeout(() => {
        setScreen((current) => current === 'feedback' ? 'waiting' : current);
      }, 6000);
    });

    socket.on('round:complete', () => {
      setScreen('roundComplete');
    });

    socket.on('category:choose', (data) => {
      setHasAnswered(false);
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

    socket.on('memory:questionReady', () => {
      setMemorySequenceComplete(true);
    });

    socket.on('player:buzzed', (data) => {
      setBuzzedTeam(data);
      if (data.teamId === myTeamId) {
        setHasBuzzed(true);
        setScreen('textAnswer');
      }
    });

    socket.on('buzz:rejected', () => {
      setHasBuzzed(false);
    });

    socket.on('game:reset', () => {
      setScore(0);
      setScreen('waiting');
      setHasAnswered(false);
      setSelectedAnswer(null);
      setCurrentRound(null);
      currentRoundRef.current = null; // Reset ref too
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
      socket.off('decreasing:lifePoints');
      socket.off('decreasing:results');
      socket.off('decreasing:winner');
      socket.off('memory:questionReady');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket, myTeamId, navigate]);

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

  // Decreasing points timer - simulates real-time point decrease
  useEffect(() => {
    if (currentRound !== 'decreasing' || hasAnswered || isEliminated || screen !== 'question') {
      return;
    }

    const decreaseRate = 10; // points per second
    const interval = setInterval(() => {
      setDecreasingPoints(prev => Math.max(0, prev - (decreaseRate / 10)));
    }, 100); // Update every 100ms for smooth animation

    return () => clearInterval(interval);
  }, [currentRound, hasAnswered, isEliminated, screen]);

  const handleBuzzer = (answerIndex) => {
    if (hasAnswered || screen !== 'question' || !socket) return;
    setHasAnswered(true);
    hasAnsweredRef.current = true; // Update ref too
    setSelectedAnswer(answerIndex);
    
    // Use specific handler for lifestealer round
    if (currentRound === 'lifestealer') {
      socket.emit('player:lifestealerAnswer', answerIndex);
    } else {
      socket.emit('player:answer', answerIndex);
    }
  };

  const handleBuzzIn = () => {
    if (hasBuzzed || !socket) return;
    socket.emit('player:buzzIn');
  };

  const handleBuzzAnswer = (answerIndex) => {
    if (hasAnswered || !socket) return;
    socket.emit('player:buzzAnswer', answerIndex);
    setHasAnswered(true);
    hasAnsweredRef.current = true;
    setSelectedAnswer(answerIndex);
  };

  const handleCategorySelect = (categoryIndex) => {
    if (!socket || !canChooseCategory) return;
    const categoryName = categoryChoice.categories[categoryIndex];
    socket.emit('category:select', categoryName);
    setScreen('waiting');
    
    
  };

  const handleOrderingSubmit = (orderIndices) => {
    if (hasAnswered || !socket) return;
    socket.emit('player:orderingAnswer', orderIndices);
    setHasAnswered(true);
    hasAnsweredRef.current = true;
  };

  const handleMemoryAnswer = (answerIndex) => {
    if (hasAnswered || !socket) return;
    socket.emit('player:answer', answerIndex);
    setHasAnswered(true);
    hasAnsweredRef.current = true;
    setSelectedAnswer(answerIndex);
  };

  const handleStreakAnswer = (answer) => {
    if (hasAnswered || !socket) return;
    socket.emit('player:streakAnswer', answer);
    setHasAnswered(true);
    hasAnsweredRef.current = true;
    setSelectedAnswer(answer);
  };

  const handleStealPoints = (victimTeamId) => {
    if (!socket || !canStealPoints || hasSelectedSteal) return;
    setHasSelectedSteal(true);
    socket.emit('player:stealPoints', victimTeamId);
  };

  const handleDecreasingAnswer = (answerIndex) => {
    if (hasAnswered || !socket || isEliminated) return;
    setHasAnswered(true);
    hasAnsweredRef.current = true;
    setSelectedAnswer(answerIndex);
    socket.emit('player:answerDecreasing', answerIndex);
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
    <div className="relative h-screen bg-[#2a1515] text-white flex flex-col overflow-hidden">
       {screen === 'feedback' && (
        <FeedbackScreen
          isCorrect={isCorrect}
          points={points}
          selectedAnswer={selectedAnswer}
          currentRound={currentRound}
          streakCount={streakCount}
          streakBroken={streakBroken}
          timeBonus={timeBonus}
          responseTime={responseTime}
          isFastest={isFastest}
          correctPositions={correctPositions}
          totalPositions={totalPositions}
        />
      )}
      <BackgroundDecorations />
      <GameHeader 
        playerName={playerName} 
        score={score} 
        status={screen === 'question' ? 'live' : 'waiting'}
      />

      {/* Final Countdown (Decreasing) Round - Life Points Display */}
      {currentRound === 'decreasing' && !isEliminated && (
        <DecreasingLifeBar
          lifePoints={lifePoints}
          decreasingPoints={decreasingPoints}
          hasAnswered={hasAnswered}
          alivePlayers={alivePlayers}
        />
      )}

      {screen === 'categoryChoice' && canChooseCategory && categoryChoice && (
        <CategoryChoiceScreen
          categoryChoice={categoryChoice}
          hasAnswered={hasAnswered}
          selectedAnswer={selectedAnswer}
          onCategorySelect={handleCategorySelect}
        />
      )}

      {screen === 'waiting' && (
        <WaitingScreen
          categoryChoice={categoryChoice}
          canChooseCategory={canChooseCategory}
        />
      )}

      {/* Question Screen - Players only see controls, NO question text */}
      {screen === 'question' && (
        <div className="flex-1 flex items-center justify-center p-4 z-20">
          <div className="w-full max-w-md">

            {/* Round Controls - NO QUESTION TEXT, ONLY BUTTONS */}
            <RoundControls
              currentRound={currentRound}
              hasAnswered={hasAnswered}
              selectedAnswer={selectedAnswer}
              hasBuzzed={hasBuzzed}
              buzzedTeam={buzzedTeam}
              myTeamId={myTeamId}
              
              onBuzzer={handleBuzzer}
              onBuzzIn={handleBuzzIn}
              onBuzzAnswer={handleBuzzAnswer}
              onOrderingSubmit={handleOrderingSubmit}
              onMemoryAnswer={handleMemoryAnswer}
              onStreakAnswer={handleStreakAnswer}
              onDecreasingAnswer={handleDecreasingAnswer}
              
              orderingItems={orderingItems}
              memoryMedia={memoryMedia}
              memorySequenceComplete={memorySequenceComplete}
              memoryQuestion={memoryQuestion}
              streakCount={streakCount}
              totalCorrect={totalCorrect}
              questionsRemaining={questionsRemaining}
              isEliminated={isEliminated}
            />
          </div>
        </div>
      )}

      {/* Buzzer Answer Screen (Red Button) - Handled by RoundControls */}
      {screen === 'textAnswer' && (
        <div className="flex-1 flex items-center justify-center p-4 z-20">
          <RoundControls
            currentRound="redButton"
            hasAnswered={hasAnswered}
            selectedAnswer={selectedAnswer}
            hasBuzzed={true}
            buzzedTeam={{ teamId: myTeamId, teamName: playerName }}
            myTeamId={myTeamId}
            onBuzzAnswer={handleBuzzAnswer}
          />
        </div>
      )}

      {/* Life Stealer - Steal Screen */}
      {screen === 'steal' && canStealPoints && (
        <div className="flex-1 flex items-center justify-center p-4 z-20 bg-gradient-to-b from-purple-900/50 to-red-900/50">
          <TeamSelectButtons
            teams={availableTeams}
            onSelectTeam={handleStealPoints}
            hasSelected={hasSelectedSteal}
            stealPoints={10} // From gameConfig lifestealer.stealPoints
          />
        </div>
      )}

      {(screen === 'roundComplete' || screen === 'streakComplete' || screen === 'decreasingComplete') && (
        <RoundCompleteScreen
          roundType={screen === 'streakComplete' ? 'streak' : screen === 'decreasingComplete' ? 'decreasing' : currentRound}
          score={score}
          streakCount={streakCount}
          totalCorrect={totalCorrect}
          lifePoints={lifePoints}
          isEliminated={isEliminated}
        />
      )}

      {screen === 'eliminated' && (
        <EliminatedScreen score={score} />
      )}
    </div>
  );
}

export default Play;
