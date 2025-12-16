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

    console.log(`✅ Category selected: ${categoryName}`);

    setTimeout(() => {
      const questionResult = RoundManager.getNextQuestion();
      
      if (questionResult.success && questionResult.question) {
        console.log('📦 Category question result:', JSON.stringify(questionResult.question, null, 2));
        
        // Add server timestamp - questionResult.question already has correct structure
        const questionData = {
          ...questionResult.question,
          serverTime: Date.now()
        };
        
        console.log('📡 Emitting question:new with data:', JSON.stringify(questionData, null, 2));
        io.emit('question:new', questionData);
        
        // Clear any existing timer
        if (questionTimer) {
          clearTimeout(questionTimer);
          questionTimer = null;
        }
        
        // Set up auto-advance timer for category round
        if (questionData.timeLimit) {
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
              console.log(`➡️ Auto-advanced to next question`);
              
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
  
  // Helper function to set up timer recursively for category round
  function setupCategoryTimer(questionData, io) {
    if (questionTimer) {
      clearTimeout(questionTimer);
    }
    
    questionTimer = setTimeout(() => {
      console.log('⏰ Timer expired (category recursive)');
      
      const correctAnswer = RoundManager.revealAnswer();
      io.emit('answer:reveal', { correctAnswer, autoAdvance: true });
      console.log('👁 Answer revealed (auto-recursive)');
      
      setTimeout(() => {
        const nextResult = RoundManager.getNextQuestion();
        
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
        console.log(`➡️ Auto-advanced to next question (recursive)`);
        
        if (nextData.timeLimit) {
          setupCategoryTimer(nextData, io);
        }
      }, 5000);
    }, questionData.timeLimit * 1000);
  }
};

