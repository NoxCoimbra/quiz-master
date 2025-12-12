import { useState, useEffect, useRef } from 'react';

function QuestionTimer({ timeLimit, serverTime, onTimeUp }) {
  const [timeRemaining, setTimeRemaining] = useState(timeLimit);
  const [isExpired, setIsExpired] = useState(false);
  const intervalRef = useRef(null);

  useEffect(() => {
    // Calculate initial time remaining based on server timestamp
    if (serverTime) {
      const elapsed = (Date.now() - serverTime) / 1000;
      const remaining = Math.max(0, timeLimit - elapsed);
      setTimeRemaining(remaining);
      
      if (remaining <= 0) {
        setIsExpired(true);
        if (onTimeUp) onTimeUp();
        return;
      }
    } else {
      setTimeRemaining(timeLimit);
    }

    setIsExpired(false);

    // Start countdown
    intervalRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        const newTime = Math.max(0, prev - 0.1);
        
        if (newTime <= 0) {
          clearInterval(intervalRef.current);
          setIsExpired(true);
          if (onTimeUp) onTimeUp();
          return 0;
        }
        
        return newTime;
      });
    }, 100); // Update every 100ms for smooth animation

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [timeLimit, serverTime, onTimeUp]);

  // Calculate percentage for progress bar
  const percentage = (timeRemaining / timeLimit) * 100;
  
  // Color based on time remaining
  const getColor = () => {
    if (percentage > 60) return 'bg-green-500';
    if (percentage > 30) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getTextColor = () => {
    if (percentage > 60) return 'text-green-600';
    if (percentage > 30) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="w-full">
      {/* Timer Display */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-gray-600">Time Remaining</span>
        <span className={`text-2xl font-bold ${getTextColor()} ${isExpired ? 'animate-pulse' : ''}`}>
          {isExpired ? '⏰ TIME UP!' : `${Math.ceil(timeRemaining)}s`}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-4 bg-gray-200 rounded-full overflow-hidden shadow-inner">
        <div
          className={`h-full ${getColor()} transition-all duration-100 ease-linear ${
            percentage < 10 ? 'animate-pulse' : ''
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      {/* Visual Warning */}
      {percentage < 30 && !isExpired && (
        <div className="text-center mt-2 text-red-600 font-semibold animate-pulse">
          ⚠️ Hurry up!
        </div>
      )}
    </div>
  );
}

export default QuestionTimer;

