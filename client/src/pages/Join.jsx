import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../hooks/useSocket';

function Join() {
  const [playerName, setPlayerName] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const navigate = useNavigate();
  const { socket } = useSocket();

  // Check if user already has valid session
  useEffect(() => {
    const savedState = localStorage.getItem('playerGameState');
    if (savedState) {
      try {
        const state = JSON.parse(savedState);
        if (state.joined && state.teamName) {
          console.log('✅ Existing session found, redirecting to /play');
          navigate('/play');
        }
      } catch (e) {
        console.error('Failed to parse saved state:', e);
      }
    }
  }, [navigate]);

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!playerName.trim() || !socket || isJoining) return;
    
    setIsJoining(true);
    console.log('🎮 Joining game as:', playerName.trim());
    
    // Store name locally
    localStorage.setItem('playerName', playerName.trim());
    
    // Emit join event
    socket.emit('player:join', playerName.trim());
    
    // Wait for confirmation from server
    const handleJoined = (data) => {
      console.log('✅ Game joined:', data);
      
      // Save complete player state
      const playerState = {
        teamId: data.teamId,
        teamName: data.teamName,
        score: data.score || 0,
        joined: true
      };
      localStorage.setItem('playerGameState', JSON.stringify(playerState));
      
      // Clean up listener
      socket.off('game:joined', handleJoined);
      
      // Navigate to play page
      navigate('/play');
    };
    
    socket.on('game:joined', handleJoined);
    
    // Timeout in case server doesn't respond
    setTimeout(() => {
      if (isJoining) {
        console.error('⏰ Join timeout - no response from server');
        setIsJoining(false);
      }
    }, 5000);
  };

  return (
    <div className="bg-gradient-to-br from-red-600 to-green-600 min-h-screen flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl p-8 max-w-md w-full">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">🎄 Quiz Master</h1>
          <p className="text-gray-600">Enter your team name to join</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <input 
              type="text" 
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Team Name" 
              required
              maxLength={20}
              className="w-full px-6 py-4 text-xl border-2 border-gray-300 rounded-xl focus:outline-none focus:border-green-500 transition"
            />
          </div>
          
          <button 
            type="submit"
            className="w-full bg-green-600 hover:bg-green-700 active:bg-green-800 text-white font-bold py-4 px-6 rounded-xl text-xl transition shadow-lg touch-manipulation cursor-pointer"
            style={{ WebkitTapHighlightColor: 'transparent' }}
          >
            Join Game 🎮
          </button>
        </form>
      </div>
    </div>
  );
}

export default Join;