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
       ('🔄 Game reset received');
      setScreen('waiting');
      setCurrentQuestion(null);
      setCurrentRound(null);
      setQuestionNumber(0);
      setTeams([]);
      setShowAnswer(false);
      setCategoryChoice(null);
      setBuzzedTeam(null);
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
    };
  }, [socket, currentRound]);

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
      {screen === 'categoryChoice' && categoryChoice && (
        <div className="min-h-screen flex flex-col items-center justify-center p-12">
          <div className="text-center mb-12">
            <h2 className="text-6xl font-black mb-6">📁 Choose Your Category</h2>
            <div className="bg-white/20 backdrop-blur-lg rounded-3xl p-8 mb-8">
              <p className="text-5xl font-bold text-yellow-300">
                {categoryChoice.choosingTeam.name}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 max-w-5xl w-full">
            {categoryChoice.categories.map((category) => (
              <div
                key={category}
                className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-3xl p-12 shadow-2xl transform hover:scale-105 transition-all"
              >
                <p className="text-5xl font-black text-center">{category}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category Selected Screen */}
      {screen === 'categorySelected' && categoryChoice && (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center animate-pulse">
            <h1 className="text-8xl font-black mb-8">✅</h1>
            <h2 className="text-7xl font-black mb-4 text-yellow-300">
              {categoryChoice.category}
            </h2>
            <p className="text-4xl text-purple-300">Category Selected!</p>
          </div>
        </div>
      )}

      {screen === 'question' && currentRound === 'decreasing' && (
        <div className="min-h-screen p-12 bg-gradient-to-b from-red-900 to-gray-900">
          <div className="text-center mb-12">
            <h1 className="text-7xl font-black mb-4 bg-gradient-to-r from-red-400 to-orange-500 bg-clip-text text-transparent">
              💀 FINAL COUNTDOWN
            </h1>
            <p className="text-3xl text-red-300">Survival Mode - Last One Standing Wins!</p>
          </div>

          {/* Alive Players Display */}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 max-w-7xl mx-auto">
            {teams.map((team) => {
              // You would need to track life points in Display state
              // For now, just show team status
              return (
                <div
                  key={team.id}
                  className="bg-gradient-to-br from-red-900/50 to-gray-900/50 backdrop-blur-lg rounded-3xl p-6 border-2 border-red-500"
                >
                  <p className="text-2xl font-bold mb-3 truncate">{team.name}</p>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-red-300">Score:</span>
                      <span className="text-3xl font-bold text-yellow-400">{team.score}</span>
                    </div>
                    <div className="text-center mt-2 py-2 bg-green-500/30 rounded-lg">
                      <span className="text-xl font-bold">❤️ ALIVE</span>
                    </div>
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

      {/* Question Screen (non-memory rounds) */}
      {screen === 'question' && currentRound !== 'memory' && currentQuestion && (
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
    </div>
  );
}

export default Display;
