const gameState = require('../gameState');
const RoundManager = require('../services/RoundManager');

// Store current question timer globally (shared with adminHandlers)
let questionTimer = null;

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

    setTimeout(() => {
      const questionResult = RoundManager.getNextQuestion();
      
      if (questionResult.success && questionResult.question) {        
        // Add server timestamp - questionResult.question already has correct structure
        const questionData = {
          ...questionResult.question,
          serverTime: Date.now()
        };
        
        io.emit('question:new', questionData);
        io.emit('teams:update', gameState.getAllTeams());
        // Clear any existing timer
        if (questionTimer) {
          clearTimeout(questionTimer);
          questionTimer = null;
        }
        
        // Only set up timer for CATEGORY round (not ordering or redButton)
        // Other rounds handle their own timers in adminHandlers.js
        if (questionData.timeLimit && gameState.currentRound === 'category') {
          console.log(`⏲️ Starting timer: ${questionData.timeLimit}s for round: ${questionData.roundType}`);
          
          questionTimer = setTimeout(() => {
            console.log('⏰ Timer expired - handling timeout...');
            
            const currentRound = RoundManager.getCurrentRound();
            
            // Get correct answer
            const correctAnswer = RoundManager.revealAnswer();
            
            // Reveal answer
            io.emit('answer:reveal', { correctAnswer, autoAdvance: true });
            console.log('👁 Answer revealed (auto)');
            
            // Wait 5 seconds for feedback
            setTimeout(() => {
              // Double-check we're still in category round
              if (gameState.currentRound !== 'category') {
                console.log('⏸️ Round changed, stopping category timer');
                return;
              }
              
              console.log(`⏰ Feedback period ended for category, checking auto-advance...`);
              console.log(`✅ Category round - getting next question...`);
              
              const nextResult = RoundManager.getNextQuestion();
              
              if (!nextResult.success) {
                if (nextResult.complete) {
                  io.emit('round:complete', {
                    leaderboard: gameState.getAllTeams().sort((a, b) => b.score - a.score)
                  });
                  console.log('🏁 Round Complete!');
                }
                return;
              }
              
              if (nextResult.needCategoryChoice) {
                io.emit('category:choose', nextResult.choices);
                return;
              }
              
              const nextData = {
                ...nextResult.question,
                serverTime: Date.now()
              };
              
              io.emit('question:new', nextData);
              io.emit('teams:update', gameState.getAllTeams());
              
              // Recursively set up timer for next question
              if (nextData.timeLimit) {
                setupCategoryTimer(nextData, io);
              }
            }, 5000);
          }, questionData.timeLimit * 1000);
        }
      } else {
        console.error('❌ Failed to get question after category selection:', questionResult);
      }
    }, 2000);
  });
  
  // Helper function to set up timer recursively for category round ONLY
  function setupCategoryTimer(questionData, io) {
    // Only set up timer if we're still in category round
    if (gameState.currentRound !== 'category') {
      return;
    }
    
    if (questionTimer) {
      clearTimeout(questionTimer);
    }
    
    questionTimer = setTimeout(() => {
      // Double-check we're still in category round
      if (gameState.currentRound !== 'category') {
        return;
      }
      
      console.log('⏰ Timer expired (category recursive)');
      
      const correctAnswer = RoundManager.revealAnswer();
      io.emit('answer:reveal', { correctAnswer, autoAdvance: true });
      console.log('👁 Answer revealed (auto-recursive)');
      
      setTimeout(() => {
        // Triple-check we're still in category round
        if (gameState.currentRound !== 'category') {
          return;
        }
        
        const nextResult = RoundManager.getNextQuestion();
        console.log(nextResult)
        if (!nextResult.success) {
          if (nextResult.complete) {
            io.emit('round:complete', {
              leaderboard: gameState.getAllTeams().sort((a, b) => b.score - a.score)
            });
            console.log('🏁 Category Round Complete!');
          }
          return;
        }
        
        if (nextResult.needCategoryChoice) {
          io.emit('category:choose', nextResult.choices);
          return;
        }
        
        const nextData = {
          ...nextResult.question,
          serverTime: Date.now()
        };
        
        io.emit('question:new', nextData);
        io.emit('teams:update', gameState.getAllTeams());
        console.log(`➡️ Auto-advanced to next question (recursive)`);
        
        if (nextData.timeLimit) {
          setupCategoryTimer(nextData, io);
        }
      }, 5000);
    }, questionData.timeLimit * 1000);
  }
};

