const gameState = require('../gameState');
const RoundManager = require('../services/RoundManager');

module.exports = (socket, io) => {
  
  // Start a specific round
  socket.on('admin:startRound', (roundType) => {
    console.log(`\n🎯 Starting Round: ${roundType}`);
    
    const result = RoundManager.startRound(roundType);
    
    if (!result.success) {
      socket.emit('error', { message: result.reason });
      return;
    }

    // Notify all clients
    io.emit('round:started', {
      roundType: result.roundType,
      roundName: result.roundName,
      roundDescription: result.roundDescription
    });
  });

  // Advance to next question
  socket.on('admin:nextQuestion', () => {
    const result = RoundManager.getNextQuestion();

    if (!result.success && result.reason) {
      socket.emit('error', { message: result.reason });
      return;
    }

    if (result.complete) {
      io.emit('round:complete', result.summary);
      return;
    }

    if (result.needCategoryChoice) {
      io.emit('category:choose', result.choices);
      console.log(`📋 ${result.choices.choosingTeam.name} choosing category...`);
      return;
    }

    // Add server timestamp to question data
    const questionData = {
      ...result.question,
      serverTime: Date.now() // Server timestamp for client-side timer sync
    };
    
    // Send question to all clients
    io.emit('question:new', questionData);
    console.log(`❓ Question ${result.question.questionNumber}: ${result.question.question.question}`);
  });

  // Show leaderboard on display
  socket.on('admin:showLeaderboard', () => {
    io.emit('display:leaderboard');
    console.log('📊 Leaderboard shown on display');
  });

  // Reveal answer
  socket.on('admin:revealAnswer', () => {
    const correctAnswer = RoundManager.revealAnswer();
    
    if (correctAnswer !== null) {
      io.emit('answer:reveal', { correctAnswer });
      console.log('👁 Answer revealed');
    }
  });

  // Reset game
  socket.on('admin:resetGame', () => {
    console.log('🔄 Admin requested game reset');
    
    gameState.reset();
    RoundManager.reset();
    
    io.emit('game:reset');
    io.emit('teams:update', []);
    
    console.log('✅ Game reset complete');
  });

  // Remove team
  socket.on('admin:removeTeam', (teamId) => {
    const team = gameState.getTeam(teamId);
    const teamName = team ? team.name : teamId;
    
    const removed = gameState.removeTeam(teamId);
    
    if (removed) {
      io.emit('teams:update', gameState.getAllTeams());
      console.log(`👋 Team removed: ${teamName}`);
    } else {
      console.log(`⚠️ Team not found: ${teamId}`);
    }
  });
};

