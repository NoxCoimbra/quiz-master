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

  const compressImage = (file, maxWidth = 200, maxHeight = 200, quality = 0.8) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          // Calculate new dimensions
          if (width > height) {
            if (width > maxWidth) {
              height = (height * maxWidth) / width;
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = (width * maxHeight) / height;
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          // Convert to base64 with compression
          const compressedBase64 = canvas.toDataURL('image/jpeg', quality);
          resolve(compressedBase64);
        };
        img.onerror = reject;
      };
      reader.onerror = reject;
    });
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (file) {
      // Validate file size (max 2MB)
      if (file.size > 2 * 1024 * 1024) {
        alert('Image size must be less than 2MB');
        return;
      }

      try {
        // Compress image before converting to base64
        const compressedBase64 = await compressImage(file);
        setImagePreview(compressedBase64);
        setSelectedImage(compressedBase64);
      } catch (error) {
        console.error('Error compressing image:', error);
        alert('Error processing image. Please try again.');
        // Fallback to original if compression fails
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64String = reader.result;
          setImagePreview(base64String);
          setSelectedImage(base64String);
        };
        reader.readAsDataURL(file);
      }
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!playerName.trim() || !socket || isJoining) return;
    
    setIsJoining(true);
    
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
        
    // Check image size before sending
    const imageSize = selectedImage ? selectedImage.length : 0;
    const imageSizeKB = (imageSize / 1024).toFixed(2);
    console.log(`Image size: ${imageSizeKB} KB`);
    
    // Emit join event with image data
    try {
      socket.emit('player:join', {
        teamName: playerName.trim(),
        image: selectedImage
      });
    } catch (error) {
      console.error('Error emitting player:join:', error);
      alert('Error joining game. The image may be too large. Please try with a smaller image.');
      setIsJoining(false);
      return;
    }
    
    // Timeout in case server doesn't respond
    let timeout;
    let handleJoinedRef;
    let handleErrorRef;
    
    // Cleanup function
    const cleanup = () => {
      if (timeout) clearTimeout(timeout);
      setIsJoining(false);
      if (handleErrorRef) socket.off('error', handleErrorRef);
      if (handleJoinedRef) socket.off('game:joined', handleJoinedRef);
    };
    
    // Wait for confirmation from server
    handleJoinedRef = (data) => {
      cleanup();
      // Save complete player state
      const playerState = {
        teamId: data.teamId,
        teamName: playerName.trim(), // Use the name we just entered
        score: data.score || 0,
        joined: true
      };

      localStorage.setItem('playerGameState', JSON.stringify(playerState));
      
      // Navigate to play page
      navigate('/play');
    };
    
    // Add error listener
    handleErrorRef = (error) => {
      console.error('Socket error:', error);
      cleanup();
      alert('Connection error. Please try again.');
    };
    
    socket.on('error', handleErrorRef);
    socket.on('game:joined', handleJoinedRef);
    
    // Set timeout after handlers are registered
    timeout = setTimeout(() => {
      if (isJoining) {
        console.error('Join timeout - server did not respond');
        alert('Server did not respond. Please try again.');
        cleanup();
      }
    }, 10000); // Increased to 10 seconds for large images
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
              className="flex flex-col items-center justify-center w-full px-6 py-4 text-xl border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-green-500 hover:bg-green-50 active:bg-green-100 transition-colors touch-manipulation"
              style={{ WebkitTapHighlightColor: 'transparent' }}
            >
              {imagePreview ? (
                <div className="flex flex-col items-center space-y-2 pointer-events-none">
                  <img 
                    src={imagePreview} 
                    alt="Preview" 
                    className="w-20 h-20 rounded-full object-cover border-2 border-green-500 pointer-events-none"
                    draggable="false"
                  />
                  <span className="text-sm text-gray-600 pointer-events-none">Click to change image</span>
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