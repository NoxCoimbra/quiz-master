import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../hooks/useSocket';
import GameHeader from '../components/GameHeader';
import QuestionTimer from '../components/QuestionTimer';
import RoundControls from '../components/RoundControls';
import FeedbackScreen from '../components/FeedbackScreen';
import TeamSelectButtons from '../components/PlayPage/TeamSelectButtons';
import { Snowflake } from 'lucide-react';
import StandardOptions from '../components/PlayPage/StandardOptions';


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
  
  // Timer state (kept for future use with QuestionTimer display)
  const [timeLimit, setTimeLimit] = useState(null); // eslint-disable-line no-unused-vars
  const [serverTime, setServerTime] = useState(null); // eslint-disable-line no-unused-vars
  
  // Red Button state
  const [hasBuzzed, setHasBuzzed] = useState(false);
  const [buzzedTeam, setBuzzedTeam] = useState(null);
  
  // Feedback state
  const [points, setPoints] = useState(0);
  const [timeBonus, setTimeBonus] = useState(0);
  const [responseTime, setResponseTime] = useState(null);
  
  // Media state (images/videos)
  const [questionMedia, setQuestionMedia] = useState(null); // eslint-disable-line no-unused-vars
  
  // Ordering Round state
  const [orderingItems, setOrderingItems] = useState([]);
  const [correctPositions, setCorrectPositions] = useState(null);
  const [totalPositions, setTotalPositions] = useState(null);
  
  // Memory Round state
  const [memorySequence, setMemorySequence] = useState([]);
  const [memoryOptions, setMemoryOptions] = useState([]);
  const [memoryQuestion, setMemoryQuestion] = useState('');
  const [memoryMedia, setMemoryMedia] = useState(null);
  const [memorySequenceComplete, setMemorySequenceComplete] = useState(false);
  const [sequenceDisplayTime, setSequenceDisplayTime] = useState(5000);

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
      setQuestionMedia(data.media || null);
      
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
        console.log('📊 Ordering items received:', items);
        setOrderingItems(items);
      }
      
      // Memory round specific
      // Data structure: { sequence, media, options, question (text), sequenceDisplayTime, hasMedia }
      if (data.roundType === 'memory') {
        console.log('🧠 Setting memory data:', data);
        setMemorySequence(data.sequence || []);
        setMemoryMedia(data.media || null);
        // Options are at top level for memory round
        setMemoryOptions(data.options || data.answers || []);
        // Question text is at top level (not nested)
        setMemoryQuestion(data.question || '');
        setMemorySequenceComplete(false);
        setSequenceDisplayTime(data.sequenceDisplayTime || 5000);
        console.log('✅ Memory data set:', { 
          sequence: data.sequence?.length, 
          media: !!data.media, 
          options: data.options?.length,
          question: data.question 
        });
      }

      if (data.roundType === 'streak') {
        setStreakCount(data.streak || 0);
        setQuestionsRemaining(data.totalQuestions - data.questionNumber);
        setTotalCorrect(data.correctAnswers || 0);
        setStreakBroken(false);
      }

      // Final Countdown (Decreasing) round specific
      if (data.roundType === 'decreasing') {
        console.log('💀 Final Countdown question received');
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

    socket.on('steal:complete', (data) => {
      // Show steal notification
      console.log(`💰 ${data.stealerTeam} stole ${data.stolenPoints} from ${data.victimTeam}`);
      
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
      // Mark as answered so buttons get disabled
      if (!hasAnsweredRef.current) {
        console.log('📱 Play: Received answer:received but havent manually answered - must be from gamepad');
        setHasAnswered(true);
        hasAnsweredRef.current = true;
        // Set a placeholder selected answer so UI shows we answered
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
        console.log('💰 Player can steal! Requesting teams list...');
        setCanStealPoints(true);
        canStealPointsRef.current = true; // Update ref too
        socket.emit('request:teams');
        // IMPORTANT: Switch to steal screen so player can choose a victim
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
      console.log('👁 Answer revealed - hasAnsweredRef:', hasAnsweredRef.current, 'currentRoundRef:', currentRoundRef.current);
      
      // Streak round: handle auto-skip
      if (currentRoundRef.current === 'streak') {
        if (!hasAnsweredRef.current) {
          setSelectedAnswer('skip');
          setIsCorrect(false);
          setPoints(0);
        }
        setScreen('feedback');
        // Don't set timeout - let server send next question (question:new event)
        return;
      }
      
      // Life Stealer: If player can steal, keep them on steal screen - don't show feedback yet
      if (currentRoundRef.current === 'lifestealer' && canStealPointsRef.current) {
        console.log('💰 Player can steal - staying on steal screen, waiting for team selection');
        return; // Don't change screen - let them choose a team first
      }
      
      // For ALL other rounds: Show feedback now that timer expired
      if (!hasAnsweredRef.current) {
        // User didn't answer - show "No Answer" feedback
        console.log('⚠️ User did not answer - showing skip feedback');
        setSelectedAnswer('skip');
        setIsCorrect(false);
        setPoints(0);
      } else {
        console.log('✅ User answered - showing their result');
      }
      
      // Show feedback and wait for server to send next question (question:new)
      // Server will auto-advance after feedbackDuration (5s for normal, 2s for streak)
      setScreen('feedback');
      
      // Fallback: If server doesn't auto-advance (manual rounds), go back to waiting after 5s
      setTimeout(() => {
        setScreen((current) => current === 'feedback' ? 'waiting' : current);
      }, 6000); // 6 seconds to give server time to send next question
    });

    socket.on('round:complete', () => {
      setScreen('roundComplete');
    });

    socket.on('category:choose', (data) => {
      console.log(currentRound)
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
      console.log(currentRound)
    });

    // Memory Round: TV finished showing sequence - players can now answer
    socket.on('memory:questionReady', () => {
      console.log('🧠 Memory sequence complete - can answer now!');
      setMemorySequenceComplete(true);
    });

    // Red Button Round Events
    socket.on('player:buzzed', (data) => {
      console.log('📢 Play: Received player:buzzed event:', data, 'My teamId:', myTeamId);
      setBuzzedTeam(data);
      if (data.teamId === myTeamId) {
        console.log('✅ Play: I buzzed in! Setting hasBuzzed to true');
        setHasBuzzed(true);
        setScreen('textAnswer');
      } else {
        console.log('ℹ️ Play: Someone else buzzed in:', data.teamName);
      }
    });

    socket.on('buzz:rejected', (data) => {
      console.log('🚫 Play: Buzz rejected:', data);
      // Reset buzz state if rejected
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
    console.log(categoryIndex)
    if (!socket || !canChooseCategory) return;
    const categoryName = categoryChoice.categories[categoryIndex];
    console.log(categoryName)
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
    console.log('💰 Stealing points from:', victimTeamId);
    setHasSelectedSteal(true); // Mark that selection was made
    socket.emit('player:stealPoints', victimTeamId);
    // Don't immediately set canStealPoints to false - wait for steal:complete
    // This keeps the UI showing while the server processes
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
    <div className="relative min-h-screen bg-[#2a1515] text-white flex flex-col overflow-hidden">
      <div className="absolute inset-0 pointer-events-none z-0">
        {/* Randomly positioned snowflakes with varied sizes */}
        <Snowflake className="absolute top-[8%] left-[12%] w-5 h-5 text-white/30 animate-pulse" style={{ animationDelay: '0s' }} />
        <Snowflake className="absolute top-[15%] right-[18%] w-7 h-7 text-white/25 animate-pulse" style={{ animationDelay: '0.3s' }} />
        <Snowflake className="absolute top-[25%] left-[35%] w-4 h-4 text-white/20 animate-pulse" style={{ animationDelay: '0.6s' }} />
        <Snowflake className="absolute top-[32%] right-[42%] w-6 h-6 text-white/30 animate-pulse" style={{ animationDelay: '0.9s' }} />
        <Snowflake className="absolute top-[45%] left-[8%] w-5 h-5 text-white/25 animate-pulse" style={{ animationDelay: '1.2s' }} />
        <Snowflake className="absolute top-[52%] right-[15%] w-8 h-8 text-white/30 animate-pulse" style={{ animationDelay: '1.5s' }} />
        <Snowflake className="absolute top-[60%] left-[55%] w-4 h-4 text-white/20 animate-pulse" style={{ animationDelay: '1.8s' }} />
        <Snowflake className="absolute top-[68%] right-[28%] w-6 h-6 text-white/25 animate-pulse" style={{ animationDelay: '2.1s' }} />
        <Snowflake className="absolute top-[75%] left-[22%] w-7 h-7 text-white/30 animate-pulse" style={{ animationDelay: '2.4s' }} />
        <Snowflake className="absolute top-[82%] right-[8%] w-5 h-5 text-white/20 animate-pulse" style={{ animationDelay: '2.7s' }} />
        <Snowflake className="absolute top-[88%] left-[48%] w-6 h-6 text-white/25 animate-pulse" style={{ animationDelay: '3s' }} />
        <Snowflake className="absolute top-[12%] left-[65%] w-4 h-4 text-white/20 animate-pulse" style={{ animationDelay: '0.4s' }} />
        <Snowflake className="absolute top-[38%] right-[5%] w-5 h-5 text-white/30 animate-pulse" style={{ animationDelay: '1.1s' }} />
        <Snowflake className="absolute top-[55%] left-[75%] w-7 h-7 text-white/25 animate-pulse" style={{ animationDelay: '1.7s' }} />
        <Snowflake className="absolute top-[72%] right-[55%] w-4 h-4 text-white/20 animate-pulse" style={{ animationDelay: '2.3s' }} />
        <Snowflake className="absolute top-[18%] left-[85%] w-6 h-6 text-white/30 animate-pulse" style={{ animationDelay: '0.7s' }} />
        <Snowflake className="absolute top-[28%] right-[72%] w-5 h-5 text-white/25 animate-pulse" style={{ animationDelay: '1.3s' }} />
        <Snowflake className="absolute top-[65%] left-[15%] w-8 h-8 text-white/30 animate-pulse" style={{ animationDelay: '1.9s' }} />
        <Snowflake className="absolute top-[80%] right-[38%] w-4 h-4 text-white/20 animate-pulse" style={{ animationDelay: '2.5s' }} />
        <Snowflake className="absolute top-[5%] left-[45%] w-6 h-6 text-white/25 animate-pulse" style={{ animationDelay: '0.2s' }} />

        <div className="absolute bottom-0 left-0 right-0 h-2 bg-gradient-to-r from-red-500 via-yellow-500 via-green-500 via-red-500 to-green-500 opacity-60"></div>
      </div>
      <GameHeader 
        playerName={playerName} 
        score={score} 
        status={screen === 'question' ? 'live' : 'waiting'}
      />

      {/* Final Countdown (Decreasing) Round - Life Points Display */}
      {currentRound === 'decreasing' && !isEliminated && (
        <div className="bg-gradient-to-r from-red-900 via-orange-900 to-red-900 p-4 border-b-4 border-red-600 z-20">
          <div className="max-w-4xl mx-auto">
            {/* Header with skull icon */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-2xl">💀</span>
                <span className="text-lg font-black text-red-200 tracking-wider">FINAL COUNTDOWN</span>
              </div>
              <div className="bg-black/40 px-4 py-1 rounded-full">
                <span className="text-xl font-black text-yellow-400">
                  {Math.floor(decreasingPoints || 0)} HP
                </span>
              </div>
            </div>
            
            {/* Life points bar with animation */}
            <div className="relative w-full bg-red-950/80 rounded-full h-8 overflow-hidden border-2 border-red-700">
              {/* Background pulse for urgency */}
              {!hasAnswered && decreasingPoints < lifePoints * 0.3 && (
                <div className="absolute inset-0 bg-red-600/30 animate-pulse"></div>
              )}
              
              {/* Life bar */}
              <div 
                className={`h-full transition-all duration-100 flex items-center relative ${
                  hasAnswered 
                    ? 'bg-gradient-to-r from-green-500 to-emerald-400' 
                    : decreasingPoints > lifePoints * 0.5 
                      ? 'bg-gradient-to-r from-yellow-500 to-orange-500'
                      : decreasingPoints > lifePoints * 0.25
                        ? 'bg-gradient-to-r from-orange-500 to-red-500'
                        : 'bg-gradient-to-r from-red-600 to-red-800'
                }`}
                style={{ width: `${Math.max(2, Math.min(100, ((decreasingPoints || 0) / (lifePoints || 1)) * 100))}%` }}
              >
                {/* Shine effect */}
                <div className="absolute inset-0 bg-gradient-to-b from-white/30 to-transparent"></div>
              </div>
              
              {/* Status text overlay */}
              <div className="absolute inset-0 flex items-center justify-center">
                <span className={`text-sm font-black tracking-wider ${
                  hasAnswered ? 'text-green-100' : 'text-white'
                } drop-shadow-lg`}>
                  {hasAnswered ? '🔒 LOCKED IN!' : '⏳ POINTS DECREASING...'}
                </span>
              </div>
            </div>
            
            {/* Status footer */}
            <div className="flex justify-between items-center mt-2 text-sm">
              <span className="text-red-300">
                {alivePlayers} jogadores restantes
              </span>
              {hasAnswered ? (
                <span className="text-green-400 font-bold animate-pulse">
                  ✓ Resposta bloqueada - à espera de resultados
                </span>
              ) : (
                <span className="text-yellow-400 font-bold">
                  Responde rapidamente para parar o dreno!
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {screen === 'categoryChoice' && canChooseCategory && categoryChoice && (
        <div className="flex-1 flex items-center justify-center p-4 z-20">
          <div className="w-full max-w-md">
            <div className="text-center mb-6">
              <h3 className="text-2xl font-bold mb-2">📁 Escolhe uma categoria</h3>
              <p className="text-gray-400">Estás na última posição - escolhe com sabedoria!</p>
            </div>

            <div className="grid grid-cols-1 gap-4">
                <StandardOptions
                  hasAnswered={hasAnswered}
                  selectedAnswer={selectedAnswer}
                  onAnswer={handleCategorySelect}
                />
            </div>
          </div>
        </div>
      )}

      {/* Waiting Screen */}
      {screen === 'waiting' && (
        <div className="flex-1 flex items-center justify-center p-8 z-20">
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
              memorySequence={memorySequence}
              memoryMedia={memoryMedia}
              memorySequenceComplete={memorySequenceComplete}
              memoryOptions={memoryOptions}
              memoryQuestion={memoryQuestion}
              sequenceDisplayTime={sequenceDisplayTime}
              streakCount={streakCount}
              totalCorrect={totalCorrect}
              questionsRemaining={questionsRemaining}
              isEliminated={isEliminated}
              lifePoints={lifePoints}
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

      {/* Feedback Screen */}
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

      {/* Round Complete */}
      {screen === 'roundComplete' && (
        <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-b from-purple-900 to-gray-900 z-20">
          <div className="text-center">
            <div className="text-6xl mb-4">🏆</div>
            <h3 className="text-3xl font-bold mb-4">Ronda Terminada!</h3>
            <p className="text-2xl font-bold text-yellow-400">A tua Pontuação: {score}</p>
            <p className="text-gray-400 mt-4">Prepara-te para a próxima ronda!</p>
          </div>
        </div>
      )}
      {screen === 'streakComplete' && (
        <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-b from-purple-900 via-pink-900 to-gray-900 z-20">
          <div className="text-center">
            <div className="text-9xl mb-6 animate-bounce">🔥</div>
            <h3 className="text-4xl font-bold mb-4">Ronda Streak Terminada!</h3>
            <div className="space-y-3">
              <p className="text-3xl font-bold text-yellow-400">Pontuação Total: {score}</p>
              <p className="text-xl text-purple-300">Streak Final: {streakCount}</p>
              <p className="text-lg text-gray-300">Respostas Corretas: {totalCorrect}</p>
            </div>
            <p className="text-gray-400 mt-6">À espera de outros jogadores...</p>
          </div>
        </div>
      )}

      {/* Eliminated Screen */}
      {screen === 'eliminated' && (
        <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-b from-gray-900 via-red-900 to-black z-20">
          <div className="text-center">
            <div className="text-9xl mb-6 animate-pulse">💀</div>
            <h3 className="text-4xl font-bold mb-4 text-red-400">ELIMINADO!</h3>
            <div className="space-y-3">
              <p className="text-2xl text-gray-300">Perdeste todos os pontos de vida</p>
              <p className="text-xl text-gray-400">Pontuação Final: {score}</p>
            </div>
            <p className="text-gray-500 mt-6">À espera de outros jogadores...</p>
          </div>
        </div>
      )}

      {/* Final Countdown Complete */}
      {screen === 'decreasingComplete' && (
        <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-b from-gray-900 via-red-900/50 to-gray-900 z-20">
          <div className="text-center">
            {!isEliminated ? (
              <>
                <div className="text-9xl mb-6 animate-bounce">👑</div>
                <h3 className="text-5xl font-black mb-4 bg-gradient-to-r from-yellow-400 to-orange-400 bg-clip-text text-transparent">
                  VITÓRIA!
                </h3>
                <div className="space-y-4">
                  <p className="text-3xl font-bold text-green-400">
                    🏆 Sobreviveste ao Final Countdown! 🏆
                  </p>
                  <div className="p-4 bg-green-900/50 rounded-xl border-2 border-green-500">
                    <p className="text-xl text-green-300">Pontos de Vida Restantes</p>
                    <p className="text-4xl font-black text-green-400">{Math.floor(lifePoints)} HP</p>
                  </div>
                  <p className="text-2xl text-yellow-300">Pontuação Final: {score}</p>
                </div>
              </>
            ) : (
              <>
                <div className="text-9xl mb-6">💀</div>
                <h3 className="text-4xl font-bold mb-4 text-red-400">Ronda Terminada</h3>
                <div className="space-y-3">
                  <p className="text-2xl text-gray-300">Foste eliminado, mas até estiveste bem (apenas não o suficiente)!</p>
                  <p className="text-xl text-gray-400">Pontuação Final: {score}</p>
                </div>
              </>
            )}
            <p className="text-gray-500 mt-8 animate-pulse">À espera da próxima ronda...</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default Play;
