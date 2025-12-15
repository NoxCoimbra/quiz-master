import { useState, useEffect, useRef } from 'react';
import { CircularProgressbarWithChildren, buildStyles } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';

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
          pathColor: getCircleColor(),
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
              TIME&nbsp;UP!
            </span>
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

