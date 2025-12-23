const gameState = require('../gameState');
const RoundManager = require('../services/RoundManager');

module.exports = (socket, io) => {
  
  // Player/Team joins with team name and optional image
  socket.on('player:join', (data) => {
    // Handle both old format (string) and new format (object)
    const teamName = typeof data === 'string' ? data : data.teamName;
    const image = typeof data === 'object' ? data.image : null;
    
    // Check if a team with this name already exists (reconnection)
    const existingTeam = gameState.getAllTeams().find(t => t.name === teamName);
    
    if (existingTeam) {
      // Team reconnecting - update socket ID
      console.log(`🔄 Team reconnecting: ${teamName} (old: ${existingTeam.id}, new: ${socket.id})`);
      
      // Get the old team data
      const teamData = gameState.getTeam(existingTeam.id);
      
      // Remove old socket ID mapping
      gameState.teams.delete(existingTeam.id);
      
      // Update to new socket ID and mark as connected
      // Update image if provided
      teamData.id = socket.id;
      teamData.connected = true;
      if (image) {
        teamData.image = image;
      }
      
      // Add with new socket ID
      gameState.teams.set(socket.id, teamData);
      
      // Send existing team data back
      socket.emit('game:joined', {
        teamId: socket.id,
        teamName: teamName,
        currentRound: gameState.currentRound,
        gameStarted: gameState.gameStarted,
        reconnected: true,
        score: teamData.score
      });
    } else {
      // New team joining
      gameState.addTeam(socket.id, teamName, image);
      console.log(`🎮 Team joined: ${teamName}`);
      
      // Send current game state to new player
      socket.emit('game:joined', {
        teamId: socket.id,
        teamName: teamName,
        currentRound: gameState.currentRound,
        gameStarted: gameState.gameStarted,
        reconnected: false
      });
    }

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
      isFastest: result.isFastest || false,
      timeBonus: result.timeBonus || 0,
      responseTime: result.responseTime || null,
      correctAnswer: result.correctAnswer
    });

    // Notify Display page that this team answered (for visual feedback)
    io.emit('display:teamAnswered', {
      teamId: socket.id,
      teamName: team.name,
      teamImage: team.image,
      answerIndex: answerIndex,
      points: result.points,
      isCorrect: result.isCorrect
    });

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

