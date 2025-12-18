import { useState, useEffect, useRef } from 'react';

/**
 * MediaDisplay - Component to display images or videos with questions
 * 
 * Props:
 * - media: { type: 'image' | 'video', url: string, autoplay?: boolean }
 * - variant: 'tv' | 'mobile' (for sizing)
 * - onVideoEnd: callback when video finishes (optional)
 * - autoPlay: override autoplay setting (optional, defaults to media.autoplay)
 */
function MediaDisplay({ media, variant = 'mobile', onVideoEnd, autoPlay }) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const videoRef = useRef(null);

  useEffect(() => {
    setIsLoading(true);
    setHasError(false);
  }, [media?.url]);

  useEffect(() => {
    if (media?.type === 'video' && videoRef.current) {
      const video = videoRef.current;
      
      // Handle video end event
      const handleEnded = () => {
        if (onVideoEnd) onVideoEnd();
      };

      video.addEventListener('ended', handleEnded);
      
      // Autoplay if specified (prop takes priority over media.autoplay)
      const shouldAutoPlay = autoPlay !== undefined ? autoPlay : media.autoplay;
      if (shouldAutoPlay) {
        video.play().catch(err => {
          console.error('Video autoplay failed:', err);
        });
      }

      return () => {
        video.removeEventListener('ended', handleEnded);
      };
    }
  }, [media, onVideoEnd, autoPlay]);

  if (!media || !media.url) return null;

  const containerClass = variant === 'tv' 
    ? 'max-w-5xl mx-auto' 
    : 'max-w-lg mx-auto';

  const handleLoad = () => {
    setIsLoading(false);
  };

  const handleError = () => {
    setIsLoading(false);
    setHasError(true);
    console.error('Failed to load media:', media.url);
  };

  return (
    <div className={`${containerClass} mb-8`}>
      <div className="relative rounded-2xl overflow-hidden shadow-2xl bg-gray-900">
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-800">
            <div className="text-center">
              <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-500 mx-auto mb-4"></div>
              <p className="text-white text-lg">Loading media...</p>
            </div>
          </div>
        )}

        {hasError && (
          <div className="absolute inset-0 flex items-center justify-center bg-red-900">
            <div className="text-center p-8">
              <p className="text-white text-2xl font-bold mb-2">⚠️ Media Error</p>
              <p className="text-red-200">Failed to load: {media.url}</p>
            </div>
          </div>
        )}

        {media.type === 'image' && (
          <img 
            src={media.url}
            alt="Question media"
            className={`w-full h-auto ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-300`}
            onLoad={handleLoad}
            onError={handleError}
            loading="eager"
          />
        )}

        {media.type === 'video' && (
          <video 
            ref={videoRef}
            src={media.url}
            className={`w-full h-auto ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-300`}
            controls={variant === 'mobile'} // Show controls on mobile, not on TV
            playsInline
            onLoadedData={handleLoad}
            onError={handleError}
            preload="auto"
          >
            <source src={media.url} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
        )}
      </div>

      {/* Media type indicator */}
      <div className="text-center mt-3">
        <span className={`inline-block px-4 py-1 rounded-full text-sm font-bold ${
          media.type === 'video' 
            ? 'bg-purple-600 text-white' 
            : 'bg-blue-600 text-white'
        }`}>
          {media.type === 'video' ? '🎥 Video' : '📷 Image'}
        </span>
      </div>
    </div>
  );
}

export default MediaDisplay;

