import { useState, useEffect } from 'react';

/**
 * Hook for Decreasing Round (Final Countdown) logic
 * Handles life points, elimination, and round-specific state
 */
export function useDecreasingRound({ socket, myTeamId, currentRound, isEliminated, setIsEliminated, setScreen }) {
  const [lifePoints, setLifePoints] = useState(null);
  const [decreasingPoints, setDecreasingPoints] = useState(null);
  const [alivePlayers, setAlivePlayers] = useState([]);

  // Handle question:new event
  useEffect(() => {
    if (!socket || currentRound !== 'decreasing') return;

    const handleQuestionNew = (data) => {
      if (data.roundType === 'decreasing') {
        const myLife = data.lifePoints?.[myTeamId] || 0;
        setLifePoints(myLife);
        setDecreasingPoints(myLife);
        setAlivePlayers(data.alivePlayers || 0);
        
        if (myLife <= 0 || isEliminated) {
          setScreen('eliminated');
        }
      }
    };

    socket.on('question:new', handleQuestionNew);
    return () => socket.off('question:new', handleQuestionNew);
  }, [socket, currentRound, myTeamId, isEliminated, setScreen]);

  // Handle decreasing:lifePoints event
  useEffect(() => {
    if (!socket || currentRound !== 'decreasing') return;

    const handleLifePoints = (data) => {
      setLifePoints(data.lifePoints);
      setIsEliminated(data.isEliminated);
      if (data.isEliminated) {
        setScreen('eliminated');
      }
    };

    socket.on('decreasing:lifePoints', handleLifePoints);
    return () => socket.off('decreasing:lifePoints', handleLifePoints);
  }, [socket, currentRound, setIsEliminated, setScreen]);

  // Handle decreasing:results event
  useEffect(() => {
    if (!socket || currentRound !== 'decreasing') return;

    const handleResults = (data) => {
      const myResult = data.results.find(r => r.teamId === myTeamId);
      if (myResult) {
        setLifePoints(myResult.newLife);
        setDecreasingPoints(myResult.newLife);
        setIsEliminated(myResult.eliminated);
        setAlivePlayers(data.alivePlayers);
        
        if (myResult.eliminated) {
          setScreen('eliminated');
        } else {
          setScreen('feedback');
        }
      }
    };

    socket.on('decreasing:results', handleResults);
    return () => socket.off('decreasing:results', handleResults);
  }, [socket, currentRound, myTeamId, setIsEliminated, setScreen]);

  // Handle decreasing:winner event
  useEffect(() => {
    if (!socket || currentRound !== 'decreasing') return;

    const handleWinner = () => {
      setScreen('decreasingComplete');
    };

    socket.on('decreasing:winner', handleWinner);
    return () => socket.off('decreasing:winner', handleWinner);
  }, [socket, currentRound, setScreen]);

  return {
    lifePoints,
    decreasingPoints,
    alivePlayers,
    setLifePoints,
    setDecreasingPoints
  };
}

