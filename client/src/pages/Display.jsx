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
  
  // Team answers tracking: Map of answerIndex -> Array of { teamId, teamName, teamImage, points, isCorrect }
  const [teamAnswers, setTeamAnswers] = useState(new Map());
  
  const [questionPoints, setQuestionPoints] = useState(new Map());

  // Use ref to track currentRound in gamepad callback (avoid stale closure)
  const currentRoundRef = useRef(null);
  useEffect(() => {
    currentRoundRef.current = currentRound;
  }, [currentRound]);

  // Gamepad detection - Display page detects button presses and sends to server
  // Works in ALL rounds, not just Red Button
  useGamepad((buttonData) => {
    if (!socket) {
      console.log('⚠️ Display: Socket not available for gamepad');
      return;
    }
    
    if (!socket.connected) {
      console.log('⚠️ Display: Socket not connected');
      return;
    }
    
    const round = currentRoundRef.current;
    console.log('🎮 Display: Gamepad button pressed:', buttonData, 'Current round:', round, 'Socket connected:', socket.connected);
    const { buttonIndex } = buttonData;
    
    if (round) {
      console.log(`🎮 Display: Sending button press ${buttonIndex} to server via socket (round: ${round})`);
      try {
        socket.emit('gamepad:buttonPress', { buttonIndex });
        console.log(`✅ Display: Socket emit called for button ${buttonIndex}`);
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
        console.log('⏲️ Memory timer started:', data);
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

      console.log('📥 Display received question:new:', data);
      console.log("data.question", data.question);
      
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
      }
      
      setScreen('question');
    });

    socket.on('teams:update', (updatedTeams) => {
      const sorted = [...updatedTeams].sort((a, b) => b.score - a.score);
      setTeams(sorted);
    });

    socket.on('display:teamAnswered', (data) => {
      console.log('📊 Display: Team answered:', data);
      // Track points won this question
      if (data.points && data.points > 0) {
        setQuestionPoints(prev => {
          const newMap = new Map(prev);
          newMap.set(data.teamId, data.points);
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
      console.log(data)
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
      setLifestealerWinner(null);
      setStealResult(null);
      setTeamLifePoints({});
      setEliminatedTeams(new Set());
    });

    // LifeStealer Events
    socket.on('lifestealer:winner', (data) => {
      console.log('🏆 LifeStealer winner:', data);
      setLifestealerWinner(data);
    });

    socket.on('steal:complete', (data) => {
      console.log('💰 Steal complete:', data);
      setStealResult(data);
      // Clear after 4 seconds
      setTimeout(() => setStealResult(null), 4000);
    });

    // Final Countdown (Decreasing) Events
    socket.on('decreasing:lifePointsUpdate', (data) => {
      console.log('💀 Life points update:', data);
      setTeamLifePoints(data.lifePoints || {});
    });

    socket.on('decreasing:results', (data) => {
      console.log('💀 Decreasing results:', data);
      // Update life points from results
      const newLifePoints = {};
      const newEliminated = new Set(eliminatedTeams);
      data.results.forEach(result => {
        newLifePoints[result.teamId] = result.newLife;
        if (result.eliminated) {
          newEliminated.add(result.teamId);
        }
      });
      setTeamLifePoints(prev => ({ ...prev, ...newLifePoints }));
      setEliminatedTeams(newEliminated);
    });

    socket.on('decreasing:eliminated', (data) => {
      console.log('💀 Team eliminated:', data);
      setEliminatedTeams(prev => new Set([...prev, data.teamId]));
    });

    socket.on('decreasing:winner', (data) => {
      console.log('🏆 Decreasing round winner:', data);
      setScreen('decreasingComplete');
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

  console.log("answeredTeam", answeredTeam);
  return (
    <div className="h-screen-dynamic flex flex-col items-center justify-center gap-8 w-full font-display" style={{backgroundImage: `url(${backgroundImage})`, backgroundSize: 'cover', backgroundPosition: 'center'}} >
      {screen === 'waiting' && (
        <div className="min-h-screen flex flex-col items-center justify-center gap-16 w-full">
          <div className="flex flex-col gap-2 items-center justify-center w-fit">
            <div className="w-full relative h-40">
              <img src={text_logo} alt="Quiz Master" className="max-w-[1200px] w-full absolute top-1/3 right-1/2 transform translate-y-1/3 -rotate-26" />
              <div className="p-4 rounded-xl bg-white/20 backdrop-blur-lg w-fit absolute -right-1/2 -translate-x-1/2 top-1/3 -translate-y-1/3"><QRCodeSVG value={`http://192.168.1.152:5173/`} size={180} level="H" fgColor="#E40A29" bgColor="#FFFAFA" /></div>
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
        <div className="min-h-screen p-8 bg-gradient-to-b from-gray-900 via-red-900/30 to-gray-900">
          <div className="text-center mb-6">
            <h1 className="text-5xl font-black mb-2 bg-gradient-to-r from-red-400 via-orange-400 to-red-400 bg-clip-text text-transparent">
              💀 FINAL COUNTDOWN 💀
            </h1>
            <p className="text-xl text-red-300">O último a sobreviver ganha! Os pontos diminuem enquanto pensas!</p>
          </div>

          <div className="max-w-4xl mx-auto mb-6">
            <QuestionTimer 
              timeLimit={timeLimit}
              serverTime={serverTime}
            />
          </div>

          <div className="max-w-4xl mx-auto mb-8 min-w-[30rem]">
            <QuestionBox question={currentQuestion?.question?.question || currentQuestion?.question || currentQuestion || ''}/>
          </div>

          <div className="max-w-4xl mx-auto mb-8 min-w-[30rem]">
            <QuestionDisplay
              question={currentQuestion}
              showAnswer={showAnswer}
              variant="tv"
              roundType={currentRound}
              teamAnswers={teamAnswers}
              correctAnswer={currentQuestion?.correctAnswer}
            />
            
            {/* Teams playing - Show all teams with avatars BELOW the answers */}
            <div className="flex gap-4 justify-center flex-col absolute right-20 top-1/2 transform -translate-y-1/2">
              {teams.map((team) => {
                return <TeamContainer team={team} showAnswer={showAnswer} correctAnswer={currentQuestion?.correctAnswer} questionPoints={questionPoints.get(team.id) || 0}  questionItems={currentRound === 'ordering' ? currentQuestion?.answers : null}
                correctOrder={currentRound === 'ordering' ? correctOrder : null}
                isInRound={screen === 'question'}
                currentRound={currentRound}
                />

              })}
            </div>
          </div>

          <div className="flex justify-center items-end gap-4 mt-8">
            {teams.map((team) => {
              const lifePoints = teamLifePoints[team.id] || team.score;
              const maxLife = Math.max(100, ...Object.values(teamLifePoints), ...teams.map(t => t.score));
              const heightPercent = Math.max(5, (lifePoints / maxLife) * 100);
              const isEliminated = eliminatedTeams.has(team.id) || lifePoints <= 0;
              
              return (
                <div key={team.id} className="flex flex-col items-center" style={{ minWidth: '120px' }}>
                  {/* Tower */}
                  <div className="relative w-20 h-64 bg-gray-800/80 rounded-t-xl overflow-hidden border-2 border-gray-600">
                    {/* Life bar (fills from bottom) */}
                    <div
                      className={`absolute bottom-0 left-0 right-0 transition-all duration-300 ${
                        isEliminated 
                          ? 'bg-gray-600' 
                          : heightPercent > 60 
                            ? 'bg-gradient-to-t from-green-600 to-green-400' 
                            : heightPercent > 30 
                              ? 'bg-gradient-to-t from-yellow-600 to-yellow-400' 
                              : 'bg-gradient-to-t from-red-700 to-red-500 animate-pulse'
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    >
                      {/* Animated decreasing effect */}
                      {!isEliminated && (
                        <div className="absolute inset-0 bg-gradient-to-t from-transparent to-white/20"></div>
                      )}
                    </div>
                    
                    {/* Life points number overlay */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className={`text-2xl font-black ${isEliminated ? 'text-gray-400' : 'text-white'} drop-shadow-lg`}>
                        {isEliminated ? '💀' : Math.floor(lifePoints)}
                      </span>
                    </div>
                  </div>
                  
                  {/* Team name */}
                  <div className={`mt-2 px-3 py-2 rounded-xl text-center ${
                    isEliminated 
                      ? 'bg-gray-700/80 text-gray-400' 
                      : 'bg-red-900/80 text-white'
                  }`}>
                    <p className="font-bold text-sm truncate max-w-24">{team.name}</p>
                    {isEliminated && <p className="text-xs text-red-400">ELIMINADO</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {/* LifeStealer Round - Show question, winner, and steal status */}
      {screen === 'question' && currentRound === 'lifestealer' && currentQuestion && (
        <div className="min-h-screen flex flex-col items-center justify-center gap-8 p-12">
          {/* Round Header */}
          <div className="text-center mb-4">
            <h1 className="text-6xl font-black mb-2 bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">
              💀 Ladrão de Pontos
            </h1>
            <p className="text-2xl text-purple-300">A primeira resposta correta rouba pontos!</p>
          </div>

          {/* Steal Result Notification */}
          {stealResult && (
            <div className="absolute top-1/4 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-50 animate-bounce">
              <div className="bg-gradient-to-r from-red-600 via-purple-600 to-red-600 rounded-3xl p-8 text-center shadow-2xl border-4 border-yellow-400">
                <div className="text-7xl mb-4">💰</div>
                <p className="text-4xl font-black text-white mb-2">{stealResult.stealerTeam}</p>
                <p className="text-3xl text-yellow-300">stole <span className="font-black">{stealResult.stolenPoints} points</span></p>
                <p className="text-3xl text-red-300">from {stealResult.victimTeam}!</p>
              </div>
            </div>
          )}

          {/* Winner Announcement */}
          {lifestealerWinner && !stealResult && (
            <div className="bg-gradient-to-r from-green-600 to-emerald-600 rounded-3xl p-8 text-center shadow-2xl border-4 border-yellow-400 animate-pulse mb-4">
              <div className="text-6xl mb-3">🏆</div>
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
          
          <div className="min-w-[30rem] ">
            <QuestionBox question={currentQuestion?.question?.question || currentQuestion?.question || currentQuestion || ''}/>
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
              console.log('📢 Memory sequence complete - notifying players');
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
