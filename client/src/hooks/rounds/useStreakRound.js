import { useState, useEffect } from 'react';

/**
 * Hook for Streak Round logic
 * Handles streak count, questions remaining, and streak status
 */
export function useStreakRound({ socket, currentRound, currentRoundRef, setScreen, hasAnsweredRef, setSelectedAnswer, setIsCorrect, setPoints }) {
  const [streakCount, setStreakCount] = useState(0);
  const [questionsRemaining, setQuestionsRemaining] = useState(0);
  const [streakBroken, setStreakBroken] = useState(false);
  const [totalCorrect, setTotalCorrect] = useState(0);

  // Handle question:new event
  useEffect(() => {
    if (!socket || currentRound !== 'streak') return;

    const handleQuestionNew = (data) => {
      if (data.roundType === 'streak') {
        setStreakCount(data.streak || 0);
        setQuestionsRemaining(data.totalQuestions - data.questionNumber);
        setTotalCorrect(data.correctAnswers || 0);
        setStreakBroken(false);
      }
    };

    socket.on('question:new', handleQuestionNew);
    return () => socket.off('question:new', handleQuestionNew);
  }, [socket, currentRound]);

  // Handle answer:received event
  useEffect(() => {
    if (!socket || currentRound !== 'streak') return;

    const handleAnswerReceived = (data) => {
      if (currentRoundRef.current === 'streak') {
        setStreakCount(data.streak || 0);
        setStreakBroken(data.streakBroken || false);
        setTotalCorrect(data.correctAnswers || 0);
        setQuestionsRemaining(data.questionsRemaining || 0);
        
        // Streak round: Show feedback immediately
        setScreen('feedback');
        setTimeout(() => setScreen('waiting'), 2000);
      }
    };

    socket.on('answer:received', handleAnswerReceived);
    return () => socket.off('answer:received', handleAnswerReceived);
  }, [socket, currentRound, currentRoundRef, setScreen]);

  // Handle answer:reveal event
  useEffect(() => {
    if (!socket || currentRound !== 'streak') return;

    const handleAnswerReveal = () => {
      if (currentRoundRef.current === 'streak') {
        if (!hasAnsweredRef.current) {
          setSelectedAnswer('skip');
          setIsCorrect(false);
          setPoints(0);
        }
        setScreen('feedback');
      }
    };

    socket.on('answer:reveal', handleAnswerReveal);
    return () => socket.off('answer:reveal', handleAnswerReveal);
  }, [socket, currentRound, currentRoundRef, hasAnsweredRef, setSelectedAnswer, setIsCorrect, setPoints, setScreen]);

  // Handle streak:complete event
  useEffect(() => {
    if (!socket || currentRound !== 'streak') return;

    const handleStreakComplete = () => {
      setScreen('streakComplete');
    };

    socket.on('streak:complete', handleStreakComplete);
    return () => socket.off('streak:complete', handleStreakComplete);
  }, [socket, currentRound, setScreen]);

  return {
    streakCount,
    questionsRemaining,
    streakBroken,
    totalCorrect
  };
}

