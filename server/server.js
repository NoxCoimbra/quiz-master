const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const questions = require('./gameQuestions');

const app = express();
const server = http.createServer(app);

// Enable CORS for Socket.IO
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173", // Vite dev server
    methods: ["GET", "POST"]
  }
});

app.use(cors());

// In-memory game state
const gameState = {
  players: new Map(), // socketId -> {id, name, score, currentAnswer}
  currentQuestionIndex: -1,
  answers: new Map() // socketId -> answerIndex for current question
};

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('New connection:', socket.id);

  // Player joins with team name
  socket.on('player:join', (playerName) => {
    gameState.players.set(socket.id, {
      id: socket.id,
      name: playerName,
      score: 0,
      currentAnswer: null
    });
    
    console.log(`Player joined: ${playerName}`);
    
    // Send current game state to new player
    socket.emit('game:joined', {
      playerId: socket.id,
      currentQuestionIndex: gameState.currentQuestionIndex
    });

    // If game is in progress, send current question
    if (gameState.currentQuestionIndex >= 0 && gameState.currentQuestionIndex < questions.length) {
      socket.emit('question:new', {
        question: questions[gameState.currentQuestionIndex],
        questionNumber: gameState.currentQuestionIndex + 1,
        totalQuestions: questions.length
      });
    }

    // Broadcast updated player list to all clients
    io.emit('players:update', Array.from(gameState.players.values()));
  });

  // Player submits answer
  socket.on('player:answer', (answerIndex) => {
    const player = gameState.players.get(socket.id);
    if (!player) return;

    // Prevent multiple answers for the same question
    if (player.currentAnswer !== null) return;

    // Store answer for current question
    player.currentAnswer = answerIndex;
    gameState.answers.set(socket.id, answerIndex);

    // Check if correct
    const currentQuestion = questions[gameState.currentQuestionIndex];
    const isCorrect = answerIndex === currentQuestion.correctAnswer;
    
    if (isCorrect) {
      player.score += 10;
    }

    console.log(`${player.name} answered: ${answerIndex} (${isCorrect ? 'correct' : 'wrong'})`);

    // Send confirmation to player
    socket.emit('answer:received', { isCorrect });

    // Update all clients with latest player data
    io.emit('players:update', Array.from(gameState.players.values()));
  });

  // Admin advances to next question
  socket.on('admin:nextQuestion', () => {
    gameState.currentQuestionIndex++;
    
    console.log(`Advancing to question ${gameState.currentQuestionIndex + 1}`);

    // Check if game is over
    if (gameState.currentQuestionIndex >= questions.length) {
      console.log('Game Over!');
      io.emit('game:over', {
        players: Array.from(gameState.players.values()).sort((a, b) => b.score - a.score)
      });
      return;
    }

    // Clear previous answers
    gameState.answers.clear();
    gameState.players.forEach(player => {
      player.currentAnswer = null;
    });

    const currentQuestion = questions[gameState.currentQuestionIndex];
    
    // Broadcast new question to all clients
    io.emit('question:new', {
      question: currentQuestion,
      questionNumber: gameState.currentQuestionIndex + 1,
      totalQuestions: questions.length
    });

    console.log(`Question ${gameState.currentQuestionIndex + 1} sent: ${currentQuestion.question}`);
  });

  // Admin reveals answer on TV display
  socket.on('display:reveal', () => {
    io.emit('display:reveal');
    console.log('Answer revealed on display');
  });

  // Admin shows leaderboard on TV display
  socket.on('display:leaderboard', () => {
    io.emit('display:leaderboard');
    console.log('Leaderboard shown on display');
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    const player = gameState.players.get(socket.id);
    if (player) {
      console.log(`Player disconnected: ${player.name}`);
      gameState.players.delete(socket.id);
      gameState.answers.delete(socket.id);
      
      // Notify all clients of updated player list
      io.emit('players:update', Array.from(gameState.players.values()));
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
  
  console.log('\n🎮 Admin Panel:');
  console.log(`   http://localhost:5173/admin`);
  
  console.log('\n📱 Players Join:');
  console.log(`   http://localhost:5173/join`);
  console.log('\n🎄 ========================================\n');
});