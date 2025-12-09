import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Join from './pages/Join';
import Play from './pages/Play';
import Admin from './pages/Admin';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Join />} />
        <Route path="/join" element={<Join />} />
        <Route path="/play" element={<Play />} />
        <Route path="/admin" element={<Admin />} />
      </Routes>
    </Router>
  );
}

export default App;