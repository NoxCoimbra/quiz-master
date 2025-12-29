import StandardOptions from './StandardOptions';

/**
 * CategoryChoiceScreen - Screen for last place team to choose a category
 */
function CategoryChoiceScreen({ 
  categoryChoice, 
  hasAnswered, 
  selectedAnswer, 
  onCategorySelect 
}) {
  return (
    <div className="flex-1 flex items-center justify-center p-4 z-20">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <h3 className="text-2xl font-bold mb-2">📁 Escolhe uma categoria</h3>
          <p className="text-gray-400">Estás na última posição - escolhe com sabedoria!</p>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <StandardOptions
            hasAnswered={hasAnswered}
            selectedAnswer={selectedAnswer}
            onAnswer={onCategorySelect}
          />
        </div>
      </div>
    </div>
  );
}

export default CategoryChoiceScreen;

