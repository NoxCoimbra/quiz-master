import { useState } from 'react';
import { BUZZER_CONFIG } from '../../utils/constants';

/**
 * OrderingOptions - Standard A/B/C/D buttons that track click order
 * Shows 1/2/3/4 indicators as user clicks them in sequence
 */
function OrderingOptions({ items, hasAnswered, onSubmit }) {
  console.log('📊 OrderingOptions rendered:', { items, hasAnswered });
  const [clickOrder, setClickOrder] = useState([]); // Array of indices in order clicked

  const handleClick = (index) => {
    if (hasAnswered || clickOrder.includes(index)) return;

    const newOrder = [...clickOrder, index];
    setClickOrder(newOrder);

    // Auto-submit when all 4 are clicked
    if (newOrder.length === items.length) {
      setTimeout(() => onSubmit(newOrder), 300);
    }
  };

  const getOrderNumber = (index) => {
    const position = clickOrder.indexOf(index);
    return position !== -1 ? position + 1 : null;
  };

  const isClicked = (index) => clickOrder.includes(index);

  if (!items || items.length === 0) {
    return (
      <div className="w-full p-4 bg-red-900/50 rounded-xl text-center">
        <p className="text-white">⚠️ No items to display</p>
        <p className="text-gray-300 text-sm mt-2">Items: {JSON.stringify(items)}</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4">
      {items.map((item, index) => {
        const config = BUZZER_CONFIG[index];
        const orderNum = getOrderNumber(index);
        const clicked = isClicked(index);

        return (
          <button
            key={index}
            onClick={() => handleClick(index)}
            disabled={hasAnswered || clicked}
            className={`
              w-full rounded-3xl p-4 shadow-xl border-2 transition-all
              ${clicked 
                ? `bg-green-100 border-green-500` 
                : `bg-[#FFFAFA] ${config.borderColor} hover:scale-105 active:scale-95`}
              ${hasAnswered || clicked ? 'cursor-not-allowed' : 'cursor-pointer'}
            `}
          >
            <div className="flex w-full justify-between items-center">
              <div className="flex items-center gap-4">
                <span 
                  className={`
                    ${config.backgroundColor} 
                    min-w-[48px] min-h-[48px] text-2xl 
                    flex items-center justify-center rounded-full text-white font-bold
                  `}
                >
                  {config.label}
                </span>
                
                {/* Item Text */}
                <h6 className="text-xl font-bold text-black">{item}</h6>
              </div>

              {/* Order Number Badge (1/2/3/4) */}
              {clicked && orderNum && (
                <div className="flex items-center gap-2">
                  <span className="bg-green-600 text-white font-bold text-lg rounded-full w-10 h-10 flex items-center justify-center">
                    {orderNum}
                  </span>
                  <span className="text-green-600 text-2xl">✓</span>
                </div>
              )}
            </div>
          </button>
        );
      })}

      {/* Progress Indicator */}
      <div className="text-center mt-4">
        <p className="text-gray-400 text-sm">
          Selected: {clickOrder.length} / {items.length}
        </p>
        <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
          <div
            className="bg-blue-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${(clickOrder.length / items.length) * 100}%` }}
          />
        </div>
      </div>

      {clickOrder.length === items.length && (
        <div className="text-center text-green-600 font-bold text-lg animate-pulse">
          ✓ Order Submitted!
        </div>
      )}
    </div>
  );
}

export default OrderingOptions;

