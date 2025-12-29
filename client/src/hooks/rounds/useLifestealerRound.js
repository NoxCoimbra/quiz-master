import { useState, useEffect, useRef } from 'react';

/**
 * Hook for Life-Stealer Round logic
 * Handles steal mechanics, team selection, and round-specific state
 */
export function useLifestealerRound({ socket, myTeamId, currentRound, currentRoundRef }) {
  const [canStealPoints, setCanStealPoints] = useState(false);
  const [availableTeams, setAvailableTeams] = useState([]);
  const [hasSelectedSteal, setHasSelectedSteal] = useState(false);
  const canStealPointsRef = useRef(false);

  // Reset steal state when round changes
  useEffect(() => {
    if (currentRound !== 'lifestealer') {
      setCanStealPoints(false);
      setAvailableTeams([]);
      setHasSelectedSteal(false);
      canStealPointsRef.current = false;
    }
  }, [currentRound]);

  // Handle question:new event
  useEffect(() => {
    if (!socket || currentRound !== 'lifestealer') return;

    const handleQuestionNew = (data) => {
      if (data.roundType === 'lifestealer') {
        setCanStealPoints(false);
        setAvailableTeams([]);
        setHasSelectedSteal(false);
        canStealPointsRef.current = false;
      }
    };

    socket.on('question:new', handleQuestionNew);
    return () => socket.off('question:new', handleQuestionNew);
  }, [socket, currentRound]);

  // Handle teams:list event
  useEffect(() => {
    if (!socket || currentRound !== 'lifestealer') return;

    const handleTeamsList = (teams) => {
      setAvailableTeams(teams.filter(t => t.id !== myTeamId));
    };

    socket.on('teams:list', handleTeamsList);
    return () => socket.off('teams:list', handleTeamsList);
  }, [socket, currentRound, myTeamId]);

  // Handle answer:received - check if can steal
  useEffect(() => {
    if (!socket || currentRound !== 'lifestealer') return;

    const handleAnswerReceived = (data) => {
      if (currentRoundRef.current === 'lifestealer' && data.canSteal) {
        setCanStealPoints(true);
        canStealPointsRef.current = true;
        socket.emit('request:teams');
      }
    };

    socket.on('answer:received', handleAnswerReceived);
    return () => socket.off('answer:received', handleAnswerReceived);
  }, [socket, currentRound, currentRoundRef]);

  // Handle steal:complete event
  useEffect(() => {
    if (!socket || currentRound !== 'lifestealer') return;

    const handleStealComplete = () => {
      if (canStealPointsRef.current) {
        setCanStealPoints(false);
        setHasSelectedSteal(false);
        canStealPointsRef.current = false;
      }
    };

    socket.on('steal:complete', handleStealComplete);
    return () => socket.off('steal:complete', handleStealComplete);
  }, [socket, currentRound]);

  const handleStealPoints = (victimTeamId) => {
    if (!socket || !canStealPoints || hasSelectedSteal) return;
    setHasSelectedSteal(true);
    socket.emit('player:stealPoints', victimTeamId);
  };

  return {
    canStealPoints,
    availableTeams,
    hasSelectedSteal,
    canStealPointsRef,
    handleStealPoints
  };
}

