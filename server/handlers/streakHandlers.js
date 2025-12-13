const RoundManager = require('../services/RoundManager');
const gameState = require('../gameState');

module.exports = (socket, io) => {
  // Handle streak answer (including skip)
  socket.on('player:streakAnswer', (answer) => {
    const currentRound = RoundManager.getCurrentRound();
    
    if (!currentRound || gameState.currentRound !== 'streak') {
      socket.emit('error', { message: 'Not in streak round' });
      return;
    }

    // answer can be true, false, or 'skip'
    const result = RoundManager.processAnswer(socket.id, answer);
    
    if (!result.success) {
      socket.emit('error', { message: result.reason });
      return;
    }

    const team = gameState.getTeam(socket.id);

    // Send detailed feedback
    socket.emit('answer:received', {
      isCorrect: result.isCorrect,
      isSkip: result.isSkip,
      points: result.points,
      streak: result.streak,
      oldStreak: result.oldStreak,
      streakBroken: result.streakBroken,
      correctAnswer: result.correctAnswer,
      questionsRemaining: result.questionsRemaining,
      totalScore: result.totalScore,
      correctAnswers: result.correctAnswers
    });

    // Log the action
    if (result.isSkip) {
      console.log(`${team.name}: ⏭️ SKIPPED (Streak preserved: ${result.streak})`);
    } else {
      console.log(`${team.name}: ${result.isCorrect ? '✅' : '❌'} Streak: ${result.streak} (+${result.points} pts)`);
    }

    // Update all clients with latest scores
    io.emit('teams:update', gameState.getAllTeams());

    // Broadcast progress update to display
    const allProgress = currentRound.getAllProgress();
    io.emit('streak:progress', { teams: allProgress });

    // Check if all teams have answered - auto-advance if so
    if (currentRound.allTeamsAnswered()) {
      console.log('✅ All teams answered - auto-advancing in 3 seconds...');
      
      // Wait 3 seconds to show results, then advance
      setTimeout(() => {
        // Check if round is complete
        if (currentRound.isComplete()) {
          io.emit('round:complete', {
            leaderboard: gameState.getAllTeams().sort((a, b) => b.score - a.score)
          });
          console.log('🏁 Streak Round Complete!');
        } else {
          // Send next question to all clients
          const nextQuestionResult = RoundManager.getNextQuestion();
          
          if (nextQuestionResult.success && nextQuestionResult.question) {
            const questionData = {
              ...nextQuestionResult.question,
              serverTime: Date.now()
            };
            io.emit('question:new', questionData);
            console.log(`❓ Next Question: ${nextQuestionResult.question.questionNumber}/${nextQuestionResult.question.totalQuestions}`);
          }
        }
      }, 3000);
    }
  });
};
