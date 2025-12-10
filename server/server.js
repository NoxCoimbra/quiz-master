const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const gameState = require('./gameState');
const gameConfig = require('./gameConfig');
const WarmupRound = require('./rounds/WarmupRound');
const CategoryRound = require('./rounds/CategoryRound');

const app = express();
const server = http.createServer(app);

// Enable CORS for Socket.IO - allow all origins on local network
const io = new Server(server, {
  cors: {
    origin: true, // Allow all origins (for local network access)
    methods: ["GET", "POST"],
    credentials: true
  }
});

app.use(cors());

// Current active round instance
let currentRound = null;
let currentRoundConfig = null;

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('New connection:', socket.id);

  // Player/Team joins with team name
  socket.on('player:join', (teamName) => {
    gameState.addTeam(socket.id, teamName);
    
    console.log(`🎮 Team joined: ${teamName}`);
    
    // Send current game state to new player
    socket.emit('game:joined', {
      teamId: socket.id,
      teamName: teamName,
      currentRound: gameState.currentRound,
      gameStarted: gameState.gameStarted
    });

    // Broadcast updated team list to all clients
    io.emit('teams:update', gameState.getAllTeams());
  });

  // ===== ADMIN CONTROLS =====
  
  // Admin starts a specific round
  socket.on('admin:startRound', (roundType) => {
    console.log(`\n🎯 Starting Round: ${roundType}`);
    
    // Find round config
    currentRoundConfig = gameConfig.rounds.find(r => r.type === roundType);
    
    if (!currentRoundConfig) {
      socket.emit('error', { message: 'Invalid round type' });
      return;
    }

    // Initialize round
    if (roundType === 'warmup') {
      currentRound = new WarmupRound(currentRoundConfig);
    } else if (roundType === 'category') {
      currentRound = new CategoryRound(currentRoundConfig);
    }
    
    currentRound.start();
    gameState.startRound(roundType, currentRoundConfig);
    gameState.gameStarted = true;

    // Notify all clients
    io.emit('round:started', {
      roundType,
      roundName: currentRoundConfig.name,
      roundDescription: currentRoundConfig.description
    });

    console.log(`✅ Round ${currentRoundConfig.name} initialized`);
  });

  // Admin advances to next question
  socket.on('admin:nextQuestion', () => {
    if (!currentRound) {
      socket.emit('error', { message: 'No active round' });
      return;
    }

    gameState.nextQuestion();
    const questionData = currentRound.getNextQuestion();

    if (!questionData) {
      // Round is complete
      console.log('🏁 Round Complete');
      const summary = currentRound.getRoundSummary();
      io.emit('round:complete', summary);
      return;
    }

    // Check if we need category choice (Category Round)
    if (questionData.needCategoryChoice) {
      const categoryChoices = currentRound.getCategoryChoices();
      
      if (!categoryChoices) {
        console.log('⚠️ Could not get category choices (no teams?)');
        socket.emit('error', { message: 'Need at least one team to continue' });
        return;
      }
      
      io.emit('category:choose', categoryChoices);
      console.log(`📋 ${categoryChoices.choosingTeam.name} choosing category...`);
      return;
    }

    // Send question to all clients
    io.emit('question:new', questionData);
    console.log(`❓ Question ${questionData.questionNumber}: ${questionData.question.question}`);
  });

  // Admin shows leaderboard on display
  socket.on('admin:showLeaderboard', () => {
    io.emit('display:leaderboard');
    console.log('📊 Leaderboard shown on display');
  });

  // Admin reveals answer
  socket.on('admin:revealAnswer', () => {
    if (!currentRound) return;
    
    const questionData = currentRound.getNextQuestion();
    if (questionData && questionData.question) {
      io.emit('answer:reveal', {
        correctAnswer: questionData.question.correctAnswer
      });
      console.log('👁 Answer revealed');
    }
  });

  // Admin resets game
  socket.on('admin:resetGame', () => {
    console.log('🔄 Admin requested game reset');
    gameState.reset();
    currentRound = null;
    currentRoundConfig = null;
    
    io.emit('game:reset');
    io.emit('teams:update', []);
    
    console.log('✅ Game reset complete');
  });

  // ===== CATEGORY ROUND: TEAM SELECTS CATEGORY =====
  
  socket.on('category:select', (categoryName) => {
    if (!currentRound || gameState.currentRound !== 'category') {
      socket.emit('error', { message: 'Not in category round' });
      return;
    }

    const result = currentRound.selectCategory(socket.id, categoryName);
    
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

    // Automatically send first question of this category
    setTimeout(() => {
      gameState.nextQuestion();
      const questionData = currentRound.getNextQuestion();
      
      if (questionData) {
        io.emit('question:new', questionData);
        console.log(`❓ Question: ${questionData.question.question}`);
      }
    }, 2000); // 2 second delay to show category selection
  });

  // ===== PLAYER ANSWERS =====
  
  socket.on('player:answer', (answerIndex) => {
    if (!currentRound) {
      socket.emit('error', { message: 'No active round' });
      return;
    }

    const team = gameState.getTeam(socket.id);
    if (!team) {
      socket.emit('error', { message: 'Team not found' });
      return;
    }

    // Process answer based on round type
    let result;
    if (gameState.currentRound === 'warmup') {
      result = currentRound.processAnswer(socket.id, answerIndex);
    } else if (gameState.currentRound === 'category') {
      result = currentRound.processAnswer(socket.id, answerIndex, Date.now());
    }

    if (!result.success) {
      socket.emit('error', { message: result.reason });
      return;
    }

    // Send feedback to the answering team
    socket.emit('answer:received', {
      isCorrect: result.isCorrect,
      points: result.points,
      isFastest: result.isFastest || false
    });

    console.log(`${team.name} answered: ${result.isCorrect ? '✅ Correct' : '❌ Wrong'} (+${result.points} pts)`);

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
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n🎄 ========================================');
  console.log('   Quiz Master Server Running');
  console.log('========================================== 🎄\n');
  console.log(`Server: http://localhost:${PORT}`);
  
  // Try to get local IP for network access
  const os = require('os');
  const interfaces = os.networkInterfaces();
  
  console.log('\n📱 Network Access:');
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        console.log(`   http://${iface.address}:${PORT}`);
      }
    }
  }
  
  console.log('\n🎮 Frontend URLs:');
  console.log(`   Admin Panel: http://localhost:5173/admin`);
  console.log(`   TV Display:  http://localhost:5173/display`);
  console.log(`   Players:     http://localhost:5173/join`);
  console.log('\n🎄 ========================================\n');
});
