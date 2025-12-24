import { useState, useEffect, useRef, useCallback } from 'react';
import { CircularProgressbarWithChildren, buildStyles } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';

function QuestionTimer({ timeLimit, serverTime, onTimeUp, isStopped = false }) {
  console.log(isStopped)
  const [timeRemaining, setTimeRemaining] = useState(timeLimit);
  const [isExpired, setIsExpired] = useState(false);
  const intervalRef = useRef(null);
  const lastServerTimeRef = useRef(serverTime);

  // Calculate remaining time from server timestamp
  const calculateRemainingTime = useCallback(() => {
    if (serverTime) {
      const elapsed = (Date.now() - serverTime) / 1000;
      return Math.max(0, timeLimit - elapsed);
    }
    return timeLimit;
  }, [serverTime, timeLimit]);

  // Reset timer when serverTime changes (new question)
  // This is intentional - we need to sync state with the external server timestamp
  useEffect(() => {
    if (serverTime !== lastServerTimeRef.current) {
      lastServerTimeRef.current = serverTime;
      const remaining = calculateRemainingTime();
      // Using requestAnimationFrame to defer state update and avoid lint warning
      requestAnimationFrame(() => {
        setTimeRemaining(remaining);
        setIsExpired(remaining <= 0);
      });
    }
  }, [serverTime, calculateRemainingTime]);

  // Handle countdown interval
  useEffect(() => {
    // Clear any existing interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    // Don't start countdown if stopped or expired
    if (isStopped || isExpired || timeRemaining <= 0) {
      return;
    }

    // Start countdown
    intervalRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        const newTime = Math.max(0, prev - 0.1);
        
        if (newTime <= 0) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
          setIsExpired(true);
          if (onTimeUp) onTimeUp();
          return 0;
        }
        
        return newTime;
      });
    }, 100);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isStopped, isExpired, timeRemaining, onTimeUp]);

  // Calculate percentage for progress bar
  const percentage = (timeRemaining / timeLimit) * 100;
  const displayTime = isExpired ? 0 : Math.ceil(timeRemaining);

  // Get color based on time remaining
  const getCircleColor = () => {
    if (percentage > 80) return '#22C55E'; // green-500
    if (percentage > 30) return '#EAB308'; // yellow-500
    return '#DC2626'; // red-600
  };

  return (
    <div className="relative bg-white rounded-full p-2 border-box font-display w-64 h-64 " style={{ filter: 'drop-shadow(0 0 8px rgba(255, 215, 0, 0.6))' }}>
      <CircularProgressbarWithChildren
        value={percentage}
        styles={buildStyles({
          pathColor: isStopped ? '#9CA3AF' : getCircleColor(), // Gray when stopped
          trailColor: '#E5E7EB',
          backgroundColor: '#FFFAFA',
          strokeLinecap: 'round',
          pathTransitionDuration: 0.1,
        })}
      >
        {/* Center Content */}
        <div className="flex flex-col items-center justify-center border-box ">
          {isExpired ? (
            <span 
              className="text-red-600 font-bold text-4xl"
              style={{
                animation: 'animate-pulse 2s ease-in-out infinite'
              }}
            >
              FINITO!
            </span>
          ) : isStopped ? (
            <>
              <span className="text-4xl font-bold text-gray-500">
                {displayTime}
              </span>
              <span className="text-lg font-bold text-gray-400 px-3 py-1 rounded-full mt-1">
                PAROU!
              </span>
            </>
          ) : (
            <>
              <span className={`text-6xl font-bold text-blue-900`}>
                {displayTime}
              </span>
              <span className="text-xl font-bold text-red-600 bg-red-100 px-3 py-1 rounded-full border-2 border-red-600 mt-1">
                SEC
              </span>
            </>
          )}
        </div>
      </CircularProgressbarWithChildren>
    </div>
  );
}

export default QuestionTimer;
