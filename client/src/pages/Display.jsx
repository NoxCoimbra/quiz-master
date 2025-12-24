import { useState, useEffect, useRef } from 'react';
import { useSocket } from '../hooks/useSocket';
import { useGamepad } from '../hooks/useGamepad';
import Leaderboard from '../components/Leaderboard';
import backgroundImage from '../assets/background.webp';
import QuestionTimer from '../components/QuestionTimer';
import QuestionBox from '../components/DisplayPage/QuestionBox'
import QuestionDisplay from '../components/DisplayPage/QuestionDisplay';
import MemoryDisplay from '../components/DisplayPage/MemoryDisplay';
import logo from '../assets/logo_family.png';
import text_logo from '../assets/family_buzz.png';
import { QRCodeSVG } from 'qrcode.react';
import AnswerOption from '../components/AnswerOption';
import TeamContainer from '../components/DisplayPage/TeamContainer';
import { BUZZER_CONFIG } from '../utils/constants';


function Display() {
  const { socket } = useSocket();
  const [screen, setScreen] = useState('waiting');
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [currentRound, setCurrentRound] = useState(null);
  const [roundName, setRoundName] = useState('');
  const [_questionNumber, setQuestionNumber] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(10);
  const [teams, setTeams] = useState([]);
  const [showAnswer, setShowAnswer] = useState(false);
  const [categoryChoice, setCategoryChoice] = useState(null);
  const [timeLimit, setTimeLimit] = useState(null);
  const [serverTime, setServerTime] = useState(null);
  const [buzzedTeam, setBuzzedTeam] = useState(null);
  const [answeredTeam, setAnsweredTeam] = useState(null); // { teamName, answerLabel } - for Red Button
  const [streakProgress, setStreakProgress] = useState([]); // Array of team progress objects
  const [correctOrder, setCorrectOrder] = useState(null); // For ordering round
  const [_memoryPhase, setMemoryPhase] = useState('memorize'); // 'memorize' | 'question'
  const roundIntroTimer = useRef(null);
  const categorySelectedTimer = useRef(null);
  
  // LifeStealer state
  const [lifestealerWinner, setLifestealerWinner] = useState(null);
  const [stealResult, setStealResult] = useState(null);
  
  // Final Countdown (Decreasing) state
  const [teamLifePoints, setTeamLifePoints] = useState({});
  const [eliminatedTeams, setEliminatedTeams] = useState(new Set());
  const [decreasingLifePoints, setDecreasingLifePoints] = useState({}); // Add this line
  const [answeredTeams, setAnsweredTeams] = useState(new Set()); // Track which teams have answered
  
  // Team answers tracking: Map of answerIndex -> Array of { teamId, teamName, teamImage, points, isCorrect }
  const [teamAnswers, setTeamAnswers] = useState(new Map());
  
  const [questionPoints, setQuestionPoints] = useState(new Map());
  const [teamAnswerStatus, setTeamAnswerStatus] = useState(new Map()); // Map<teamId, { answered: boolean, isCorrect: boolean | null }>

  // Use ref to track currentRound in gamepad callback (avoid stale closure)
  const currentRoundRef = useRef(null);
  useEffect(() => {
    currentRoundRef.current = currentRound;
  }, [currentRound]);

  // Gamepad detection - Display page detects button presses and sends to server
  // Works in ALL rounds, not just Red Button
  useGamepad((buttonData) => {
    if (!socket) {
      return;
    }
    
    if (!socket.connected) {
      return;
    }
    
    const round = currentRoundRef.current;
    const { buttonIndex } = buttonData;
    
    if (round) {
      try {
        socket.emit('gamepad:buttonPress', { buttonIndex });
      } catch (error) {
        console.error('❌ Display: Error emitting gamepad:buttonPress:', error);
      }
    } else {
      console.log(`⚠️ Display: Not sending button ${buttonIndex} - no active round`);
    }
  });

  useEffect(() => {
    if (!socket) return;

    socket.on('round:started', (data) => {
      setCurrentRound(data.roundType);
      setRoundName(data.roundName);
      setScreen('roundIntro');
      
      if (roundIntroTimer.current) {
        clearTimeout(roundIntroTimer.current);
        roundIntroTimer.current = null;
      }
      if (categorySelectedTimer.current) {
        clearTimeout(categorySelectedTimer.current);
        categorySelectedTimer.current = null;
      }
      
    });

    socket.on('memory:timerStart', (data) => {
      if (currentRound === 'memory') {
        setServerTime(data.serverTime);
        setTimeLimit(data.timeLimit);
      }
    });

    socket.on('question:new', (data) => {
      // Clear round intro timer if it's still running
      if (roundIntroTimer.current) {
        clearTimeout(roundIntroTimer.current);
        roundIntroTimer.current = null;
      }
      
      // Clear category selected timer if it's still running
      if (categorySelectedTimer.current) {
        clearTimeout(categorySelectedTimer.current);
        categorySelectedTimer.current = null;
      }

      
      // Handle different data structures based on round type:
      // - Memory round: data itself contains sequence, options, question (text), etc. - flat structure
      // - Other rounds: data.question contains the nested question object
      if (data.roundType === 'memory') {
        // For memory round, store the entire data object (it has flat structure)
        setCurrentQuestion({
          hasMedia: data.hasMedia,
          media: data.media,
          sequence: data.sequence,
          question: data.question, // This is the question TEXT
          options: data.options,
          answers: data.answers || data.options,
          correctAnswer: data.correctAnswer,
          sequenceDisplayTime: data.sequenceDisplayTime,
          questionNumber: data.questionNumber,
        });
      } else {
        // For other rounds, data.question is the nested question object
        setCurrentQuestion(data.question);
      }
      
      setCurrentRound(data.roundType);
      setQuestionNumber(data.questionNumber);
      setTotalQuestions(data.totalQuestions);
      setShowAnswer(false);
      setCategoryChoice(null);
      setTimeLimit(data.timeLimit || null);
      setServerTime(data.serverTime || null);
      setBuzzedTeam(null);
      setAnsweredTeam(null); // Reset answered state for new question
      setCorrectOrder(data.correctOrder || null); // Store ordering round's correct order
      setMemoryPhase('memorize'); // Reset memory phase for new question
      setTeamAnswers(new Map()); 
      setQuestionPoints(new Map());
      setTeamAnswers(new Map());
      setLifestealerWinner(null); // Reset lifestealer winner for new question
      setStealResult(null); // Reset steal result
      
      // For decreasing round, get initial life points
      if (data.roundType === 'decreasing' && data.lifePoints) {
        setTeamLifePoints(data.lifePoints);
        setDecreasingLifePoints(data.lifePoints); // Initialize decreasing points
        setAnsweredTeams(new Set()); // Reset answered teams for new question
        setTeamAnswerStatus(new Map()); // Reset answer status
      }
      
      setScreen('question');
    });

    socket.on('teams:update', (updatedTeams) => {
      const sorted = [...updatedTeams].sort((a, b) => b.score - a.score);
      setTeams(sorted);
    });

    socket.on('display:teamAnswered', (data) => {

      // Track points won/lost this question (including negative for steals)
      if (data.points !== undefined && data.points !== 0) {
        setQuestionPoints(prev => {
          const newMap = new Map(prev);
          // For lifestealer steals, we want to show the actual point change
          if (data.isSteal) {
            // Steal: show the actual points (positive for stealer, negative for victim)
            newMap.set(data.teamId, data.points);
          } else {
            // Regular answer: only show positive points
            if (data.points > 0) {
              newMap.set(data.teamId, data.points);
            } else {
              // For negative points (wrong answers), we might want to show them too
              newMap.set(data.teamId, data.points);
            }
          }
          return newMap;
        });
      }
    });

    socket.on('streak:progress', (data) => {
      // Data comes as { teams: [...] } from server
      setStreakProgress(data.teams || []);
    });

    socket.on('answer:reveal', () => {
      setShowAnswer(true);
      // For non-streak rounds, show waiting message after answer is revealed
      if (currentRound !== 'streak') {
        // The answer is revealed, now waiting for admin to advance
      }
    });

    socket.on('display:leaderboard', () => {
      setScreen('leaderboard');
    });

    socket.on('round:complete', (data) => {
      setTeams(data.leaderboard);
      setScreen('roundComplete');
    });

    socket.on('category:choose', (data) => {
      // Clear round intro timer if it's still running
      if (roundIntroTimer.current) {
        clearTimeout(roundIntroTimer.current);
        roundIntroTimer.current = null;
      }
      setCategoryChoice(data);
      setScreen('categoryChoice');
    });

    socket.on('category:selected', (data) => {
      // Clear any existing category selected timer
      if (categorySelectedTimer.current) {
        clearTimeout(categorySelectedTimer.current);
      }
      
      setCategoryChoice(data);
      setScreen('categorySelected');
      
      // Show selection for 5 seconds, then wait for question
      // Note: question:new will clear this timer when it arrives
      categorySelectedTimer.current = setTimeout(() => {
        setScreen('waiting');
      }, 5000);
    });

    // Red Button Events
    socket.on('player:buzzed', (data) => {
      setBuzzedTeam(data);
      setAnsweredTeam(null); // Reset answered state when someone buzzes
    });

    socket.on('player:answered', (data) => {
      // Player has submitted their answer - show "{player} answered {color}"
      setAnsweredTeam({
        teamName: data.teamName,
        answerLabel: data.answerLabel,
        answerIndex: data.answerIndex
      });
    });

    socket.on('answer:result', () => {
      // Could show a brief notification on screen
    });

    socket.on('game:reset', () => {
      setScreen('waiting');
      setCurrentQuestion(null);
      setCurrentRound(null);
      setQuestionNumber(0);
      setTotalQuestions(0);
      setTeams([]);
      setShowAnswer(false);
      setCategoryChoice(null);
      setBuzzedTeam(null);
      setAnsweredTeam(null);
      setTeamAnswers(new Map());
      setCorrectOrder(null);
      setMemoryPhase('memorize');
      setLifestealerWinner(null);
      setStealResult(null);
      setTeamLifePoints({});
      setEliminatedTeams(new Set());
      setTimeLimit(null);
      setServerTime(null);
      setStealResult(null);
      setTeamLifePoints({});
      setEliminatedTeams(new Set());
    });

    // LifeStealer Events
    socket.on('lifestealer:winner', (data) => {
      setLifestealerWinner(data);
    });

    socket.on('steal:complete', (data) => {
      setStealResult(data);
      // Clear after 4 seconds
      setTimeout(() => setStealResult(null), 4000);
    });

    // Final Countdown (Decreasing) Events
    socket.on('decreasing:lifePointsUpdate', (data) => {
      setTeamLifePoints(data.lifePoints || {});
    });

    socket.on('decreasing:results', (data) => {
      // Update life points from results
      const newLifePoints = {};
      const newEliminated = new Set(eliminatedTeams);
      const newAnswerStatus = new Map(teamAnswerStatus);
      
      data.results.forEach(result => {
        // Use the actual newLife from server - this is the true life points after processing
        newLifePoints[result.teamId] = result.newLife;
        if (result.eliminated) {
          newEliminated.add(result.teamId);
        }
        // Update answer status with correctness
        newAnswerStatus.set(result.teamId, { 
          answered: result.answered, 
          isCorrect: result.correct 
        });
      });
      
      setTeamLifePoints(prev => ({ ...prev, ...newLifePoints }));
      setDecreasingLifePoints(prev => {
        // Update with final life points from results - these are the actual life points
        const updated = { ...prev };
        Object.keys(newLifePoints).forEach(teamId => {
          // Set to the actual new life points from server
          updated[teamId] = newLifePoints[teamId];
        });
        return updated;
      });
      setEliminatedTeams(newEliminated);
      setTeamAnswerStatus(newAnswerStatus);
    });

    socket.on('decreasing:eliminated', (data) => {
      setEliminatedTeams(prev => new Set([...prev, data.teamId]));
    });

    socket.on('decreasing:winner', (data) => {
      console.log('🏆 Decreasing round winner:', data);
      setScreen('decreasingComplete');
    });

    // Track when teams answer in decreasing round
    socket.on('decreasing:answerUpdate', (data) => {
      if (currentRound === 'decreasing') {
        setAnsweredTeams(prev => new Set([...prev, data.teamId]));
        // Mark team as answered but correctness not yet known
        setTeamAnswerStatus(prev => {
          const newMap = new Map(prev);
          newMap.set(data.teamId, { answered: true, isCorrect: null });
          return newMap;
        });
        // Freeze the current decreasingLifePoints value for this team
        // Don't update it - just stop decreasing (which already happens in the interval)
        // The value will be updated when decreasing:results comes in
      }
    });

    return () => {
      socket.off('round:started');
      socket.off('question:new');
      socket.off('teams:update');
      socket.off('answer:reveal');
      socket.off('display:leaderboard');
      socket.off('round:complete');
      socket.off('category:choose');
      socket.off('category:selected');
      socket.off('player:buzzed');
      socket.off('player:answered');
      socket.off('answer:result');
      socket.off('game:reset');
      socket.off('streak:progress');
      socket.off('lifestealer:winner');
      socket.off('steal:complete');
      socket.off('decreasing:lifePointsUpdate');
      socket.off('decreasing:results');
      socket.off('decreasing:eliminated');
      socket.off('decreasing:winner');
      socket.off('display:teamAnswered');
    };
  }, [socket, currentRound, eliminatedTeams]);

  // Real-time decreasing effect - sync with mobile phones
  useEffect(() => {
    if (currentRound !== 'decreasing' || screen !== 'question' || showAnswer) {
      return;
    }

    const decreaseRate = 10; // points per second (same as Play.jsx)
    const interval = setInterval(() => {
      setDecreasingLifePoints(prev => {
        const updated = { ...prev };
        let hasChanges = false;

        Object.keys(updated).forEach(teamId => {
          // Only decrease if team hasn't answered and isn't eliminated
          if (!answeredTeams.has(teamId) && !eliminatedTeams.has(teamId)) {
            const current = updated[teamId] || 0;
            const newValue = Math.max(0, current - (decreaseRate / 10));
            if (newValue !== current) {
              updated[teamId] = newValue;
              hasChanges = true;
            }
          }
        });

        return hasChanges ? updated : prev;
      });
    }, 100); // Update every 100ms for smooth animation

    return () => clearInterval(interval);
  }, [currentRound, screen, showAnswer, answeredTeams, eliminatedTeams]);

  // Update decreasing points when life points update from server
  // BUT only for unanswered teams - answered teams should stay frozen until results
  useEffect(() => {
    if (currentRound === 'decreasing') {
      setDecreasingLifePoints(prev => {
        // Only update for teams that haven't answered yet
        // Answered teams should keep their frozen value until decreasing:results
        const merged = { ...prev };
        Object.keys(teamLifePoints).forEach(teamId => {
          // Only update if team hasn't answered - answered teams stay frozen
          if (!answeredTeams.has(teamId) && !(teamId in merged)) {
            merged[teamId] = teamLifePoints[teamId];
          }
          // Don't update answered teams - they're frozen until results come in
        });
        return merged;
      });
    }
  }, [teamLifePoints, currentRound, answeredTeams]);

  return (
    <div className="h-screen-dynamic flex flex-col items-center justify-center gap-8 w-full font-display" style={{backgroundImage: `url(${backgroundImage})`, backgroundSize: 'cover', backgroundPosition: 'center'}} >
      {screen === 'waiting' && (
        <div className="min-h-screen flex flex-col items-center justify-center gap-16 w-full">
          <div className="flex flex-col gap-2 items-center justify-center w-fit">
            <div className="w-full relative h-40">
              <img src={text_logo} alt="Quiz Master" className="max-w-[1200px] w-full absolute top-1/3 right-1/2 transform translate-y-1/3 -rotate-26" />
              <div className="p-4 rounded-xl bg-white/20 backdrop-blur-lg w-fit absolute -right-1/2 -translate-x-1/2 top-1/3 -translate-y-1/3"><QRCodeSVG value={`http://192.168.1.135:5173/`} size={180} level="H" fgColor="#E40A29" bgColor="#FFFAFA" /></div>
            </div>
            <img src={logo} alt="Quiz Master" className="max-w-[1200px]" />
          </div>
          <p className="text-6xl text-white font-display">
            {currentRound ? 'Get Ready for Next Question!' : 'Get Ready to Play!'}
          </p>
          <div className="flex gap-4 justify-center flex-wrap mt-8 absolute bottom-20 left-1/2 transform -translate-x-1/2">
            {teams.map((team) => {
              return <TeamContainer team={team} showAnswer={showAnswer} startScreen={true} showPoints={team.score > 0 ? true : false} questionPoints={questionPoints.get(team.id) || 0}
              isInRound={screen === 'question'}/>
            })}
          </div>
        </div>
      )}

      {/* Round Introduction */}
      {screen === 'roundIntro' && (
        <div className="min-h-screen flex flex-col items-center justify-center">
          <div className="text-center ">
            <h1 className="text-8xl font-black mb-8">🎯</h1>
            <h2 className="text-7xl font-black mb-4 text-yellow-400 p-4 rounded-xl">
              {roundName}
            </h2>
            <p className="text-4xl text-white">A ronda está a começar...</p>
          </div>
          <div className="flex gap-4 justify-center flex-wrap mt-8 absolute bottom-20 left-1/2 transform -translate-x-1/2">
            {teams.map((team) => {
                return <TeamContainer team={team} showAnswer={showAnswer} awaitScreen={true} showPoints={team.score > 0 ? true : false} questionPoints={questionPoints.get(team.id) || 0}
                isInRound={screen === 'question'}/>
              })}
          </div>
        </div>
      )}

      {/* Category Choice Screen */}
      {screen === 'categoryChoice' && (
        <div className="min-h-screen flex flex-col items-center justify-center p-12">
          <div className="text-center mb-12">
            <h2 className="text-6xl font-black mb-6"> Escolhe a categoria</h2>
            <div className="bg-white/20 backdrop-blur-lg rounded-3xl p-8 mb-8">
              <p className="text-5xl font-bold text-yellow-300">
                {categoryChoice?.choosingTeam?.name || 'Team'}
              </p>
            </div>
          </div>

          {categoryChoice?.categories && (
            <div className="grid grid-cols-2 gap-8 max-w-5xl w-full">
              {categoryChoice.categories.map((category, index) => (
                <AnswerOption
                  key={index}
                  answer={category}
                  index={index}
                  isCorrect={false}
                  showCorrect={false}
                  variant="tv"
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Category Selected Screen */}
      {screen === 'categorySelected' && (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center animate-pulse">
            <h1 className="text-8xl font-black mb-8">✅</h1>
            <h2 className="text-7xl font-black mb-4 text-yellow-300">
              {categoryChoice?.category || 'Loading...'}
            </h2>
            <p className="text-4xl text-purple-300">Categoria Selecionada!</p>
          </div>
        </div>
      )}

      {screen === 'question' && currentRound === 'decreasing' && currentQuestion && (
        <div className="min-h-screen flex flex-col items-center justify-center gap-8 p-12 bg-gradient-to-b from-gray-900 via-red-900/30 to-gray-900 relative w-full">
          {/* Timer */}
          <div className="mb-4">
            <QuestionTimer 
              timeLimit={timeLimit}
              serverTime={serverTime}
              isStopped={!!lifestealerWinner || !!stealResult}
            />
          </div>

          {/* Question and Options - Centered */}
          <div className="min-w-[50rem] flex flex-col gap-16 z-10">
            <QuestionBox question={currentQuestion?.question?.question || currentQuestion?.question || currentQuestion || ''}/>
            
            <div className="w-full">
              <QuestionDisplay
                question={currentQuestion}
                showAnswer={showAnswer}
                variant="tv"
                roundType={currentRound}
                teamAnswers={teamAnswers}
                correctAnswer={currentQuestion?.correctAnswer}
              />
            </div>
          </div>

          {/* Decreasing Towers - 2 on left, 2 on right */}
          <div className="absolute inset-0 flex items-end justify-between px-12 pb-12 pointer-events-none">
            {/* Left side towers */}
            <div className="flex gap-8 items-end">
              {teams.slice(0, 2).map((team) => {
                // Use actual current life points - this reflects the true game state
                const lifePoints = decreasingLifePoints[team.id] || 0;
                // Calculate maxLife based on actual current life points, not team scores
                const allCurrentLifePoints = Object.values(decreasingLifePoints);
                const maxLife = Math.max(100, ...allCurrentLifePoints, lifePoints);
                const heightPercent = Math.max(5, (lifePoints / maxLife) * 100);
                const isEliminated = eliminatedTeams.has(team.id) || lifePoints <= 0;
                const answerStatus = teamAnswerStatus.get(team.id) || { answered: false, isCorrect: null };
                const hasAnswered = answerStatus.answered;
                const isCorrect = answerStatus.isCorrect;
                
                // Determine tower color based on state
                let towerColorClass = '';
                let towerBorderClass = 'border-4 border-gray-600';
                
                if (isEliminated) {
                  towerColorClass = 'bg-gray-600';
                  towerBorderClass = 'border-4 border-gray-500';
                } else if (showAnswer && hasAnswered) {
                  // Answer revealed - show green for correct, red for wrong
                  if (isCorrect === true) {
                    towerColorClass = 'bg-gradient-to-t from-green-600 to-green-400';
                    towerBorderClass = 'border-4 border-green-400';
                  } else if (isCorrect === false) {
                    towerColorClass = 'bg-gradient-to-t from-red-700 to-red-500';
                    towerBorderClass = 'border-4 border-red-500';
                  } else {
                    // Answered but result not yet known (shouldn't happen, but fallback)
                    towerColorClass = heightPercent > 60 
                      ? 'bg-gradient-to-t from-green-600 to-green-400' 
                      : heightPercent > 30 
                        ? 'bg-gradient-to-t from-yellow-600 to-yellow-400' 
                        : 'bg-gradient-to-t from-red-700 to-red-500';
                  }
                } else if (hasAnswered) {
                  // Answered but not revealed - blocked state (keep current color but stop decreasing)
                  towerColorClass = heightPercent > 60 
                    ? 'bg-gradient-to-t from-green-600 to-green-400' 
                    : heightPercent > 30 
                      ? 'bg-gradient-to-t from-yellow-600 to-yellow-400' 
                      : 'bg-gradient-to-t from-red-700 to-red-500';
                  towerBorderClass = 'border-4 border-blue-400'; // Blue border to indicate blocked
                } else {
                  // Not answered - normal decreasing state
                  towerColorClass = heightPercent > 60 
                    ? 'bg-gradient-to-t from-green-600 to-green-400' 
                    : heightPercent > 30 
                      ? 'bg-gradient-to-t from-yellow-600 to-yellow-400' 
                      : 'bg-gradient-to-t from-red-700 to-red-500 animate-pulse';
                }
                
                return (
                  <div key={team.id} className="flex flex-col items-center" style={{ minWidth: '140px' }}>
                    {/* Player image on top */}
                    <div className="mb-4">
                      {team.image ? (
                        <img 
                          src={team.image} 
                          alt={team.name}
                          className="w-24 h-24 rounded-full object-cover border-4 border-white shadow-xl"
                        />
                      ) : (
                        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 border-4 border-white shadow-xl flex items-center justify-center text-white text-3xl font-bold">
                          {team.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    
                    {/* Tower - Much taller */}
                    <div className={`relative w-24 h-[75vh] bg-gray-800/80 rounded-t-xl overflow-hidden ${towerBorderClass} shadow-2xl`}>
                      {/* Life bar (fills from bottom) */}
                      <div
                        className={`absolute bottom-0 left-0 right-0 transition-all duration-300 ${towerColorClass}`}
                        style={{ height: `${heightPercent}%` }}
                      >
                        {/* Animated decreasing effect - only show if not answered */}
                        {!hasAnswered && !isEliminated && (
                          <div className="absolute inset-0 bg-gradient-to-t from-transparent to-white/20"></div>
                        )}
                        {/* Blocked indicator - show when answered but not revealed */}
                        {hasAnswered && !showAnswer && (
                          <div className="absolute inset-0 bg-blue-500/30 flex items-center justify-center">
                            <span className="text-2xl">🔒</span>
                          </div>
                        )}
                      </div>
                      
                      {/* Life points number overlay */}
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className={`text-4xl font-black ${isEliminated ? 'text-gray-400' : 'text-white'} drop-shadow-lg`}>
                          {isEliminated ? '💀' : Math.floor(lifePoints)}
                        </span>
                      </div>
                    </div>
                    
                    {/* Team name */}
                    <div className={`mt-4 px-4 py-2 rounded-xl text-center ${
                      isEliminated 
                        ? 'bg-gray-700/80 text-gray-400' 
                        : hasAnswered && !showAnswer
                          ? 'bg-blue-900/80 text-white'
                          : showAnswer && isCorrect === true
                            ? 'bg-green-900/80 text-white'
                            : showAnswer && isCorrect === false
                              ? 'bg-red-900/80 text-white'
                              : 'bg-red-900/80 text-white'
                    }`}>
                      <p className="font-bold text-base truncate max-w-32">{team.name}</p>
                      {isEliminated && <p className="text-xs text-red-400">ELIMINADO</p>}
                      {hasAnswered && !showAnswer && <p className="text-xs text-blue-300">BLOQUEADO</p>}
                      {showAnswer && isCorrect === true && <p className="text-xs text-green-300">✓ CORRETO</p>}
                      {showAnswer && isCorrect === false && <p className="text-xs text-red-300">✗ ERRADO</p>}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right side towers */}
            <div className="flex gap-8 items-end">
              {teams.slice(2, 4).map((team) => {
                // Use actual current life points - this reflects the true game state
                const lifePoints = decreasingLifePoints[team.id] || 0;
                // Calculate maxLife based on actual current life points, not team scores
                const allCurrentLifePoints = Object.values(decreasingLifePoints);
                const maxLife = Math.max(100, ...allCurrentLifePoints, lifePoints);
                const heightPercent = Math.max(5, (lifePoints / maxLife) * 100);
                const isEliminated = eliminatedTeams.has(team.id) || lifePoints <= 0;
                const answerStatus = teamAnswerStatus.get(team.id) || { answered: false, isCorrect: null };
                const hasAnswered = answerStatus.answered;
                const isCorrect = answerStatus.isCorrect;
                
                // Determine tower color based on state
                let towerColorClass = '';
                let towerBorderClass = 'border-4 border-gray-600';
                
                if (isEliminated) {
                  towerColorClass = 'bg-gray-600';
                  towerBorderClass = 'border-4 border-gray-500';
                } else if (showAnswer && hasAnswered) {
                  // Answer revealed - show green for correct, red for wrong
                  if (isCorrect === true) {
                    towerColorClass = 'bg-gradient-to-t from-green-600 to-green-400';
                    towerBorderClass = 'border-4 border-green-400';
                  } else if (isCorrect === false) {
                    towerColorClass = 'bg-gradient-to-t from-red-700 to-red-500';
                    towerBorderClass = 'border-4 border-red-500';
                  } else {
                    // Answered but result not yet known (shouldn't happen, but fallback)
                    towerColorClass = heightPercent > 60 
                      ? 'bg-gradient-to-t from-green-600 to-green-400' 
                      : heightPercent > 30 
                        ? 'bg-gradient-to-t from-yellow-600 to-yellow-400' 
                        : 'bg-gradient-to-t from-red-700 to-red-500';
                  }
                } else if (hasAnswered) {
                  // Answered but not revealed - blocked state (keep current color but stop decreasing)
                  towerColorClass = heightPercent > 60 
                    ? 'bg-gradient-to-t from-green-600 to-green-400' 
                    : heightPercent > 30 
                      ? 'bg-gradient-to-t from-yellow-600 to-yellow-400' 
                      : 'bg-gradient-to-t from-red-700 to-red-500';
                  towerBorderClass = 'border-4 border-blue-400'; // Blue border to indicate blocked
                } else {
                  // Not answered - normal decreasing state
                  towerColorClass = heightPercent > 60 
                    ? 'bg-gradient-to-t from-green-600 to-green-400' 
                    : heightPercent > 30 
                      ? 'bg-gradient-to-t from-yellow-600 to-yellow-400' 
                      : 'bg-gradient-to-t from-red-700 to-red-500 animate-pulse';
                }
                
                return (
                  <div key={team.id} className="flex flex-col items-center" style={{ minWidth: '140px' }}>
                    {/* Player image on top */}
                    <div className="mb-4">
                      {team.image ? (
                        <img 
                          src={team.image} 
                          alt={team.name}
                          className="w-24 h-24 rounded-full object-cover border-4 border-white shadow-xl"
                        />
                      ) : (
                        <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 border-4 border-white shadow-xl flex items-center justify-center text-white text-3xl font-bold">
                          {team.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    
                    {/* Tower - Much taller */}
                    <div className={`relative w-24 h-[75vh] bg-gray-800/80 rounded-t-xl overflow-hidden ${towerBorderClass} shadow-2xl`}>
                      {/* Life bar (fills from bottom) */}
                      <div
                        className={`absolute bottom-0 left-0 right-0 transition-all duration-300 ${towerColorClass}`}
                        style={{ height: `${heightPercent}%` }}
                      >
                        {/* Animated decreasing effect - only show if not answered */}
                        {!hasAnswered && !isEliminated && (
                          <div className="absolute inset-0 bg-gradient-to-t from-transparent to-white/20"></div>
                        )}
                        {/* Blocked indicator - show when answered but not revealed */}
                        {hasAnswered && !showAnswer && (
                          <div className="absolute inset-0 bg-blue-500/30 flex items-center justify-center">
                            <span className="text-2xl">🔒</span>
                          </div>
                        )}
                      </div>
                      
                      {/* Life points number overlay */}
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className={`text-4xl font-black ${isEliminated ? 'text-gray-400' : 'text-white'} drop-shadow-lg`}>
                          {isEliminated ? '💀' : Math.floor(lifePoints)}
                        </span>
                      </div>
                    </div>
                    
                    {/* Team name */}
                    <div className={`mt-4 px-4 py-2 rounded-xl text-center ${
                      isEliminated 
                        ? 'bg-gray-700/80 text-gray-400' 
                        : hasAnswered && !showAnswer
                          ? 'bg-blue-900/80 text-white'
                          : showAnswer && isCorrect === true
                            ? 'bg-green-900/80 text-white'
                            : showAnswer && isCorrect === false
                              ? 'bg-red-900/80 text-white'
                              : 'bg-red-900/80 text-white'
                    }`}>
                      <p className="font-bold text-base truncate max-w-32">{team.name}</p>
                      {isEliminated && <p className="text-xs text-red-400">ELIMINADO</p>}
                      {hasAnswered && !showAnswer && <p className="text-xs text-blue-300">BLOQUEADO</p>}
                      {showAnswer && isCorrect === true && <p className="text-xs text-green-300">✓ CORRETO</p>}
                      {showAnswer && isCorrect === false && <p className="text-xs text-red-300">✗ ERRADO</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {/* LifeStealer Round - Show question, winner, and steal status */}
      {screen === 'question' && currentRound === 'lifestealer' && currentQuestion && (
        <div className="min-h-screen flex flex-col items-center justify-center gap-8 p-12">
          {/* Round Header */}

          {/* Steal Result Notification */}
          {stealResult && (
            <div className="absolute top-1/4 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-50 animate-bounce">
              <div className="bg-gradient-to-r from-red-600 via-purple-600 to-red-600 rounded-3xl p-8 text-center shadow-2xl border-4 border-yellow-400">
                <div className="text-7xl mb-4">💰</div>
                <p className="text-4xl font-black text-white mb-2">{stealResult.stealerTeam}</p>
                <p className="text-3xl text-yellow-300">roubou <span className="font-black">{stealResult.stolenPoints} pontos</span></p>
                <p className="text-3xl text-red-300">da equipa {stealResult.victimTeam}!</p>
              </div>
            </div>
          )}

          {/* Winner Announcement */}
          {lifestealerWinner && !stealResult && (
            <div className="bg-gradient-to-r from-green-600 to-emerald-600 rounded-3xl p-8 text-center shadow-2xl border-4 border-yellow-400 animate-pulse mb-4">
              <p className="text-4xl font-black text-white mb-2">{lifestealerWinner.teamName}</p>
              <p className="text-2xl text-yellow-300">Acertou primeiro e pode roubar pontos!</p>
            </div>
          )}

          {/* Timer - stops when winner is found or steal is complete */}
          <QuestionTimer 
            timeLimit={timeLimit}
            serverTime={serverTime}
            isStopped={!!lifestealerWinner || !!stealResult}
          />
          
          <div className="min-w-[50rem] flex flex-col gap-16">
            <QuestionBox question={currentQuestion?.question || currentQuestion || ''}/>
          
            <QuestionDisplay
              question={currentQuestion}
              showAnswer={showAnswer}
              variant="tv"
              roundType={currentRound}
              teamAnswers={teamAnswers}
              correctAnswer={currentQuestion?.correctAnswer}
          />
          </div>

          {/* Teams playing - Show all teams with avatars BELOW the answers */}
          <div className="flex gap-4 justify-center flex-col absolute right-20 top-1/2 transform -translate-y-1/2">
            {teams.map((team) => {
              return <TeamContainer team={team} showAnswer={showAnswer} correctAnswer={currentQuestion?.correctAnswer} questionPoints={questionPoints.get(team.id) || 0}  questionItems={currentQuestion?.answers}
              currentRound={currentRound}
              correctOrder={currentRound === 'ordering' ? correctOrder : null}
              isInRound={screen === 'question'}/>
            })}
          </div>
          
          {(lifestealerWinner || stealResult) && (
            <div className="mt-8 p-6 bg-yellow-500/20 backdrop-blur-lg rounded-3xl border-2 border-yellow-400 text-center">
              <p className="text-3xl font-bold text-yellow-300 animate-pulse">
                ⏳ À espera do admin perfeito para avançar..
              </p>
            </div>
          )}
        </div>
      )}

      {/* Memory Round - Special Display with phases */}
      {screen === 'question' && currentRound === 'memory' && currentQuestion && (
        <MemoryDisplay
          question={currentQuestion}
          showAnswer={showAnswer}
          timeLimit={timeLimit}
          serverTime={serverTime}
          teams={teams}
          questionPoints={questionPoints}
          currentRound={currentRound}
          onPhaseChange={(newPhase) => {
            setMemoryPhase(newPhase);
            // When Display finishes showing sequence, notify server to tell all players
            if (newPhase === 'question' && socket) {
              socket.emit('memory:sequenceComplete');
            }
          }}
        />
      )}

      {/* Question Screen (non-memory, non-lifestealer, non-decreasing, non-streak rounds) */}
      {screen === 'question' && currentRound !== 'memory' && currentRound !== 'lifestealer' && currentRound !== 'decreasing'  && currentQuestion && (
        <div className="min-h-screen flex flex-col items-center justify-center gap-16">
          {/* Red Button: Show buzz/answer status */}
          {currentRound === 'redButton' && (
            <>
              {/* Player has answered - show their answer color */}
              {answeredTeam && (
                <div className="mb-8 bg-gradient-to-r from-purple-600 to-blue-600 rounded-3xl p-8 text-center shadow-2xl">
                  <p className="text-5xl font-black mb-2">{answeredTeam.teamName}</p>
                  <p className="text-3xl text-yellow-300 font-bold">Respondeu: {answeredTeam.answerLabel}!</p>
                  <p className="text-xl mt-4 text-purple-200 animate-pulse">Será que está correto?</p>
                </div>
              )}
              
              {/* Player buzzed but hasn't answered yet */}
              {buzzedTeam && !answeredTeam && (
                <div className="mb-8 bg-red-600 rounded-3xl p-6 text-center animate-pulse">
                  <p className="text-4xl font-black">🔴 {buzzedTeam.teamName} CLICOU NO BOTÃO!</p>
                  <p className="text-2xl mt-2">Responde agora...</p>
                </div>
              )}

              {/* No one has buzzed yet */}
              {!buzzedTeam && !answeredTeam && (
                <div className="mb-8 bg-yellow-600 rounded-3xl p-6 text-center animate-pulse">
                  <p className="text-4xl font-black">⏰ À espera de um BUZZ...</p>
                </div>
              )}
            </>
          )}
          {currentRound === 'streak' && (
              <div className="p-12">
                <div className="text-center mb-12">
                  <h1 className="text-7xl font-black mb-4 bg-gradient-to-r from-orange-400 to-red-500 bg-clip-text text-transparent">
                    🔥 STREAK MASTER
                  </h1>
                  <p className="text-3xl text-purple-300">Responde verdadeiro ou falso o mais rápido possível!</p>
                </div>
              </div>
            )}

          
          {/* Timer - stop when player has answered in Red Button round */}
          <QuestionTimer 
            timeLimit={timeLimit}
            serverTime={serverTime}
            isStopped={currentRound === 'redButton' && !!answeredTeam}
          />
          <div className="min-w-[50rem] flex flex-col gap-16">
            <QuestionBox question={currentQuestion?.question || currentQuestion || ''}/>
          
            <QuestionDisplay
              question={currentQuestion}
              showAnswer={showAnswer}
              variant="tv"
              roundType={currentRound}
              teamAnswers={teamAnswers}
              correctAnswer={currentQuestion?.correctAnswer}
          />
          </div>
          

          {currentRound === 'ordering' && showAnswer && correctOrder && (
            <div className="min-w-[30rem]">
              <p className="text-3xl font-bold text-green-300 mb-6 text-center">✅ Ordem Correta:</p>
              <div className="flex gap-4 justify-center flex-wrap">
                {correctOrder.map((itemIndex) => {
                  const colorClass = BUZZER_CONFIG[itemIndex % BUZZER_CONFIG.length].backgroundColor;
                  return (
                    <div key={itemIndex} className={`${colorClass} rounded-xl p-6 min-w-[150px] text-center shadow-xl`}>
                      <span className="text-2xl font-black block mb-2">{BUZZER_CONFIG[itemIndex % BUZZER_CONFIG.length].label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          
          {/* Teams playing - Show all teams with avatars BELOW the answers */} 
          <div className="flex gap-4 justify-center flex-col absolute right-20 top-1/2 transform -translate-y-1/2">
            {teams.map((team) => {
              return <TeamContainer team={team} showAnswer={showAnswer} correctAnswer={currentQuestion?.correctAnswer} questionPoints={questionPoints.get(team.id) || 0}   questionItems={currentQuestion?.answers}
              currentRound={currentRound}
              correctOrder={currentRound === 'ordering' ? correctOrder : null}
              isInRound={screen === 'question'}/>
            })}
          </div>
          
          {/* Waiting for admin message - show after answer is revealed (except streak) */}
          {showAnswer && currentRound !== 'streak' && (
            <div className="mt-8 p-6 bg-yellow-500/20 backdrop-blur-lg rounded-3xl border-2 border-yellow-400 text-center">
              <p className="text-3xl font-bold text-yellow-300 animate-pulse">
                ⏳ À espera do admin perfeito para avançar..
              </p>
            </div>
          )}
        </div>
      )}

      {/* Leaderboard Screen */}
      {screen === 'leaderboard' && (
        <div className="min-h-screen flex items-center justify-center p-12">
          <Leaderboard players={teams} variant="list" />
        </div>
      )}

      {/* Final Countdown Winner Screen */}
      {screen === 'decreasingComplete' && (
        <div className="min-h-screen flex flex-col items-center justify-center p-12 bg-gradient-to-b from-gray-900 via-red-900/30 to-gray-900">
          <div className="text-center mb-12">
            <h1 className="text-9xl font-black mb-4 animate-bounce">👑</h1>
            <h2 className="text-6xl font-black mb-4 bg-gradient-to-r from-yellow-400 via-orange-400 to-red-400 bg-clip-text text-transparent">
              💀 FINAL COUNTDOWN TERMINADO 💀
            </h2>
            <p className="text-3xl text-purple-300">O último a sobreviver ganhou!</p>
          </div>
          
          {/* Winner announcement - find the team with highest life points */}
          {teams.length > 0 && (
            <div className="text-center mb-8">
              {(() => {
                // Find the survivor (team not eliminated with life points > 0)
                const survivor = teams.find(t => !eliminatedTeams.has(t.id) && (teamLifePoints[t.id] || 0) > 0);
                if (survivor) {
                  return (
                    <div className="bg-gradient-to-r from-yellow-600 via-orange-500 to-yellow-600 rounded-3xl p-10 shadow-2xl border-4 border-yellow-400">
                      <div className="text-7xl mb-4">🏆</div>
                      <p className="text-5xl font-black text-white mb-2">{survivor.name}</p>
                      <p className="text-3xl text-yellow-200">SOBREVIVEU!</p>
                      <div className="mt-4 text-2xl text-yellow-100">
                        {Math.floor(teamLifePoints[survivor.id] || 0)} HP restantes
                      </div>
                    </div>
                  );
                }
                return (
                  <div className="bg-gray-800 rounded-3xl p-10">
                    <p className="text-4xl font-bold text-gray-400">Todos foram eliminados!</p>
                  </div>
                );
              })()}
            </div>
          )}
          
          <Leaderboard players={teams} variant="list" title="Lugares Finais" />
        </div>
      )}

      {/* Round Complete Screen */}
      {screen === 'roundComplete' && (
        <div className="min-h-screen flex flex-col items-center justify-center p-12">
          <div className="text-center mb-12">
            <h1 className="text-8xl font-black mb-8">🏆</h1>
            <h2 className="text-7xl font-black mb-4 bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent">
              Ronda Terminada!
            </h2>
          </div>
          <Leaderboard players={teams} variant="list" title="Lugares atuais" />
        </div>
      )}

      {/* Debug: Show screen state if nothing else matches */}
      {!['waiting', 'roundIntro', 'categoryChoice', 'categorySelected', 'question', 'leaderboard', 'decreasingComplete', 'roundComplete'].includes(screen) && (
        <div className="min-h-screen flex items-center justify-center text-white">
          <p className="text-2xl">Estado de ecrã desconhecido: {screen}</p>
        </div>
      )}
    </div>
  );
}

export default Display;
