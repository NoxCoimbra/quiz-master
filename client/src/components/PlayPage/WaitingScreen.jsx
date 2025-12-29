/**
 * WaitingScreen - Shows waiting state between questions
 */
function WaitingScreen({ categoryChoice, canChooseCategory }) {
  return (
    <div className="flex-1 flex items-center justify-center p-8 z-20">
      <div className="text-center">
        <div className="text-6xl mb-4 animate-pulse">⏳</div>
        <h3 className="text-2xl font-bold mb-2">Get Ready!</h3>
        <p className="text-gray-400">
          {categoryChoice && !canChooseCategory 
            ? `Waiting for ${categoryChoice.choosingTeam?.name} to choose...`
            : 'Next question coming...'}
        </p>
      </div>
    </div>
  );
}

export default WaitingScreen;

