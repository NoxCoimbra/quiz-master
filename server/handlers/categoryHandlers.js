const gameState = require('../gameState');
const RoundManager = require('../services/RoundManager');

module.exports = (socket, io) => {
  
  // Team selects a category (Category Round specific)
  socket.on('category:select', (categoryName) => {
    const result = RoundManager.selectCategory(socket.id, categoryName);
    
    if (!result.success) {
      socket.emit('error', { message: result.reason });
      return;
    }

    // Notify all clients of selected category
    io.emit('category:selected', {
      category: categoryName,
      choosingTeam: result.choosingTeam
    });

    console.log(`✅ Category selected: ${categoryName}`);

    // Automatically send first question of this category after delay
    setTimeout(() => {
      gameState.nextQuestion();
      const questionResult = RoundManager.getNextQuestion();
      
      if (questionResult.success && questionResult.question) {
        // Add server timestamp for timer sync
        const questionData = {
          ...questionResult.question,
          serverTime: Date.now()
        };
        io.emit('question:new', questionData);
        console.log(`❓ Question: ${questionResult.question.question.question}`);
      }
    }, 2000);
  });
};

