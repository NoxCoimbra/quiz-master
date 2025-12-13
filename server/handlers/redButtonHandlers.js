const gameState = require('../gameState');
const RoundManager = require('../services/RoundManager');

module.exports = (socket, io) => {
  
  // Player buzzes in (Red Button Round specific)
  socket.on('player:buzzIn', () => {
    if (gameState.currentRound !== 'redButton') {
      socket.emit('error', { message: 'Not in red button round' });
      return;
    }

    const result = RoundManager.buzzIn(socket.id);
    
    if (!result.success) {
      socket.emit('buzz:rejected', { reason: result.reason });
      console.log(`🚫 Buzz rejected from ${socket.id}: ${result.reason}`);
      return;
    }

    // Notify all clients who buzzed in
    io.emit('player:buzzed', {
      teamId: result.teamId,
      teamName: result.teamName
    });

    console.log(`🔴 ${result.teamName} buzzed in!`);
  });

  // Player submits answer after buzzing (Red Button Round) - Multiple choice
  socket.on('player:buzzAnswer', (answerIndex) => {
    if (gameState.currentRound !== 'redButton') {
      socket.emit('error', { message: 'Not in red button round' });
      return;
    }

    const result = RoundManager.processAnswer(socket.id, answerIndex);

    if (!result.success) {
      socket.emit('error', { message: result.reason });
      return;
    }

    const team = gameState.getTeam(socket.id);

    // Send feedback to the answering team
    socket.emit('answer:received', {
      isCorrect: result.isCorrect,
      points: result.points,
      responseTime: result.responseTime,
      correctAnswer: result.correctAnswer
    });

    // Broadcast result to all clients (including reveal)
    io.emit('answer:result', {
      teamId: socket.id,
      teamName: team.name,
      isCorrect: result.isCorrect,
      points: result.points,
      correctAnswer: result.correctAnswer
    });
    
    // Auto-reveal answer for Red Button round
    io.emit('answer:reveal', {
      correctAnswer: result.correctAnswer
    });

    console.log(`${team.name} submitted answer: ${result.isCorrect ? '✅ Correct' : '❌ Wrong'} (${result.points} pts)`);

    // Update all clients with latest team data
    io.emit('teams:update', gameState.getAllTeams());
  });
};

