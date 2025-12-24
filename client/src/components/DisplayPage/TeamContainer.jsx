import { Check } from 'lucide-react';
import { X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { BUZZER_CONFIG } from '../../utils/constants';

const TeamContainer = ({team, showAnswer, startScreen = false, awaitScreen = false, correctAnswer = null, questionPoints = 0, isInRound = false, currentRound = null, questionItems = null, correctOrder = null}) => {
  const [displayedPoints, setDisplayedPoints] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  
  console.log(currentRound)
  console.log(team)
  console.log(showAnswer)
  console.log(team.currentAnswer)
  console.log(correctAnswer)
  console.log(questionPoints)
    // For ordering round: check if currentAnswer is a valid array
  const hasAnswered = currentRound === 'ordering' 
    ? (Array.isArray(team.currentAnswer) && team.currentAnswer.length > 0)
    : (team.currentAnswer !== null && team.currentAnswer !== undefined);


  
  // Animate points when they change (positive or negative)
  useEffect(() => {
    if (questionPoints !== displayedPoints) {
      setIsAnimating(true);
      const duration = 500;
      const steps = 20;
      const difference = questionPoints - displayedPoints;
      const increment = difference / steps;
      const stepTime = duration / steps;
      
      let current = displayedPoints;
      let step = 0;
      
      const timer = setInterval(() => {
        step++;
        current += increment;
        if (difference > 0) {
          setDisplayedPoints(Math.min(Math.round(current), questionPoints));
        } else {
          setDisplayedPoints(Math.max(Math.round(current), questionPoints));
        }
        
        if (step >= steps) {
          setDisplayedPoints(questionPoints);
          setIsAnimating(false);
          clearInterval(timer);
        }
      }, stepTime);
      
      return () => clearInterval(timer);
    } else if (questionPoints === 0 && displayedPoints !== 0) {
      setDisplayedPoints(0);
    }
  }, [questionPoints, displayedPoints]);
  
  const answerColors = {
    0: 'bg-blue-500 text-white border-blue-400',
    1: 'bg-orange-500 text-white border-orange-400',
    2: 'bg-green-500 text-white border-green-400',
    3: 'bg-yellow-500 text-white border-yellow-400'
  };
  
  // For ordering round: check if the order is correct
  // Compare arrays element by element to ensure they match
  const isOrderingCorrect = () => {
    if (currentRound !== 'ordering' || !correctOrder || !Array.isArray(team.currentAnswer)) {
      return false;
    }
    if (team.currentAnswer.length !== correctOrder.length) {
      return false;
    }
    // Compare each element
    for (let i = 0; i < correctOrder.length; i++) {
      if (team.currentAnswer[i] !== correctOrder[i]) {
        return false;
      }
    }
    return true;
  };
  
  const orderingIsCorrect = isOrderingCorrect();
  
  let boxClasses = 'flex flex-col items-center rounded-xl p-10 border-2 transition-all duration-300  font-body relative ';

  if (currentRound === 'ordering') {
    // Ordering round: green if fully correct, red if not
    if (showAnswer && hasAnswered) {
      if (orderingIsCorrect) {
        boxClasses += 'border-green-400 border-4 bg-white ';
      } else {
        boxClasses += 'border-red-400 border-4 bg-white ';
      }
    } else if (hasAnswered) {
      boxClasses += ' bg-white backdrop-blur-md border-green-400/50 border-2 min-w-64';
    } else {
      boxClasses += ' bg-black/40 backdrop-blur-md border-black/50 min-w-64';
    }
  } else {
    // Other rounds: existing logic
    if (correctAnswer === team.currentAnswer && showAnswer && hasAnswered) {
      boxClasses += 'border-green-400 border-4 bg-white ';
    } else if (correctAnswer !== team.currentAnswer && showAnswer && hasAnswered) {
      boxClasses += 'border-red-400 border-4 bg-white ';
    }
    else if (startScreen) {
      boxClasses += ' bg-white border-black min-w-64';
    }
    else if (awaitScreen) {
      boxClasses += ' bg-white border-black min-w-64';
    }
    else if (showAnswer && hasAnswered) {
      boxClasses += `bg-white min-w-64`;
    } else if (hasAnswered) {
      boxClasses += ' bg-white backdrop-blur-md border-green-400/50 border-2 min-w-64';
    } else {
      boxClasses += ' bg-black/40 backdrop-blur-md border-black/50 min-w-64';
    }
  }
    
  // Determine if we should show points
  const shouldShowPoints = isInRound && showAnswer && hasAnswered && (
    currentRound === 'redButton' ? questionPoints !== 0 : 
    currentRound === 'lifestealer' ? questionPoints !== 0 : // Show both positive and negative for lifestealer
    questionPoints > 0
  );
    
  return (
    <div 
      key={team.id} 
      className={boxClasses}
    >
      {team.image ? (
        <img 
          src={team.image} 
          alt={team.name}
          className="w-36 h-36 rounded-full object-cover border-2 border-black mb-2"
        />
      ) : (
        <div className="w-36 h-36 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 border-2 border-black flex items-center justify-center text-white text-2xl font-bold mb-2">
          {team.name.charAt(0).toUpperCase()}
        </div>
      )}
      <p className="text-xl font-bold text-black text-center w-full truncate">
        {team.name}
      </p>
      
      {!startScreen && (
        <div className="mt-2">
          {shouldShowPoints ? (
            <p className={`text-2xl font-black ${isAnimating ? 'scale-125' : ''} ${questionPoints > 0 ? 'text-green-600' : questionPoints < 0 ? 'text-red-600' : ''} transition-all duration-150`}>
              {questionPoints > 0 ? '+' : ''}{displayedPoints}
            </p>
          ) : !isInRound ? (
            <p className="text-2xl font-bold text-purple-700">
              {team.score} pts
            </p>
          ) : null}
        </div>
      )}
      
      {hasAnswered && !showAnswer && !startScreen && (
        <p className="text-lg text-purple-500 mt-1 font-semibold">Respondido</p>
      )}
      
      {/* Ordering round: Show order list when answer is revealed */}
      {currentRound === 'ordering' && showAnswer && hasAnswered && !startScreen && (
        <div className="absolute top-4 right-4 flex flex-col gap-1 max-w-[200px]">
          {team.currentAnswer.map((itemIndex) => {
            const colorClass = BUZZER_CONFIG[itemIndex % BUZZER_CONFIG.length].backgroundColor;
            return (
              <div key={itemIndex} className={`${colorClass} text-xs font-bold px-2 py-1 rounded border border-gray-400 text-black truncate`}>
                {BUZZER_CONFIG[itemIndex % BUZZER_CONFIG.length].label}
              </div>
            );
          })}
        </div>
      )}
      
      {/* Other rounds: Show answer color badge */}
      {currentRound !== 'ordering' && hasAnswered && showAnswer && !startScreen && (
        <span className={`text-xl font-bold mt-1 ${answerColors[team.currentAnswer]} absolute top-4 right-4 w-10 h-10 rounded-lg`}>
        </span>
      )}

      {/* Check/Cross indicators */}
      {currentRound === 'ordering' && showAnswer && hasAnswered && (
        <>
          {orderingIsCorrect && (
            <span className="text-lg text-green-500 mt-1 font-semibold h-full absolute top-0 right-0 w-full z-10 bg-white/40"><Check className="text-green-500 w-full h-full "/></span>
          )}
          {!orderingIsCorrect && (
            <span className="text-lg text-red-500 mt-1 font-semibold h-full absolute top-0 right-0 w-full z-10 bg-white/40"><X className="text-red-500 w-full h-full "/></span>
          )}
        </>
      )}
      
      {currentRound !== 'ordering' && correctAnswer === team.currentAnswer && showAnswer && hasAnswered && (
        <span className="text-lg text-green-500 mt-1 font-semibold h-full absolute top-0 right-0 w-full z-10 bg-white/40"><Check className="text-green-500 w-full h-full "/></span>
      )}
      {currentRound !== 'ordering' && correctAnswer !== team.currentAnswer && showAnswer && hasAnswered && (
        <span className="text-lg text-red-500  font-semibold h-full absolute top-0 right-0 w-full z-10 bg-white/40"><X className="text-red-500 w-full h-full "/></span>
      )}
    </div>
  );
}

export default TeamContainer;