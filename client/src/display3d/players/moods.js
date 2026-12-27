// Estado do pódio (useShowDirector) → humor da personagem.
const BY_STATUS = {
  answered: 'answered',
  queued: 'answered',
  buzzed: 'buzz',
  correct: 'correct',
  wrong: 'wrong',
  missed: 'wrong',
  locked: 'lose',
  out: 'lose',
};

// finale (só no ecrã de vitória): 'winner' = a equipa em foco ganhou; 'draw' = ninguém
// ganhou sozinho e dançam todos
export function playerMood(status, finale) {
  if (finale) return finale === 'draw' || status === 'focus' ? 'win' : 'lose';
  return BY_STATUS[status] || 'idle';
}
