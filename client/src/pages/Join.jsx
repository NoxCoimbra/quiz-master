import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../hooks/useSocket';
import BuzzButton from '../components/PlayPage/BuzzButton';
import text_logo from '../assets/family_buzz.png';

function Join() {
  const [playerName, setPlayerName] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const navigate = useNavigate();
  const { socket } = useSocket();

  // Check if user already has valid session
  useEffect(() => {
    const savedState = localStorage.getItem('playerGameState');
    if (savedState) {
      try {
        const state = JSON.parse(savedState);
        if (state.joined && state.teamName) {
          navigate('/play');
        }
      } catch (e) {
        console.error('Failed to parse saved state:', e);
        localStorage.removeItem('playerGameState');
        localStorage.removeItem('playerName');
      }
    }
  }, [navigate]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      // Validate file size (max 2MB)
      if (file.size > 2 * 1024 * 1024) {
        alert('Image size must be less than 2MB');
        return;
      }

      // Convert to base64 for preview and storage
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result;
        setImagePreview(base64String);
        setSelectedImage(base64String);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!playerName.trim() || !socket || isJoining) return;
    
    setIsJoining(true);
    
    // Check if there's existing data with a DIFFERENT team name
    const savedState = localStorage.getItem('playerGameState');
    if (savedState) {
      try {
        const state = JSON.parse(savedState);
        if (state.teamName && state.teamName !== playerName.trim()) {
          // Different team name - clear old data
          localStorage.removeItem('playerGameState');
          localStorage.removeItem('playerName');
          console.log('🗑️ Cleared old team data - joining with new name');
        }
      } catch (error) {
        console.error('Failed to parse saved state:', error);
        localStorage.removeItem('playerGameState');
        localStorage.removeItem('playerName');
      }
    }
    
    // Store name locally
    localStorage.setItem('playerName', playerName.trim());
    
    // Emit join event with image data
    socket.emit('player:join', {
      teamName: playerName.trim(),
      image: selectedImage
    });
    
    // Wait for confirmation from server
    const handleJoined = (data) => {
      // Save complete player state
      const playerState = {
        teamId: data.teamId,
        teamName: playerName.trim(), // Use the name we just entered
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
        setIsJoining(false);
      }
    }, 5000);
  };

  return (
    <div className="h-screen-dynamic flex flex-col items-center justify-center gap-8 my-6">
      <div className="flex flex-col items-center justify-between gap-2 w-11/12 mx-auto h-8/12">
        <img src={text_logo} alt="Quiz Master" className="w-2/3 object-contain" />
        <form onSubmit={handleSubmit} className="space-y-6 w-full">
          <div className="space-y-2">
            <input
              type="file"
              id="avatar-upload"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <label
              htmlFor="avatar-upload"
              className="flex flex-col items-center justify-center w-full px-6 py-4 text-xl border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-green-500 hover:bg-green-50 transition-colors"
            >
              {imagePreview ? (
                <div className="flex flex-col items-center space-y-2">
                  <img 
                    src={imagePreview} 
                    alt="Preview" 
                    className="w-20 h-20 rounded-full object-cover border-2 border-green-500"
                  />
                  <span className="text-sm text-gray-600">Click to change image</span>
                </div>
              ) : (
                <div className="flex flex-col items-center space-y-2">
                  <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span className="text-gray-600">Upload Team Avatar</span>
                  <span className="text-sm text-gray-400">(Optional)</span>
                </div>
              )}
            </label>
          </div>
          <input 
            type="text" 
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="Team Name" 
            required
            maxLength={20}
            className="w-full px-6 py-4 text-xl border-2 border-gray-300 rounded-xl focus:outline-none focus:border-green-500 transition"
          />
          <button 
            type="submit"
            className="w-full bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold py-4 px-6 rounded-xl text-xl transition shadow-lg touch-manipulation cursor-pointer"
            style={{ WebkitTapHighlightColor: 'transparent' }}
          >
            Join Game 
          </button>
        </form>
      </div>
    </div>
  );
}

export default Join;