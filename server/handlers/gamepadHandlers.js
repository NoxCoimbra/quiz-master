const gameState = require('../gameState');
const RoundManager = require('../services/RoundManager');
const sharedBuzzTimer = require('./sharedBuzzTimer');

module.exports = (socket, io) => {
  
  // Handle gamepad button press from client (Display page sends these)
  socket.on('gamepad:buttonPress', (data) => {
    console.log('🎮 Received gamepad:buttonPress event:', data);
    const { buttonIndex } = data;
    
    if (typeof buttonIndex !== 'number' || buttonIndex < 0 || buttonIndex > 19) {
      console.log(`⚠️ Invalid button index: ${buttonIndex}`);
      return;
    }
    
    // Get team ID from button index (button belongs to which team's buzzer)
    const teamId = gameState.getTeamByButton(buttonIndex);
    console.log(`🔍 Button ${buttonIndex} -> Team ID: ${teamId}`);
    
    if (!teamId) {
      console.log(`⚠️ Button ${buttonIndex} pressed but no team assigned`);
      return;
    }

    // Get the team
    const team = gameState.getTeam(teamId);
    if (!team) {
      console.log(`⚠️ Button ${buttonIndex} pressed but team ${teamId} not found`);
      return;
    }
    
    console.log(`✅ Found team: ${team.name} (ID: ${teamId})`);
    
    // Find the team's actual socket connection (they're on mobile)
    // team.id is the socket.id from when they joined
    const teamSocket = io.sockets.sockets.get(teamId);
    if (!teamSocket) {
      console.log(`⚠️ Button ${buttonIndex} pressed but team ${team.name} is not connected (socket ${teamId} not found)`);
      return;
    }

    // Determine if it's a red button (buzz) or color button (answer)
    // Red buttons: 0, 5, 10, 15 (buttonIndex % 5 === 0)
    const isRed = buttonIndex % 5 === 0;

    const currentRound = gameState.currentRound;
    const roundInstance = RoundManager.getCurrentRound();
    const isCategorySelectionMode = currentRound === 'category' && 
      roundInstance && 
      !roundInstance.currentCategory;

    console.log('isCategorySelectionMode', isCategorySelectionMode);
    console.log('isRed', isRed);
    // If in category selection mode, handle category selection instead of answer
    if (isCategorySelectionMode && !isRed) {
      // Map color buttons to category index: Blue=0, Orange=1, Green=2, Yellow=3
      const colorIndex = buttonIndex % 5;
      let categoryIndex;
      console.log(colorIndex)
      if (colorIndex === 4) categoryIndex = 0; // Blue -> Category A (index 0)
      else if (colorIndex === 3) categoryIndex = 1; // Orange -> Category B (index 1)
      else if (colorIndex === 2) categoryIndex = 2; // Green -> Category C (index 2)
      else if (colorIndex === 1) categoryIndex = 3; // Yellow -> Category D (index 3)
      else {
        console.log(`⚠️ Invalid color button for category selection: ${colorIndex}`);
        return;
      }

      console.log('categoryIndex', categoryIndex);
      // Get the category choices
      const categoryChoices = roundInstance.getCategoryChoices();
      console.log("category choices")
      if (!categoryChoices || !categoryChoices.categories || categoryIndex >= categoryChoices.categories.length) {
        console.log(`⚠️ Invalid category index: ${categoryIndex}`);
        return;
      }

      console.log("category choices", categoryChoices);
      console.log("category choices categories", categoryChoices.categories);
      console.log("categoryIndex", categoryIndex);
      const categoryName = categoryChoices.categories[categoryIndex];
      console.log(`📁 Gamepad category selection from team ${team.name}: button ${buttonIndex} -> category ${categoryIndex} (${categoryName})`);

      const result = RoundManager.selectCategory(teamId, categoryName);

      if (!result.success) {
        teamSocket.emit('error', { message: result.reason });
        console.log(`❌ Category selection failed: ${result.reason}`);
        return;
      }

      // Notify all clients of selected category
      io.emit('category:selected', {
        category: categoryName,
        choosingTeam: result.choosingTeam
      });

      // Get next question after category selection (same logic as categoryHandlers.js)
      setTimeout(() => {
        const questionResult = RoundManager.getNextQuestion();
        
        if (questionResult.success && questionResult.question) {
          const questionData = {
            ...questionResult.question,
            serverTime: Date.now()
          };
          
          console.log('📡 Emitting question:new after category selection');
          io.emit('question:new', questionData);
          io.emit('teams:update', gameState.getAllTeams()); // Reset currentAnswer
          
          // Set up timer for category round
          // Note: Timer setup is handled in categoryHandlers.js, but we can set it up here too
          // Or you can let categoryHandlers.js handle it when it receives the category:select event
        }
      }, 2000);

      return; // Don't process as answer 
    }
    
    // Red button only works in Red Button round (for buzz-in)
    if (isRed) {
      if (gameState.currentRound !== 'redButton') {
        console.log(`⚠️ Red button pressed but not in Red Button round - ignoring`);
        return;
      }
      // Red button = buzz in
      console.log(`🔴 Gamepad buzz from team ${team.name} (button ${buttonIndex}, buzzer ${gameState.getBuzzerNumber(teamId)})`);
      
      // Use team's socket ID for the buzz (not Display page's socket)
      const result = RoundManager.buzzIn(teamId);
      
      if (!result.success) {
        // Send rejection to the team's mobile device
        teamSocket.emit('buzz:rejected', { reason: result.reason });
        console.log(`🚫 Buzz rejected: ${result.reason}`);
        return;
      }

      // Store the buzzed player ID (team's socket ID) - shared state
      sharedBuzzTimer.setBuzzedPlayer(teamId);

      // Notify all clients who buzzed in
      io.emit('player:buzzed', {
        teamId: result.teamId,
        teamName: result.teamName
      });

      console.log(`🔴 ${result.teamName} buzzed in via gamepad! - Starting 5s timer`);
      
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
      
    } else {
      // Color button = answer selection
      // Map buzzer colors to answer indices:
      // Display: A (Blue), B (Orange), C (Green), D (Yellow)
      // Buzzer: Blue=4, Orange=3, Green=2, Yellow=1
      // Mapping: Blue(4)->A(0), Orange(3)->B(1), Green(2)->C(2), Yellow(1)->D(3)
      const colorIndex = buttonIndex % 5;
      let answerIndex;
      if (colorIndex === 4) answerIndex = 0; // Blue -> A
      else if (colorIndex === 3) answerIndex = 1; // Orange -> B
      else if (colorIndex === 2) answerIndex = 2; // Green -> C
      else if (colorIndex === 1) answerIndex = 3; // Yellow -> D
      else {
        console.log(`⚠️ Invalid color button index: ${colorIndex}`);
        return;
      }
      
      console.log(`🎨 Gamepad answer from team ${team.name}: button ${buttonIndex} (color ${colorIndex}) -> answer ${answerIndex} (${['A', 'B', 'C', 'D'][answerIndex]})`);
      
      // Handle different round types
      const currentRound = gameState.currentRound;
      console.log(`📋 Current round type: ${currentRound}`);
      
      if (!currentRound) {
        console.log(`⚠️ No active round - cannot process answer`);
        return;
      }
      
      // Red Button round: Check if team has buzzed in first
      if (currentRound === 'redButton') {
        // Check if this team has buzzed in (using shared state)
        const buzzedPlayer = sharedBuzzTimer.getBuzzedPlayer();
        if (buzzedPlayer !== teamId) {
          console.log(`⚠️ Team ${team.name} tried to answer but hasn't buzzed in (buzzed: ${buzzedPlayer}, teamId: ${teamId})`);
          return;
        }
        
        // Clear the buzz timer since they answered
        sharedBuzzTimer.clearTimer();
        console.log(`✅ Team ${team.name} has buzzed in - processing answer`);
      }
      
      // Skip rounds that don't support A/B/C/D answers
      if (currentRound === 'streak' || currentRound === 'ordering') {
        console.log(`⚠️ Round ${currentRound} doesn't support gamepad A/B/C/D answers`);
        return;
      }
      
      console.log(`✅ Round ${currentRound} supports gamepad answers - proceeding to process`);

      // Process answer based on round type
      console.log(`🔄 Processing answer for round ${currentRound}: teamId=${teamId}, answerIndex=${answerIndex}`);
      let result;
      if (currentRound === 'lifestealer') {
        // Life-Stealer uses special handler
        result = RoundManager.processAnswer(teamId, answerIndex);
        // The round will handle the lifestealer logic internally
      } else if (currentRound === 'decreasing') {
        // Decreasing round uses special handler
        result = RoundManager.processAnswer(teamId, answerIndex);
        // The round will handle decreasing logic internally
      } else {
        // Standard rounds: warmup, category, memory, redButton
        console.log(`📝 Calling RoundManager.processAnswer for ${currentRound} round`);
        result = RoundManager.processAnswer(teamId, answerIndex);
        console.log(`📝 RoundManager.processAnswer result:`, result);
      }

      if (!result) {
        console.log(`❌ RoundManager.processAnswer returned null/undefined`);
        teamSocket.emit('error', { message: 'Failed to process answer' });
        return;
      }

      if (!result.success) {
        // Send error to the team's mobile device
        teamSocket.emit('error', { message: result.reason });
        console.log(`❌ Answer processing failed: ${result.reason}`);
        return;
      }
      
      // Map answer index to color label (Display order: A=Blue, B=Orange, C=Green, D=Yellow)
      const answerLabels = ['A (Blue)', 'B (Orange)', 'C (Green)', 'D (Yellow)'];
      const answerLabel = answerLabels[answerIndex] || `Option ${answerIndex}`;

      console.log(`${team.name} submitted answer via gamepad: ${answerLabel} - ${result.isCorrect ? '✅ Correct' : '❌ Wrong'} (${result.points} pts)`);

      // Notify Display page that this team answered (for visual feedback)
      io.emit('display:teamAnswered', {
        teamId: teamId,
        teamName: team.name,
        teamImage: team.image,
        answerIndex: answerIndex,
        points: result.points,
        isCorrect: result.isCorrect
      });

      // For Red Button round, notify immediately that player answered
      if (currentRound === 'redButton') {
        io.emit('player:answered', {
          teamId: teamId,
          teamName: team.name,
          answerIndex: answerIndex,
          answerLabel: answerLabel
        });
      }

      // Send feedback to the answering team's mobile device
      // Different rounds may have different feedback structures
      if (currentRound === 'streak') {
        // Streak round handles feedback differently
        teamSocket.emit('answer:received', {
          isCorrect: result.isCorrect,
          isSkip: result.isSkip,
          points: result.points,
          streak: result.streak,
          oldStreak: result.oldStreak,
          streakBroken: result.streakBroken,
          correctAnswer: result.correctAnswer,
          questionsRemaining: result.questionsRemaining,
          totalScore: result.totalScore,
          correctAnswers: result.correctAnswers
        });
      } else {
        // Standard feedback for other rounds
        teamSocket.emit('answer:received', {
          isCorrect: result.isCorrect,
          points: result.points,
          isFastest: result.isFastest || false,
          timeBonus: result.timeBonus || 0,
          responseTime: result.responseTime || null,
          correctAnswer: result.correctAnswer
        });
      }

      // Update all clients with latest team data
      io.emit('teams:update', gameState.getAllTeams());

      // For Red Button round, wait 3 seconds before revealing
      if (currentRound === 'redButton') {
        setTimeout(() => {
          // Reveal answer to all clients
          io.emit('answer:reveal', {
            correctAnswer: result.correctAnswer
          });

          // Broadcast result to all clients
          io.emit('answer:result', {
            teamId: teamId,
            teamName: team.name,
            isCorrect: result.isCorrect,
            points: result.points,
            correctAnswer: result.correctAnswer
          });
          
          // Reset buzzed player (shared state)
          sharedBuzzTimer.clearBuzzedPlayer();

          console.log('👁 Answer revealed - waiting for admin to advance');
        }, 3000);
      } else {
      }
    }
  });
};

