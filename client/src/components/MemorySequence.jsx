import { useState, useEffect, useRef } from 'react';

function MemorySequence({ sequence, displayTime, onSequenceComplete }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const completedRef = useRef(false);

  useEffect(() => {
    if (currentIndex < sequence.length) {
      const timer = setTimeout(() => {
        setCurrentIndex(currentIndex + 1);
      }, displayTime / sequence.length);

      return () => clearTimeout(timer);
    } else if (currentIndex >= sequence.length && !completedRef.current) {
      completedRef.current = true;
      const timer = setTimeout(() => {
      setIsComplete(true);
      onSequenceComplete();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [currentIndex, sequence.length, displayTime, onSequenceComplete]);

  const renderSequenceItem = (item) => {
    if (!item) {
      return (
        <>
          <div className="text-8xl mb-4 animate-pulse">👀</div>
          <p className="text-xl text-gray-600">Watch carefully...</p>
        </>
      );
    }

    // Handle object format: { type: 'text'|'image'|'video', value: '...' }
    const itemType = item.type || 'text';
    const itemValue = item.value || item;

    switch (itemType) {
      case 'image':
        return (
          <>
            <img
              src={itemValue}
              alt={`Sequence item ${currentIndex}`}
              className="max-w-full max-h-96 mx-auto rounded-lg shadow-lg animate-fadeIn"
              style={{ objectFit: 'contain' }}
            />
            <p className="text-sm text-gray-500 mt-4">
              Image {currentIndex} of {sequence.length}
            </p>
          </>
        );
      
      case 'video':
        return (
          <>
            <video
              src={itemValue}
              autoPlay
              muted
              className="max-w-full max-h-96 mx-auto rounded-lg shadow-lg"
              style={{ objectFit: 'contain' }}
            />
            <p className="text-sm text-gray-500 mt-4">
              Video {currentIndex} of {sequence.length}
            </p>
          </>
        );
      
      case 'text':
      default:
        return (
          <>
            <div className="text-8xl mb-4 animate-bounce">
              {itemValue}
            </div>
            <p className="text-xl text-gray-600">{itemValue}</p>
          </>
        );
    }
  };

  if (isComplete) {
    return (
      <div className="text-center py-12">
        <div className="text-6xl mb-4 animate-pulse">🧠</div>
        <p className="text-2xl font-bold text-gray-700">
          Sequence Complete!
        </p>
        <p className="text-gray-500 mt-2">Answer the question below</p>
      </div>
    );
  }

  return (
    <div className="text-center py-12">
      <div className="mb-6">
        <p className="text-gray-500 mb-2">
          Memorize the sequence ({currentIndex}/{sequence.length})
        </p>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-blue-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${(currentIndex / sequence.length) * 100}%` }}
          />
        </div>
      </div>
      
      <div className="min-h-[400px] flex flex-col items-center justify-center">
        {renderSequenceItem(sequence[currentIndex - 1])}
      </div>
    </div>
  );
}

export default MemorySequence;