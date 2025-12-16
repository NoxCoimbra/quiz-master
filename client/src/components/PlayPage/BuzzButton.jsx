

const BuzzButton = ({  onClick, isDisabled }) => {
  return (
    <button className="w-2/3 aspect-square rounded-full bg-gradient-to-b from-red-500 via-red-400 to-red-600 shadow-lg text-white font-bold text-3xl flex flex-col items-center justify-center" onClick={onClick} disabled={isDisabled}>
      <span className={`text-3xl font-bold text-white tracking-widest drop-shadow-md ${isDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}>{isDisabled ? 'Adios' : 'BUZZ'}</span>
    </button>
  )
}

export default BuzzButton;