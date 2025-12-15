import logo from '../assets/logo_family.png';
import text_logo from '../assets/family_buzz.png';
import { useNavigate } from 'react-router-dom';

const FirstPage = () => {
  const navigate = useNavigate();
  return (
    <div className="h-screen-dynamic flex flex-col items-center justify-center gap-8 my-6">
      <div className="flex flex-col items-center justify-center gap-2 w-11/12 mx-auto h-8/12">
        <img src={text_logo} alt="Quiz Master" className="h-1/5" />
        <img src={logo} alt="Quiz Master" className="h-9/12" />
      </div>
      <button 
        className="bg-gradient-to-r from-red-500 via-red-400 to-red-500 text-white px-4 py-2 rounded-md cursor-pointer" 
        onClick={() => navigate('/join')}
        style={{ WebkitTapHighlightColor: 'transparent' }}
        >
          Registar Equipa
        </button>
    </div>
  )
}

export default FirstPage;