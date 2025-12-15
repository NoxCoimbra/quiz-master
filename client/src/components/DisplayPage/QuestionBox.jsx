

const QuestionBox = ({question}) => {


  return (
    <div className="w-full bg-[#FFFAFA] rounded-3xl w-2/3 max-w-6xl mx-auto p-10 border-black border-2 shadow-lg font-display relative">
      <div className="absolute flex gap-3 items-center -top-3 left-1/2 transform -translate-x-1/2">
        <div className="w-6 h-6 rounded-full bg-red-500 shadow-[0_0_10px_#ef4444] animate-pulse"></div>
        <div className="w-6 h-6 rounded-full bg-green-500 shadow-[0_0_10px_#22c55e] animate-pulse delay-75"></div>
        <div className="w-6 h-6 rounded-full bg-yellow-400 shadow-[0_0_10px_#eab308] animate-pulse delay-150"></div>
        <div className="w-6 h-6 rounded-full bg-blue-500 shadow-[0_0_10px_#3b82f6] animate-pulse delay-300"></div>
        <div className="w-6 h-6 rounded-full bg-red-500 shadow-[0_0_10px_#ef4444] animate-pulse"></div>
        <div className="w-6 h-6 rounded-full bg-green-500 shadow-[0_0_10px_#22c55e] animate-pulse delay-75"></div>
      </div>
      <h2 className="text-4xl font-bold text-center max-w-6xl mx-auto text-wrap">{question}</h2>
    </div>
  );
};

export default QuestionBox;