// Quem ganhou o jogo: mais do que uma equipa se empataram no topo. Um servidor
// anterior aos empates só manda `winner`.
export const winnersOf = (gameResult) => gameResult?.winners || (gameResult?.winner ? [gameResult.winner] : []);
export const winnerIdsOf = (game) => game.winnerTeamIds || (game.winnerTeamId ? [game.winnerTeamId] : []);
