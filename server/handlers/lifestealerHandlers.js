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
  
    // Notify Display page that this team answered (for visual feedback)
    io.emit('display:teamAnswered', {
      teamId: socket.id,
      teamName: team.name,
      teamImage: team.image,
      answerIndex: answerIndexNum,
      points: result.points,
      isCorrect: result.isCorrect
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
  
    // Get updated teams for point display
    const stealerTeam = gameState.getTeam(socket.id);
    const victimTeam = gameState.getTeam(victimTeamId);
  
    // Get the correct answer to reveal
    const currentQuestion = currentRound.getCurrentQuestion();
    const correctAnswer = currentQuestion ? currentQuestion.correctAnswer : null;
  
    // Notify all clients about the steal (Display shows this)
    io.emit('steal:complete', {
      stealerTeam: result.stealerTeam,
      stealerTeamId: socket.id,
      victimTeam: result.victimTeam,
      victimTeamId: victimTeamId,
      stolenPoints: result.stolenPoints
    });
  
    // Reveal the answer after steal (so TeamContainer shows correct/wrong)
    // IMPORTANT: Do NOT include autoAdvance - admin must manually advance
    if (correctAnswer !== null) {
      io.emit('answer:reveal', { correctAnswer, autoAdvance: false });
    }
  
    // Emit point changes for display animation
    io.emit('display:teamAnswered', {
      teamId: socket.id,
      teamName: stealerTeam.name,
      teamImage: stealerTeam.image,
      answerIndex: null,
      points: result.stolenPoints,
      isCorrect: true,
      isSteal: true
    });
  
    io.emit('display:teamAnswered', {
      teamId: victimTeamId,
      teamName: victimTeam.name,
      teamImage: victimTeam.image,
      answerIndex: null,
      points: -result.stolenPoints,
      isCorrect: false,
      isSteal: true
    });
  
    // Update all clients with new scores (this includes currentAnswer)
    io.emit('teams:update', gameState.getAllTeams());
  
    console.log(`💰 ${result.stealerTeam} stole ${result.stolenPoints} from ${result.victimTeam}`);
  });
}