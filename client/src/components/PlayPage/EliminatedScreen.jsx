/**
 * EliminatedScreen - Shows when player is eliminated in decreasing round
 */
function EliminatedScreen({ score }) {
  return (
    <div className="flex-1 flex items-center justify-center p-8 bg-gradient-to-b from-gray-900 via-red-900 to-black z-20">
      <div className="text-center">
        <div className="text-9xl mb-6 animate-pulse">💀</div>
        <h3 className="text-4xl font-bold mb-4 text-red-400">ELIMINADO!</h3>
        <div className="space-y-3">
          <p className="text-2xl text-gray-300">Perdeste todos os pontos de vida</p>
          <p className="text-xl text-gray-400">Pontuação Final: {score}</p>
        </div>
        <p className="text-gray-500 mt-6">À espera de outros jogadores...</p>
      </div>
    </div>
  );
}

export default EliminatedScreen;

