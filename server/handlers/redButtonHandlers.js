const gameState = require('../gameState');
const RoundManager = require('../services/RoundManager');
const sharedBuzzTimer = require('./sharedBuzzTimer');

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

    // Store the buzzed player ID (shared state)
    sharedBuzzTimer.setBuzzedPlayer(socket.id);

    // Notify all clients who buzzed in
    io.emit('player:buzzed', {
      teamId: result.teamId,
      teamName: result.teamName
    });

    console.log(`🔴 ${result.teamName} buzzed in! - Starting 5s timer`);
    
    // Set 5-second timer for answer (shared timer)
    sharedBuzzTimer.setTimer(() => {
      console.log(`⏰ Buzz timer expired - ${result.teamName} didn't answer in time`);
      
      // Get correct answer
      const correctAnswer = RoundManager.revealAnswer();
      
      // Player didn't answer - send them "no answer" feedback
      const buzzedId = sharedBuzzTimer.getBuzzedPlayer();
      const buzzedSocket = io.sockets.sockets.get(buzzedId);
      if (buzzedSocket) {
        buzzedSocket.emit('answer:received', {
          isCorrect: false,
          points: 0,
          responseTime: null,
          correctAnswer: correctAnswer,
          timeout: true
        });
      }
      
      // Reveal answer to all clients
      io.emit('answer:reveal', {
        correctAnswer: correctAnswer
      });
      
      console.log('👁 Answer revealed (buzz timeout)');
      
      // Reset buzzed player
      sharedBuzzTimer.clearBuzzedPlayer();
    }, 5000);
  });

  // Player submits answer after buzzing (Red Button Round) - Multiple choice
  socket.on('player:buzzAnswer', (answerIndex) => {
    if (gameState.currentRound !== 'redButton') {
      socket.emit('error', { message: 'Not in red button round' });
      return;
    }
    
    // Clear the buzz timer since they answered
    sharedBuzzTimer.clearTimer();

    const result = RoundManager.processAnswer(socket.id, answerIndex);

    if (!result.success) {
      socket.emit('error', { message: result.reason });
      return;
    }

    const team = gameState.getTeam(socket.id);

    // Map answer index to color label
    const answerLabels = ['Blue (A)', 'Orange (B)', 'Green (C)', 'Yellow (D)'];
    const answerLabel = answerLabels[answerIndex] || `Option ${answerIndex}`;

    console.log(`${team.name} submitted answer: ${answerLabel} - ${result.isCorrect ? '✅ Correct' : '❌ Wrong'} (${result.points} pts)`);

    // IMMEDIATELY notify all clients that player has answered (with color)
    // This updates the Display to show "{player} answered {color}"
    io.emit('player:answered', {
      teamId: socket.id,
      teamName: team.name,
      answerIndex: answerIndex,
      answerLabel: answerLabel
    });

    // After 3 seconds, reveal the answer and send feedback to player
    setTimeout(() => {
      // Send feedback to the answering team
      socket.emit('answer:received', {
        isCorrect: result.isCorrect,
        points: result.points,
        responseTime: result.responseTime,
        correctAnswer: result.correctAnswer
      });

      // Reveal answer to all clients
      io.emit('answer:reveal', {
        correctAnswer: result.correctAnswer
      });

      // Broadcast result to all clients
      io.emit('answer:result', {
        teamId: socket.id,
        teamName: team.name,
        isCorrect: result.isCorrect,
        points: result.points,
        correctAnswer: result.correctAnswer
      });
      
      // Update all clients with latest team data
      io.emit('teams:update', gameState.getAllTeams());
      
      // Reset buzzed player (shared state)
      sharedBuzzTimer.clearBuzzedPlayer();

      console.log('👁 Answer revealed - waiting for admin to advance');
      // NOTE: No auto-advance - admin controls when to go to next question
    }, 3000); // Wait 3 seconds before revealing
  });
};

