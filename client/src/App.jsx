import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { ErrorBoundary } from './ui/ErrorBoundary';
import Join from './pages/Join';
import Play from './pages/Play';
import Admin from './pages/Admin';
import Display from './pages/Display';
import Records from './pages/Records';
import Profile from './pages/Profile';
import { t } from './i18n';

function NotFound() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-4 text-center p-8">
      <div className="font-display text-6xl text-accent">404</div>
      <p className="text-white/70">{t('Esta página não existe.', "This page doesn't exist.")}</p>
      <Link to="/" className="rounded-2xl bg-accent px-6 py-3 font-bold text-stage-950">
        {t('Entrar no jogo', 'Join the game')}
      </Link>
    </div>
  );
}

const wrap = (element) => <ErrorBoundary>{element}</ErrorBoundary>;

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={wrap(<Join />)} />
        <Route path="/join" element={wrap(<Join />)} />
        <Route path="/play" element={wrap(<Play />)} />
        <Route path="/admin" element={wrap(<Admin />)} />
        <Route path="/display" element={wrap(<Display />)} />
        <Route path="/records" element={wrap(<Records />)} />
        <Route path="/records/:profileId" element={wrap(<Profile />)} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Router>
  );
}

export default App;
