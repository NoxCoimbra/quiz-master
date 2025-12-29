import { useState, useEffect } from 'react';

/**
 * Hook for Ordering Round logic
 * Handles ordering items and position tracking
 */
export function useOrderingRound({ socket, currentRound, currentRoundRef }) {
  const [orderingItems, setOrderingItems] = useState([]);
  const [correctPositions, setCorrectPositions] = useState(null);
  const [totalPositions, setTotalPositions] = useState(null);

  // Handle question:new event
  useEffect(() => {
    if (!socket || currentRound !== 'ordering') return;

    const handleQuestionNew = (data) => {
      if (data.roundType === 'ordering') {
        const items = data.originalItems || data.question?.answers || [];
        setOrderingItems(items);
        setCorrectPositions(null);
        setTotalPositions(null);
      }
    };

    socket.on('question:new', handleQuestionNew);
    return () => socket.off('question:new', handleQuestionNew);
  }, [socket, currentRound]);

  // Handle answer:received event
  useEffect(() => {
    if (!socket || currentRound !== 'ordering') return;

    const handleAnswerReceived = (data) => {
      if (currentRoundRef.current === 'ordering') {
        setCorrectPositions(data.correctPositions || null);
        setTotalPositions(data.totalPositions || null);
      }
    };

    socket.on('answer:received', handleAnswerReceived);
    return () => socket.off('answer:received', handleAnswerReceived);
  }, [socket, currentRound, currentRoundRef]);

  return {
    orderingItems,
    correctPositions,
    totalPositions
  };
}

