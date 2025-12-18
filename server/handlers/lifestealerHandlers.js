const RoundManager = require('../services/RoundManager');
const gameState = require('../gameState');

module.exports = (socket, io) => {
  // Request list of teams (for stealing in Life Stealer round)
  socket.on('request:teams', () => {
    const teams = gameState.getAllTeams().map(t => ({
      id: t.id,
      name: t.name,
      score: t.score
    }));
    
    // Send to requesting socket only
    socket.emit('teams:list', teams);
    console.log(`📋 Teams list sent to ${socket.id}`);
  });

  // Handle life-stealer answer - emits first correct winner to all clients
  socket.on('player:lifestealerAnswer', (answerIndex) => {
    const currentRound = RoundManager.getCurrentRound();
    const team = gameState.getTeam(socket.id);
    
    // Ensure answerIndex is a number
    const answerIndexNum = parseInt(answerIndex, 10);
    
    console.log(`\n💀 Life-Stealer Answer from ${team?.name || socket.id}:`);
    console.log(`   Answer Index: ${answerIndex} (type: ${typeof answerIndex})`);
    console.log(`   Parsed Index: ${answerIndexNum}`);
    
    if (!currentRound || gameState.currentRound !== 'lifestealer') {
      console.log('   ❌ ERROR: Not in life-stealer round');
      socket.emit('error', { message: 'Not in life-stealer round' });
      return;
    }

    // Get current question for debugging
    const currentQuestion = currentRound.getCurrentQuestion();
    console.log(`   Current Question: "${currentQuestion?.question}"`);
    console.log(`   Correct Answer Index: ${currentQuestion?.correctAnswer}`);
    console.log(`   Answer Options: ${JSON.stringify(currentQuestion?.answers)}`);

    const result = currentRound.processAnswer(socket.id, answerIndexNum);
    
    console.log(`   Result: isCorrect=${result.isCorrect}, isFirstCorrect=${result.isFirstCorrect}, canSteal=${result.canSteal}`);
    
    if (!result.success) {
      console.log(`   ❌ ERROR: ${result.reason}`);
      socket.emit('error', { message: result.reason });
      return;
    }

    // Send result back to the player who answered
    socket.emit('answer:received', {
      isCorrect: result.isCorrect,
      isFirstCorrect: result.isFirstCorrect,
      points: result.points,
      canSteal: result.canSteal,
      correctAnswer: result.correctAnswer
    });

    // If this is the first correct answer, notify ALL clients (including Display)
    if (result.isFirstCorrect) {
      const winnerTeam = gameState.getTeam(socket.id);
      io.emit('lifestealer:winner', {
        teamId: socket.id,
        teamName: winnerTeam?.name || 'Unknown',
        message: `${winnerTeam?.name} answered first and can steal points!`
      });
      console.log(`   🏆 FIRST CORRECT! ${winnerTeam?.name} can steal points!`);
    }

    // Update all clients with new scores
    io.emit('teams:update', gameState.getAllTeams());
  });

  // Handle life-stealer point stealing
  socket.on('player:stealPoints', (victimTeamId) => {
    const currentRound = RoundManager.getCurrentRound();
    
    if (!currentRound || gameState.currentRound !== 'lifestealer') {
      socket.emit('error', { message: 'Not in life-stealer round' });
      return;
    }

    const result = currentRound.stealPoints(socket.id, victimTeamId);
    
    if (!result.success) {
      socket.emit('error', { message: result.reason });
      return;
    }

    // Notify the stealer
    socket.emit('steal:success', {
      victimTeam: result.victimTeam,
      stolenPoints: result.stolenPoints
    });

    // Notify all clients about the steal (Display shows this)
    io.emit('steal:complete', {
      stealerTeam: result.stealerTeam,
      victimTeam: result.victimTeam,
      stolenPoints: result.stolenPoints
    });

    // Update all clients with new scores
    io.emit('teams:update', gameState.getAllTeams());

    console.log(`💰 ${result.stealerTeam} stole ${result.stolenPoints} from ${result.victimTeam}`);
  });
};

