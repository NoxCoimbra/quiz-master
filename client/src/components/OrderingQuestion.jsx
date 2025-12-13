import { useState } from 'react';

function OrderingQuestion({ items, onSubmit, disabled }) {
  console.log('items', items)
  const [selectedOrder, setSelectedOrder] = useState([]);

  const handleItemClick = (item, originalIndex) => {
    if (disabled || selectedOrder.some(s => s.item === item)) return;

    const newOrder = [...selectedOrder, { item, originalIndex }];
    setSelectedOrder(newOrder);
    
    // Auto-submit when all items are selected
    if (newOrder.length === items.length) {
      const orderIndices = newOrder.map(s => s.originalIndex);
      setTimeout(() => onSubmit(orderIndices), 300);
    }
  };

  const isSelected = (item) => selectedOrder.some(s => s.item === item);
  const getSelectionNumber = (item) => {
    const index = selectedOrder.findIndex(s => s.item === item);
    return index !== -1 ? index + 1 : null;
  };

  return (
    <div className="space-y-4">
      <div className="text-center mb-6">
        <p className="text-gray-600 text-lg mb-2">
          👆 Click items in order from first to last
        </p>
        <p className="text-sm text-gray-500">
          Selected: {selectedOrder.length} / {items.length}
        </p>
        <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
          <div
            className="bg-blue-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${(selectedOrder.length / items.length) * 100}%` }}
          />
        </div>
      </div>
      
      <div className="grid grid-cols-1 gap-3">
        {items.map((item, index) => {
          const selected = isSelected(item);
          const selectionNum = getSelectionNumber(item);
          
          return (
            <button
              key={index}
              onClick={() => handleItemClick(item, index)}
              disabled={disabled || selected}
                      className={`
                p-4 rounded-lg border-2 transition-all text-left
                ${selected
                  ? 'bg-green-100 border-green-500 cursor-not-allowed'
                  : disabled
                  ? 'bg-gray-200 border-gray-300 cursor-not-allowed opacity-50'
                  : 'bg-white border-gray-300 hover:border-blue-400 hover:bg-blue-50 active:scale-95 cursor-pointer'
                }
                      `}
                    >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1">
                  {selected && (
                    <span className="flex-shrink-0 w-8 h-8 rounded-full bg-green-500 text-white flex items-center justify-center font-bold">
                      {selectionNum}
                        </span>
                  )}
                  {!selected && (
                    <span className="flex-shrink-0 w-8 h-8 rounded-full border-2 border-gray-300" />
                  )}
                        <span className="text-lg">{item}</span>
                      </div>
                {selected && (
                  <span className="text-green-600 text-xl">✓</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {selectedOrder.length === items.length && (
        <div className="text-center text-green-600 font-bold text-lg animate-pulse">
          ✓ Order Submitted!
            </div>
          )}
    </div>
  );
}

export default OrderingQuestion;