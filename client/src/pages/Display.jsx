import { useState, useEffect, useRef } from 'react';
import { useSocket } from '../hooks/useSocket';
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

  useEffect(() => {
    if (!socket) return;

    socket.on('round:started', (data) => {
      setCurrentRound(data.roundType);
      setRoundName(data.roundName);
      setScreen('roundIntro');
      
      // Clear any existing timers
      if (roundIntroTimer.current) {
        clearTimeout(roundIntroTimer.current);
        roundIntroTimer.current = null;
      }
      if (categorySelectedTimer.current) {
        clearTimeout(categorySelectedTimer.current);
        categorySelectedTimer.current = null;
      }
      
      // Show round intro for 3 seconds, but question:new will override this
      roundIntroTimer.current = setTimeout(() => {
        // Only change to waiting if we're still on roundIntro screen
        // (question:new might have already changed it)
        setScreen((prev) => prev === 'roundIntro' ? 'waiting' : prev);
      }, 3000);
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
      console.log(`📢 ${data.teamName} answered ${data.answerLabel}`);
    });

    socket.on('answer:result', () => {
      // Could show a brief notification on screen
    });

    socket.on('game:reset', () => {
      console.log('🔄 Game reset received');
      setScreen('waiting');
      setCurrentQuestion(null);
      setCurrentRound(null);
      setQuestionNumber(0);
      setTeams([]);
      setShowAnswer(false);
      setCategoryChoice(null);
      setBuzzedTeam(null);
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
    };
  }, [socket, currentRound, eliminatedTeams]);

  useEffect(() => {
    console.log('📥 Display current question:', currentQuestion);
  }, [currentQuestion]);


  return (
    <div className="h-screen-dynamic flex flex-col items-center justify-center gap-8 w-full" style={{backgroundImage: `url(${backgroundImage})`, backgroundSize: 'cover', backgroundPosition: 'center'}} >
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
        </div>
      )}

      {/* Round Introduction */}
      {screen === 'roundIntro' && (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center animate-pulse">
            <h1 className="text-8xl font-black mb-8">🎯</h1>
            <h2 className="text-7xl font-black mb-4 bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent">
              {roundName}
            </h2>
            <p className="text-4xl text-purple-300">Round Starting...</p>
          </div>
        </div>
      )}

      {/* Category Choice Screen */}
      {screen === 'categoryChoice' && (
        <div className="min-h-screen flex flex-col items-center justify-center p-12">
          <div className="text-center mb-12">
            <h2 className="text-6xl font-black mb-6">📁 Choose Your Category</h2>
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
            <p className="text-4xl text-purple-300">Category Selected!</p>
          </div>
        </div>
      )}

      {screen === 'question' && currentRound === 'decreasing' && currentQuestion && (
        <div className="min-h-screen p-8 bg-gradient-to-b from-gray-900 via-red-900/30 to-gray-900">
          {/* Header */}
          <div className="text-center mb-6">
            <h1 className="text-5xl font-black mb-2 bg-gradient-to-r from-red-400 via-orange-400 to-red-400 bg-clip-text text-transparent">
              💀 FINAL COUNTDOWN 💀
            </h1>
            <p className="text-xl text-red-300">Last One Standing Wins! Points decrease while you think!</p>
          </div>

          {/* Question Timer */}
          <div className="max-w-4xl mx-auto mb-6">
            <QuestionTimer 
              timeLimit={timeLimit}
              serverTime={serverTime}
            />
          </div>

          {/* Question Box */}
          <div className="max-w-4xl mx-auto mb-8">
            <QuestionBox question={currentQuestion?.question?.question || currentQuestion?.question || currentQuestion || ''}/>
          </div>

          {/* Answer Options */}
          <div className="max-w-4xl mx-auto mb-8">
            <QuestionDisplay
              question={currentQuestion}
              showAnswer={showAnswer}
              variant="tv"
              roundType={currentRound}
            />
          </div>

          {/* Life Point Towers - Visual representation for each team */}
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
                    {isEliminated && <p className="text-xs text-red-400">ELIMINATED</p>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {screen === 'question' && currentRound === 'streak' && (
        <div className="min-h-screen p-12">
          <div className="text-center mb-12">
            <h1 className="text-7xl font-black mb-4 bg-gradient-to-r from-orange-400 to-red-500 bg-clip-text text-transparent">
              🔥 STREAK MASTER
            </h1>
            <p className="text-3xl text-purple-300">Answer True or False as fast as you can!</p>
          </div>

          {/* Team Progress Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-6 max-w-7xl mx-auto">
            {teams.map((team) => {
              // Safe access: streakProgress might be null initially
              const progress = streakProgress?.find(p => p.teamId === team.id);
              return (
                <div
                  key={team.id}
                  className="bg-white/10 backdrop-blur-lg rounded-3xl p-6 border-2 border-purple-400"
                >
                  <p className="text-2xl font-bold mb-3 truncate">{team.name}</p>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-purple-300">Score:</span>
                      <span className="text-3xl font-bold text-yellow-400">{team.score}</span>
                    </div>
                    {progress && (
                      <>
                        <div className="flex justify-between items-center">
                          <span className="text-purple-300">Streak:</span>
                          <span className="text-3xl font-bold text-orange-400">
                            🔥 {progress.streak}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-purple-300">Correct:</span>
                          <span className="text-lg text-gray-300">
                            {progress.correctAnswers || 0}/{totalQuestions}
                          </span>
                        </div>
                        {progress.hasAnswered && (
                          <div className="text-center mt-2 py-2 bg-blue-500/30 rounded-lg">
                            <span className="text-sm font-bold">✓ Answered</span>
                          </div>
                        )}
                      </>
                    )}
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
              💀 LIFE STEALER
            </h1>
            <p className="text-2xl text-purple-300">First correct answer steals points!</p>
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
              <p className="text-2xl text-yellow-300">answered first and correctly!</p>
              <p className="text-xl text-green-200 mt-2">Choosing who to steal from...</p>
            </div>
          )}

          {/* Timer - stops when winner is found or steal is complete */}
          <QuestionTimer 
            timeLimit={timeLimit}
            serverTime={serverTime}
            isStopped={!!lifestealerWinner || !!stealResult}
          />
          
          {/* Question and Answers */}
          <QuestionBox question={currentQuestion?.question?.question || currentQuestion?.question || currentQuestion || ''}/>
          <QuestionDisplay
            question={currentQuestion}
            showAnswer={showAnswer}
            variant="tv"
            roundType={currentRound}
          />
          
          {(lifestealerWinner || stealResult) && (
            <div className="mt-8 p-6 bg-yellow-500/20 backdrop-blur-lg rounded-3xl border-2 border-yellow-400 text-center">
              <p className="text-3xl font-bold text-yellow-300 animate-pulse">
                ⏳ Waiting for admin to advance to next question...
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
      {screen === 'question' && currentRound !== 'memory' && currentRound !== 'lifestealer' && currentRound !== 'decreasing' && currentRound !== 'streak' && currentQuestion && (
        <div className="min-h-screen flex flex-col items-center justify-center gap-16">
          {/* Red Button: Show buzz/answer status */}
          {currentRound === 'redButton' && (
            <>
              {/* Player has answered - show their answer color */}
              {answeredTeam && (
                <div className="mb-8 bg-gradient-to-r from-purple-600 to-blue-600 rounded-3xl p-8 text-center shadow-2xl">
                  <p className="text-5xl font-black mb-2">📝 {answeredTeam.teamName}</p>
                  <p className="text-3xl text-yellow-300 font-bold">answered {answeredTeam.answerLabel}!</p>
                  <p className="text-xl mt-4 text-purple-200 animate-pulse">Revealing answer in a moment...</p>
                </div>
              )}
              
              {/* Player buzzed but hasn't answered yet */}
              {buzzedTeam && !answeredTeam && (
                <div className="mb-8 bg-red-600 rounded-3xl p-6 text-center animate-pulse">
                  <p className="text-4xl font-black">🔴 {buzzedTeam.teamName} BUZZED IN!</p>
                  <p className="text-2xl mt-2">Answering now...</p>
                </div>
              )}

              {/* No one has buzzed yet */}
              {!buzzedTeam && !answeredTeam && (
                <div className="mb-8 bg-yellow-600 rounded-3xl p-6 text-center animate-pulse">
                  <p className="text-4xl font-black">⏰ WAITING FOR BUZZ...</p>
                </div>
              )}
            </>
          )}
          
          {/* Timer - stop when player has answered in Red Button round */}
          <QuestionTimer 
            timeLimit={timeLimit}
            serverTime={serverTime}
            isStopped={currentRound === 'redButton' && !!answeredTeam}
          />
          <QuestionBox question={currentQuestion?.question?.question || currentQuestion?.question || currentQuestion || ''}/>
          <QuestionDisplay
            question={currentQuestion}
            showAnswer={showAnswer}
            variant="tv"
            roundType={currentRound}
            correctOrder={correctOrder}
          />
          
          {/* Waiting for admin message - show after answer is revealed (except streak) */}
          {showAnswer && currentRound !== 'streak' && (
            <div className="mt-8 p-6 bg-yellow-500/20 backdrop-blur-lg rounded-3xl border-2 border-yellow-400 text-center">
              <p className="text-3xl font-bold text-yellow-300 animate-pulse">
                ⏳ Waiting for admin to advance to next question...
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
              💀 FINAL COUNTDOWN COMPLETE 💀
            </h2>
            <p className="text-3xl text-purple-300">Last One Standing!</p>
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
                      <p className="text-3xl text-yellow-200">SURVIVED!</p>
                      <div className="mt-4 text-2xl text-yellow-100">
                        {Math.floor(teamLifePoints[survivor.id] || 0)} HP remaining
                      </div>
                    </div>
                  );
                }
                return (
                  <div className="bg-gray-800 rounded-3xl p-10">
                    <p className="text-4xl font-bold text-gray-400">Everyone eliminated!</p>
                  </div>
                );
              })()}
            </div>
          )}
          
          <Leaderboard players={teams} variant="list" title="Final Standings" />
        </div>
      )}

      {/* Round Complete Screen */}
      {screen === 'roundComplete' && (
        <div className="min-h-screen flex flex-col items-center justify-center p-12">
          <div className="text-center mb-12">
            <h1 className="text-8xl font-black mb-8">🏆</h1>
            <h2 className="text-7xl font-black mb-4 bg-gradient-to-r from-yellow-400 to-orange-500 bg-clip-text text-transparent">
              Round Complete!
            </h2>
          </div>
          <Leaderboard players={teams} variant="list" title="Current Standings" />
        </div>
      )}

      {/* Debug: Show screen state if nothing else matches */}
      {!['waiting', 'roundIntro', 'categoryChoice', 'categorySelected', 'question', 'leaderboard', 'decreasingComplete', 'roundComplete'].includes(screen) && (
        <div className="min-h-screen flex items-center justify-center text-white">
          <p className="text-2xl">Unknown screen state: {screen}</p>
        </div>
      )}
    </div>
  );
}

export default Display;
