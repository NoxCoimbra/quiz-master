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
// ganhou sozinho. Quem dança sai de standingsMoods; isto é o que fazem os outros.
export function playerMood(status, finale) {
  if (finale) return finale === 'winner' && status === 'focus' ? 'dance' : 'clap';
  return BY_STATUS[status] || 'idle';
}

// Quem vai em primeiro: todos os empatados no topo, ninguém se está tudo a zero.
export function leadersOf(scores) {
  const top = Math.max(0, ...Object.values(scores));
  return top > 0 ? Object.keys(scores).filter((id) => scores[id] === top) : [];
}

// Humores na classificação e na vitória: SÓ o primeiro lugar dança.
//   scores    { teamId: pontos } como estão à vista neste momento
//   gains     { teamId: pontos ganhos agora } (opcional): quem ganhou festeja um instante,
//             quem perdeu encolhe-se
//   champion  vencedor declarado pelo servidor (na final podem acabar todos a zero)
// O último classificado amua, os restantes batem palmas a quem vai à frente.
export function standingsMoods({ scores, gains = null, champion = null }) {
  const leaders = champion ? [champion] : leadersOf(scores);
  const last = Math.min(...Object.values(scores));
  const spread = leaders.length > 0 && Object.keys(scores).length > 2;
  return Object.fromEntries(
    Object.keys(scores).map((id) => {
      if (leaders.includes(id)) return [id, 'dance'];
      if (gains) return [id, gains[id] > 0 ? 'correct' : gains[id] < 0 ? 'wrong' : leaders.length ? 'clap' : 'idle'];
      if (spread && !champion && scores[id] === last) return [id, 'lose'];
      return [id, leaders.length ? 'clap' : 'idle'];
    })
  );
}
