const gameState = require('../gameState');
const RoundManager = require('../services/RoundManager');
const gameConfig = require('../gameConfig');

// Store current question timer globally (outside the export function)
let questionTimer = null;

module.exports = (socket, io) => {
  
  // Start a specific round
  socket.on('admin:startRound', (roundType) => {
    console.log(`\n🎯 Starting Round: ${roundType}`);
    
    const result = RoundManager.startRound(roundType);
    
    if (!result.success) {
      socket.emit('error', { message: result.reason });
      return;
    }

    // Notify all clients
    io.emit('round:started', {
      roundType: result.roundType,
      roundName: result.roundName,
      roundDescription: result.roundDescription
    });
  });

  // Advance to next question
  socket.on('admin:nextQuestion', () => {
    const result = RoundManager.getNextQuestion();

    if (!result.success && result.reason) {
      socket.emit('error', { message: result.reason });
      return;
    }

    if (result.complete) {
      io.emit('round:complete', result.summary);
      return;
    }

    if (result.needCategoryChoice) {
      io.emit('category:choose', result.choices);
      return;
    }

    console.log('📦 RoundManager result:', JSON.stringify(result, null, 2));
    
    // Normalize the question data structure
    // Result from RoundManager contains: { success: true, question: {...} }
    // The question object contains: { roundType, questionNumber, totalQuestions, question: {...}, timeLimit }
    // We need to send the ENTIRE result.question object to clients
    
    const questionData = {
      ...result.question,  // This has roundType, questionNumber, totalQuestions, question, timeLimit
      serverTime: Date.now()
    };

    // Send question to all clients
    io.emit('question:new', questionData);

    io.emit('teams:update', gameState.getAllTeams());

    // Clear any existing timer
    if (questionTimer) {
      clearTimeout(questionTimer);
      questionTimer = null;
    }

    // For Final Countdown (decreasing) round, set up the auto-play timer
    if (questionData.roundType === 'decreasing' && questionData.timeLimit) {
      setupDecreasingTimer(questionData, io);
      return; // Don't set up generic timer
    }

    // For Final Countdown (decreasing) round, include life points in the question data
    if (questionData.roundType === 'decreasing') {
      const currentRound = RoundManager.getCurrentRound();
      if (currentRound && currentRound.playerLifePoints) {
        questionData.lifePoints = Object.fromEntries(currentRound.playerLifePoints);
      }
    }

    // Set up auto-advance timer for all rounds with time limits
    // Note: Category round has its own timer management in categoryHandlers.js
    // Note: Memory round timer starts AFTER sequence is shown (handled by memory:sequenceComplete event)
    // Note: Decreasing round has its own timer with 7s auto-advance
    // Note: Lifestealer round is admin-controlled (timer stops when winner found)
    // Only set up timer here for non-category, non-redButton, non-memory, non-decreasing, non-lifestealer rounds
    if (questionData.timeLimit && questionData.roundType !== 'redButton' && questionData.roundType !== 'category' && questionData.roundType !== 'memory' && questionData.roundType !== 'decreasing' && questionData.roundType !== 'lifestealer') {
      
      questionTimer = setTimeout(() => {
        console.log('⏰ Timer expired - handling timeout...');
        
        const currentRound = RoundManager.getCurrentRound();
        
        // For Decreasing round (Final Countdown), process answers and apply life point changes
        if (gameState.currentRound === 'decreasing' && currentRound) {
          console.log('💀 Final Countdown timeout - processing answers...');
          
          const results = currentRound.processAnswers();
          
          // Emit results to all clients
          io.emit('decreasing:results', results);
          
          // Check if round is complete (only 1 player left)
          if (currentRound.isComplete()) {
            setTimeout(() => {
              const summary = currentRound.getRoundSummary();
              io.emit('decreasing:winner', summary);
              io.emit('round:complete', summary);
              console.log('🏆 Final Countdown Complete!');
            }, 3000);
            return;
          }
          
          // Auto-advance to next question after 7 seconds (show results for 5s, then 2s pause)
          console.log('⏰ Final Countdown: Auto-advancing to next question in 7 seconds...');
          setTimeout(() => {
            const nextResult = RoundManager.getNextQuestion();
            
            if (!nextResult.success) {
              if (nextResult.complete) {
                const summary = currentRound.getRoundSummary();
                io.emit('decreasing:winner', summary);
                io.emit('round:complete', summary);
                console.log('🏆 Final Countdown Complete!');
              }
              return;
            }
            
            const nextData = {
              ...nextResult.question,
              serverTime: Date.now(),
              lifePoints: Object.fromEntries(currentRound.playerLifePoints)
            };
            
            io.emit('question:new', nextData);
            io.emit('teams:update', gameState.getAllTeams());
            // Set up timer for the new question
            if (nextData.timeLimit) {
              setupDecreasingTimer(nextData, io);
            }
          }, 7000); // 7 seconds between questions
          
          return;
        }
        
        // For Streak round, mark unanswered teams as skipped
        if (gameState.currentRound === 'streak' && currentRound) {
          const teams = gameState.getActiveTeams();
          teams.forEach(team => {
            const progress = currentRound.getTeamProgress(team.id);
            if (progress && !progress.hasAnswered) {
              // Auto-skip for this team
              RoundManager.processAnswer(team.id, 'skip');
              console.log(`⏰ ${team.name} - auto-skipped (timeout)`);
            }
          });
          
          // Broadcast updated progress
          io.emit('streak:progress', { teams: currentRound.getAllProgress() });
        }
        
        // Get correct answer for ALL rounds
        let correctAnswer = null;
        if (currentRound) {
          if (gameState.currentRound === 'streak') {
            const questionIndex = currentRound.currentQuestionIndex % currentRound.questions.length;
            correctAnswer = currentRound.questions[questionIndex].answer;
          } else {
            // For other rounds, get from current question
            correctAnswer = RoundManager.revealAnswer();
          }
        }
        
        // Reveal answer for ALL rounds
        io.emit('answer:reveal', { correctAnswer, autoAdvance: true });
        console.log('👁 Answer revealed (auto)');
        
        // Determine feedback duration based on round type
        const feedbackDuration = gameState.currentRound === 'streak' ? 2000 : 5000;
        
        // Wait for feedback, then check if we should auto-advance
        setTimeout(() => {
          // Double-check the round hasn't changed
          const currentRoundType = gameState.currentRound;
          
          console.log(`⏰ Feedback period ended for ${currentRoundType}, checking auto-advance...`);
          
          // Auto-advance for specific rounds only
          // Note: 'ordering' and 'lifestealer' removed - admin controls the pace
          const autoAdvanceRounds = ['streak', 'warmup', 'category', 'decreasing']; 
          
          if (autoAdvanceRounds.includes(currentRoundType)) {
            console.log(`✅ Round ${currentRoundType} is in auto-advance list, getting next question...`);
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
            
            // Set up next timer (only for auto-advance rounds)
            if (nextData.timeLimit && autoAdvanceRounds.includes(currentRoundType)) {
              setupTimer(nextData, io);
            }
          } else {
            console.log(`⏸️ Waiting for admin to advance (manual round: ${currentRoundType})`);
            // DO NOT auto-advance - admin must click "Next Question"
          }
        }, feedbackDuration);
      }, (questionData.timeLimit * 1000));
    }
  });

  // Helper function to set up timer for Final Countdown (Decreasing) round
  function setupDecreasingTimer(questionData, io) {
    if (questionTimer) {
      clearTimeout(questionTimer);
    }
    
    questionTimer = setTimeout(() => {
      console.log('⏰ Final Countdown timer expired');
      
      const currentRound = RoundManager.getCurrentRound();
      
      if (gameState.currentRound === 'decreasing' && currentRound) {
        const results = currentRound.processAnswers();
        io.emit('decreasing:results', results);
        
        // Check if round is complete
        if (currentRound.isComplete()) {
          setTimeout(() => {
            const summary = currentRound.getRoundSummary();
            io.emit('decreasing:winner', summary);
            io.emit('round:complete', summary);
            console.log('🏆 Final Countdown Complete!');
          }, 3000);
          return;
        }
        
        // Auto-advance after 7 seconds
        setTimeout(() => {
          const nextResult = RoundManager.getNextQuestion();
          
          if (!nextResult.success) {
            if (nextResult.complete) {
              const summary = currentRound.getRoundSummary();
              io.emit('decreasing:winner', summary);
              io.emit('round:complete', summary);
            }
            return;
          }
          
          const nextData = {
            ...nextResult.question,
            serverTime: Date.now(),
            lifePoints: Object.fromEntries(currentRound.playerLifePoints)
          };
          
          io.emit('question:new', nextData);
          io.emit('teams:update', gameState.getAllTeams());
          console.log('➡️ Final Countdown: Auto-advanced');
          
          if (nextData.timeLimit) {
            setupDecreasingTimer(nextData, io);
          }
        }, 7000);
      }
    }, (questionData.timeLimit * 1000));
  }

  // Helper function to set up timer recursively (for Streak round)
  function setupTimer(questionData, io) {
    if (questionTimer) {
      clearTimeout(questionTimer);
    }
    
    questionTimer = setTimeout(() => {
      console.log('⏰ Timer expired (recursive)');
      
      const currentRound = RoundManager.getCurrentRound();
      
      // Mark unanswered teams as skipped for Streak round
      if (gameState.currentRound === 'streak' && currentRound) {
        const teams = gameState.getActiveTeams();
        teams.forEach(team => {
          const progress = currentRound.getTeamProgress(team.id);
          if (progress && !progress.hasAnswered) {
            RoundManager.processAnswer(team.id, 'skip');
            console.log(`⏰ ${team.name} - auto-skipped`);
          }
        });
        io.emit('streak:progress', { teams: currentRound.getAllProgress() });
      }
      
      // Get correct answer
      let correctAnswer = null;
      if (currentRound) {
        if (gameState.currentRound === 'streak') {
          const questionIndex = currentRound.currentQuestionIndex % currentRound.questions.length;
          correctAnswer = currentRound.questions[questionIndex].answer;
        } else {
          correctAnswer = RoundManager.revealAnswer();
        }
      }
      
      // Reveal answer
      io.emit('answer:reveal', { correctAnswer, autoAdvance: true });
      console.log('👁 Answer revealed (auto-recursive)');
      
      setTimeout(() => {
        if (gameState.currentRound === 'streak') {
          const nextResult = RoundManager.getNextQuestion();
          
          if (!nextResult.success) {
            if (nextResult.complete) {
              io.emit('round:complete', {
                leaderboard: gameState.getAllTeams().sort((a, b) => b.score - a.score)
              });
              console.log('🏁 Streak Round Complete!');
            }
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
            setupTimer(nextData, io);
          }
        }
      }, 3000);
    }, (questionData.timeLimit * 1000));
  }

  // Show leaderboard on display
  socket.on('admin:showLeaderboard', () => {
    io.emit('display:leaderboard');
    console.log('📊 Leaderboard shown on display');
  });

  // Reveal answer
  socket.on('admin:revealAnswer', () => {
    const correctAnswer = RoundManager.revealAnswer();
    
    if (correctAnswer !== null) {
      io.emit('answer:reveal', { correctAnswer });
      console.log('👁 Answer revealed');
    }
  });

  // Reset game
  socket.on('admin:resetGame', () => {
    console.log('🔄 Admin requested game reset');
    
    // Clear timer
    if (questionTimer) {
      clearTimeout(questionTimer);
      questionTimer = null;
    }
    
    // Clear shared buzz timer
    const sharedBuzzTimer = require('./sharedBuzzTimer');
    sharedBuzzTimer.clearTimer();
    sharedBuzzTimer.clearBuzzedPlayer();
    
    gameState.reset();
    RoundManager.reset();
    
    io.emit('game:reset');
    io.emit('teams:update', []);
    
    console.log('✅ Game reset complete');
  });

  // Remove team
  socket.on('admin:removeTeam', (teamId) => {
    const team = gameState.getTeam(teamId);
    const teamName = team ? team.name : teamId;
    
    const removed = gameState.removeTeam(teamId);
    
    if (removed) {
      io.emit('teams:update', gameState.getAllTeams());
      console.log(`👋 Team removed: ${teamName}`);
    } else {
      console.log(`⚠️ Team not found: ${teamId}`);
    }
  });

  socket.on('memory:sequenceComplete', () => {
    if (gameState.currentRound === 'memory') {
      console.log('🧠 Memory sequence complete - notifying all players');
      io.emit('memory:questionReady');
      
      // NOW start the answer timer for memory round
      const currentRoundConfig = gameConfig.rounds.find(r => r.type === 'memory');
      const timeLimit = currentRoundConfig?.timeLimit || 10;
      
      console.log(`⏲️ Starting memory answer timer: ${timeLimit}s`);
      
      // Update question start time to NOW (when sequence completes)
      gameState.roundData.questionStartTime = Date.now();
      
      // Emit updated serverTime so clients start timer from now
      io.emit('memory:timerStart', {
        serverTime: Date.now(),
        timeLimit: timeLimit
      });
      
      // Clear any existing timer
      if (questionTimer) {
        clearTimeout(questionTimer);
      }
      
      // Set up timer for answering (after sequence is shown)
      questionTimer = setTimeout(() => {
        console.log('⏰ Memory timer expired - revealing answer');
        
        const correctAnswer = RoundManager.revealAnswer();
        io.emit('answer:reveal', { correctAnswer, autoAdvance: true });
        console.log('👁 Answer revealed (memory auto)');
        
        // Wait 5 seconds then allow manual advance
        // (memory round is NOT in auto-advance list)
      }, timeLimit * 1000);
    }
  });
};
