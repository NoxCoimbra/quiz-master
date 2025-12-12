const gameState = require('../gameState');
const RoundManager = require('../services/RoundManager');

module.exports = (socket, io) => {
  
  // Player/Team joins with team name
  socket.on('player:join', (teamName) => {
    gameState.addTeam(socket.id, teamName);
    
    console.log(`🎮 Team joined: ${teamName}`);
    
    // Send current game state to new player
    socket.emit('game:joined', {
      teamId: socket.id,
      teamName: teamName,
      currentRound: gameState.currentRound,
      gameStarted: gameState.gameStarted
    });

    // Broadcast updated team list to all clients
    io.emit('teams:update', gameState.getAllTeams());
  });

  // Player submits answer
  socket.on('player:answer', (answerIndex) => {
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
      isFastest: result.isFastest || false
    });

    console.log(`${team.name} answered: ${result.isCorrect ? '✅ Correct' : '❌ Wrong'} (+${result.points} pts)`);

    // Update all clients with latest team data
    io.emit('teams:update', gameState.getAllTeams());
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    const team = gameState.getTeam(socket.id);
    if (team) {
      console.log(`👋 Team disconnected: ${team.name}`);
      team.connected = false;
      io.emit('teams:update', gameState.getAllTeams());
    }
  });
};

