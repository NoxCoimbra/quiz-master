import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera } from 'lucide-react';
import { join } from '../net/socket';
import { useStore, useYou } from '../state/store';
import { useHello } from '../hooks/useHello';
import { compressImage } from '../lib/compressImage';
import { ConnectionBanner } from '../ui/ConnectionBanner';
import { LogoLockup } from '../ui/LogoLockup';
import { Button } from '../ui/primitives';

const ERROR_MESSAGES = {
  sala_cheia: 'O jogo está cheio (máx. 8 equipas)',
  nome_vazio: 'Escreve um nome de equipa',
};

export default function Join() {
  const navigate = useNavigate();
  useHello('player');
  const you = useYou();
  const joinResult = useStore((s) => s.joinResult);

  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const fileRef = useRef(null);

  // sessão retomada (identidade válida) → direto para o comando
  useEffect(() => {
    if (you?.teamId) navigate('/play', { replace: true });
  }, [you, navigate]);

  useEffect(() => {
    if (!joinResult) return;
    if (joinResult.ok) {
      navigate('/play', { replace: true });
    } else {
      setSubmitting(false);
      setError(ERROR_MESSAGES[joinResult.code] || 'Não foi possível entrar. Tenta outra vez.');
    }
  }, [joinResult, navigate]);

  async function onPickAvatar(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setAvatar(await compressImage(file));
    } catch {
      setError('Não foi possível usar essa foto');
    }
  }

  function onSubmit(e) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError('Escreve um nome de equipa');
      return;
    }
    setError(null);
    setSubmitting(true);
    join({ name: clean, avatar });
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-8 p-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <ConnectionBanner />
      <div className="animate-slide-up text-center">
        <LogoLockup />
        <p className="mt-3 text-white/60">Junta a tua equipa ao jogo</p>
      </div>

      <form onSubmit={onSubmit} className="flex w-full max-w-sm flex-col items-center gap-5 animate-slide-up">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="group relative size-32 overflow-hidden rounded-full border-4 border-dashed border-stage-line bg-stage-800 transition-colors hover:border-accent"
        >
          {avatar ? (
            <img src={avatar} alt="avatar" className="size-full object-cover" />
          ) : (
            <span className="flex size-full flex-col items-center justify-center gap-1 text-white/50">
              <Camera className="size-8" />
              <span className="text-xs">Foto da equipa</span>
            </span>
          )}
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickAvatar} />

        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={20}
          placeholder="Nome da equipa"
          autoComplete="off"
          className="w-full rounded-2xl border border-stage-line bg-stage-800 px-5 py-4 text-center text-xl font-bold text-white placeholder-white/30 outline-none focus:border-accent"
        />

        {error && <p className="font-bold text-danger">{error}</p>}

        <Button type="submit" disabled={submitting || !name.trim()} className="w-full py-4 text-xl">
          {submitting ? 'A entrar…' : 'Entrar no Jogo'}
        </Button>
      </form>
    </div>
  );
}
