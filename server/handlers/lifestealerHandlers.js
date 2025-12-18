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

    // Notify all clients about the steal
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

