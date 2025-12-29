import { useState, useEffect } from 'react';

/**
 * Hook for Red Button Round logic
 * Handles buzz-in mechanics and answer submission
 */
export function useRedButtonRound({ socket, currentRound, myTeamId, setScreen }) {
  const [hasBuzzed, setHasBuzzed] = useState(false);
  const [buzzedTeam, setBuzzedTeam] = useState(null);

  // Reset buzz state when round changes
  useEffect(() => {
    if (currentRound !== 'redButton') {
      setHasBuzzed(false);
      setBuzzedTeam(null);
    }
  }, [currentRound]);

  // Handle question:new event
  useEffect(() => {
    if (!socket || currentRound !== 'redButton') return;

    const handleQuestionNew = () => {
      setHasBuzzed(false);
      setBuzzedTeam(null);
    };

    socket.on('question:new', handleQuestionNew);
    return () => socket.off('question:new', handleQuestionNew);
  }, [socket, currentRound]);

  // Handle player:buzzed event
  useEffect(() => {
    if (!socket || currentRound !== 'redButton') return;

    const handlePlayerBuzzed = (data) => {
      setBuzzedTeam(data);
      if (data.teamId === myTeamId) {
        setHasBuzzed(true);
        setScreen('textAnswer');
      }
    };

    socket.on('player:buzzed', handlePlayerBuzzed);
    return () => socket.off('player:buzzed', handlePlayerBuzzed);
  }, [socket, currentRound, myTeamId, setScreen]);

  // Handle buzz:rejected event
  useEffect(() => {
    if (!socket || currentRound !== 'redButton') return;

    const handleBuzzRejected = () => {
      setHasBuzzed(false);
    };

    socket.on('buzz:rejected', handleBuzzRejected);
    return () => socket.off('buzz:rejected', handleBuzzRejected);
  }, [socket, currentRound]);

  const handleBuzzIn = () => {
    if (hasBuzzed || !socket) return;
    socket.emit('player:buzzIn');
  };

  const handleBuzzAnswer = (answerIndex) => {
    if (!socket) return;
    socket.emit('player:buzzAnswer', answerIndex);
  };

  return {
    hasBuzzed,
    buzzedTeam,
    handleBuzzIn,
    handleBuzzAnswer
  };
}

