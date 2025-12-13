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
  });
};
