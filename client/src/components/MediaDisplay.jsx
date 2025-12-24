import { useState, useEffect, useRef } from 'react';

function MediaDisplay({ media, variant = 'mobile', onVideoEnd, autoPlay }) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const videoRef = useRef(null);

  useEffect(() => {
    setIsLoading(true);
    setHasError(false);
  }, [media?.url]);

  // Detect video MIME type from file extension
  const getVideoType = (url) => {
    if (!url) return 'video/mp4';
    const extension = url.split('.').pop()?.toLowerCase();
    switch (extension) {
      case 'mp4':
        return 'video/mp4';
      case 'mov':
        return 'video/quicktime';
      case 'webm':
        return 'video/webm';
      case 'ogg':
        return 'video/ogg';
      default:
        return 'video/mp4';
    }
  };

  useEffect(() => {
    if (media?.type === 'video' && videoRef.current) {
      const video = videoRef.current;
      
      const handleEnded = () => {
        if (onVideoEnd) onVideoEnd();
      };

      video.addEventListener('ended', handleEnded);
      
      // Autoplay if specified (prop takes priority over media.autoplay)
      const shouldAutoPlay = autoPlay !== undefined ? autoPlay : media.autoplay;
      if (shouldAutoPlay) {
        // Try to play - browsers require muted for autoplay in many cases
        const playPromise = video.play();
        if (playPromise !== undefined) {
          playPromise.catch(err => {
            console.error('Video autoplay failed:', err);
            // If autoplay fails, try with muted
            video.muted = true;
            video.play().catch(err2 => {
              console.error('Video autoplay with muted also failed:', err2);
            });
          });
        }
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

  const shouldAutoPlay = autoPlay !== undefined ? autoPlay : media.autoplay;

  return (
    <div className={`${containerClass} mb-8 object-contain w-fit w-full h-full `}>
      <div className="relative rounded-2xl overflow-hidden shadow-2xl bg-gray-900 w-full h-full">
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-800 z-10">
            <div className="text-center">
              <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-500 mx-auto mb-4"></div>
              <p className="text-white text-lg">Loading media...</p>
            </div>
          </div>
        )}

        {hasError && (
          <div className="absolute inset-0 flex items-center justify-center bg-red-900 z-10">
            <div className="text-center p-8">
              <p className="text-white text-2xl font-bold mb-2">⚠️ Media Error</p>
              <p className="text-red-200">Failed to load: {media.url}</p>
              <p className="text-red-300 text-sm mt-2">Note: .mov files may not be supported in all browsers. Consider converting to .mp4</p>
            </div>
          </div>
        )}

        {media.type === 'image' && (
          <img 
            src={media.url}
            alt="Question media"
            className={`w-full max-h-[30rem] ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-300 my-auto`}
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
            muted={shouldAutoPlay} // Muted is often required for autoplay
            onLoadedData={handleLoad}
            onError={handleError}
            preload="auto"
            autoPlay={shouldAutoPlay}
          >
            <source src={media.url} type={getVideoType(media.url)} />
            Your browser does not support the video tag.
          </video>
        )}
      </div>
    </div>
  );
}

export default MediaDisplay;