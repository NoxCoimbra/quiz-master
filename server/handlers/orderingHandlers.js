const RoundManager = require('../services/RoundManager');
const gameState = require('../gameState');

module.exports = (socket, io) => {
  socket.on('player:orderingAnswer', (orderIndices) => {
    console.log("orderIndices", orderIndices);
    const result = RoundManager.processOrderingAnswer(socket.id, orderIndices);
    
    if (!result.success) {
      socket.emit('error', { message: result.reason });
      return;
    }

    const team = gameState.getTeam(socket.id);
    
    // Store the order in team.currentAnswer for display purposes
    team.currentAnswer = orderIndices;
    team.answerTime = Date.now();

    socket.emit('answer:received', {
      isCorrect: result.isCorrect,
      points: result.points,
      correctAnswer: result.correctOrder
    });

    console.log(`${team.name} submitted ordering: ${result.isCorrect ? '✅ Correct' : '❌ Wrong'} (+${result.points} pts)`);

    // Notify Display page that this team answered (for visual feedback)
    io.emit('display:teamAnswered', {
      teamId: socket.id,
      teamName: team.name,
      teamImage: team.image,
      answerOrder: orderIndices, // Array of indices
      points: result.points,
      isCorrect: result.isCorrect
    });

    io.emit('teams:update', gameState.getAllTeams());
  });
};