const RoundManager = require('../services/RoundManager');
const gameState = require('../gameState');

module.exports = (socket, io) => {
  // Handle player answer in Final Countdown (decreasing) round
  socket.on('player:answerDecreasing', (answerIndex) => {
    const currentRound = RoundManager.getCurrentRound();
    
    if (!currentRound || gameState.currentRound !== 'decreasing') {
      socket.emit('error', { message: 'Not in Final Countdown round' });
      return;
    }

    const result = currentRound.recordAnswer(socket.id, answerIndex);
    
    if (!result.success) {
      socket.emit('error', { message: result.reason });
      return;
    }

    const team = gameState.getTeam(socket.id);
    
    // Notify the player their answer was received and locked
    socket.emit('answer:received', {
      success: true,
      answeredCount: result.answeredCount,
      alivePlayers: result.alivePlayers,
      locked: true,
      timeElapsed: currentRound.playerAnswers.get(socket.id)?.timeElapsed || 0
    });

    // Notify all clients about answer status (for Display)
    io.emit('decreasing:answerUpdate', {
      answeredCount: result.answeredCount,
      alivePlayers: result.alivePlayers,
      teamId: socket.id,
      teamName: team?.name || 'Unknown',
      locked: true
    });

    console.log(`📝 Final Countdown - ${team?.name} locked in! (${result.answeredCount}/${result.alivePlayers} answered)`);
  });

  // Get current life points for a player
  socket.on('decreasing:getLifePoints', () => {
    const currentRound = RoundManager.getCurrentRound();
    
    if (!currentRound || gameState.currentRound !== 'decreasing') {
      socket.emit('error', { message: 'Not in decreasing round' });
      return;
    }

    const lifePoints = currentRound.getLifePoints(socket.id);
    const isEliminated = currentRound.isEliminated(socket.id);
    
    socket.emit('decreasing:lifePoints', {
      lifePoints,
      isEliminated
    });
  });

  // Get all alive players (for spectating)
  socket.on('decreasing:getAlivePlayers', () => {
    const currentRound = RoundManager.getCurrentRound();
    
    if (!currentRound || gameState.currentRound !== 'decreasing') {
      socket.emit('error', { message: 'Not in decreasing round' });
      return;
    }

    const alivePlayers = currentRound.getAlivePlayers();
    
    socket.emit('decreasing:alivePlayers', {
      players: alivePlayers.map(p => ({
        id: p.id,
        name: p.name,
        lifePoints: currentRound.getLifePoints(p.id)
      }))
    });
  });
};

