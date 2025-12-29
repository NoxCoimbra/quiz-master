import { useState, useEffect } from 'react';

/**
 * Hook for Memory Round logic
 * Handles sequence display, media, and question state
 */
export function useMemoryRound({ socket, currentRound }) {
  const [memoryQuestion, setMemoryQuestion] = useState('');
  const [memoryMedia, setMemoryMedia] = useState(null);
  const [memorySequenceComplete, setMemorySequenceComplete] = useState(false);

  // Handle question:new event
  useEffect(() => {
    if (!socket || currentRound !== 'memory') return;

    const handleQuestionNew = (data) => {
      if (data.roundType === 'memory') {
        setMemoryMedia(data.media || null);
        setMemoryQuestion(data.question || '');
        setMemorySequenceComplete(false);
      }
    };

    socket.on('question:new', handleQuestionNew);
    return () => socket.off('question:new', handleQuestionNew);
  }, [socket, currentRound]);

  // Handle memory:questionReady event
  useEffect(() => {
    if (!socket || currentRound !== 'memory') return;

    const handleQuestionReady = () => {
      setMemorySequenceComplete(true);
    };

    socket.on('memory:questionReady', handleQuestionReady);
    return () => socket.off('memory:questionReady', handleQuestionReady);
  }, [socket, currentRound]);

  return {
    memoryQuestion,
    memoryMedia,
    memorySequenceComplete
  };
}

