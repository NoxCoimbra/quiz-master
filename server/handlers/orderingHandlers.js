const RoundManager = require('../services/RoundManager');
const gameState = require('../gameState');

module.exports = (socket, io) => {
  socket.on('player:orderingAnswer', (orderIndices) => {
    const result = RoundManager.processOrderingAnswer(socket.id, orderIndices);
    
    if (!result.success) {
      socket.emit('error', { message: result.reason });
      return;
    }

    const team = gameState.getTeam(socket.id);

    socket.emit('answer:received', {
      isCorrect: result.isCorrect,
      points: result.points,
      correctAnswer: result.correctOrder
    });

    console.log(`${team.name} submitted ordering: ${result.isCorrect ? '✅ Correct' : '❌ Wrong'} (+${result.points} pts)`);

    io.emit('teams:update', gameState.getAllTeams());
  });
};