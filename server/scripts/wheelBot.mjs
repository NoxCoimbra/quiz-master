// Jogadores simulados da Roleta da Sorte: o que faz uma equipa num passo de um
// desafio (fase 'challenge'). Partilhado por show.mjs, smoke.mjs e fullgame.mjs.
const oneOf = (list) => list[Math.floor(Math.random() * list.length)];

// { kind, value } a enviar em player:pick, ou null se não há nada a fazer.
export function wheelMove(data, teamId) {
  if (!data.voterIds?.includes(teamId)) return null;
  switch (data.step) {
    case 'rival':
    case 'bet':
    case 'finger':
      return { kind: 'challenge', value: oneOf(data.candidates) };
    case 'theme':
    case 'mind':
      return { kind: 'vote', value: Math.floor(Math.random() * data.options.length) };
    case 'judge':
      return { kind: 'vote', value: Math.random() < 0.7 ? 1 : 0 };
    case 'dare':
      return { kind: 'dare', value: oneOf(['done', 'done', data.canSwap ? 'swap' : 'pass']) };
    default:
      return null; // 'tapReady' espera; 'taps' é com tapAway
  }
}

// Corrida de toques: 3 a 9 toques por segundo, total enviado como faz o telemóvel.
export function tapAway(socket, round) {
  const rate = 3 + Math.random() * 6;
  const startedAt = Date.now();
  const id = setInterval(() => {
    const seconds = Math.min(Date.now() - startedAt, round.phaseData.tapMs) / 1000;
    socket.emit('player:pick', { kind: 'taps', value: Math.round(seconds * rate), phaseId: round.phaseId });
    if (seconds * 1000 >= round.phaseData.tapMs) clearInterval(id);
  }, 200);
}
