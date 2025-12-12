const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const setupHandlers = require('./handlers');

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

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('New connection:', socket.id);
  
  // Setup all event handlers
  setupHandlers(socket, io);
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
