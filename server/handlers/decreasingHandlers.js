const RoundManager = require('../services/RoundManager');
const gameState = require('../gameState');

module.exports = (socket, io) => {
  // Handle player answer in decreasing round
  socket.on('player:answerDecreasing', (answerIndex) => {
    const currentRound = RoundManager.getCurrentRound();
    
    if (!currentRound || gameState.currentRound !== 'decreasing') {
      socket.emit('error', { message: 'Not in decreasing round' });
      return;
    }

    const result = currentRound.recordAnswer(socket.id, answerIndex);
    
    if (!result.success) {
      socket.emit('error', { message: result.reason });
      return;
    }

    // Notify the player their answer was received
    socket.emit('answer:received', {
      success: true,
      answeredCount: result.answeredCount,
      alivePlayers: result.alivePlayers
    });

    // Notify admin about answer count
    io.emit('decreasing:answerUpdate', {
      answeredCount: result.answeredCount,
      alivePlayers: result.alivePlayers
    });

    console.log(`📝 Decreasing Round - ${result.answeredCount}/${result.alivePlayers} players answered`);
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

