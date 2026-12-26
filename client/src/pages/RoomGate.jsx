import { useState } from 'react';
import { createRoom, getRoomCode, goToRoom, isOnline } from '../net/room';
import { useStore } from '../state/store';
import { LogoLockup } from '../ui/LogoLockup';
import { Button, Card } from '../ui/primitives';
import { t } from '../i18n';

const ERRORS = {
  sala_inexistente: t('Essa sala não existe ou já fechou', "That room doesn't exist or has closed"),
  demasiadas_tentativas: t('Demasiadas tentativas — espera um minuto', 'Too many attempts — wait a minute'),
  demasiados_pedidos: t('Criaste muitas salas — tenta mais tarde', 'Too many rooms created — try again later'),
  servidor_cheio: t('Servidor cheio — tenta daqui a pouco', 'Server full — try again shortly'),
};
const GENERIC_ERROR = t('Não foi possível criar a sala', "Couldn't create the room");

// Modo online: sem uma sala válida nenhuma página faz sentido — mostra a entrada.
// Em modo festa há uma sala única e isto é transparente.
export function RoomGate({ children }) {
  const helloAck = useStore((s) => s.helloAck);
  if (!isOnline()) return children;
  if (!getRoomCode()) return <RoomEntry />;
  // recusas do PIN são assunto da página de admin
  const { ok, role, reason } = helloAck || {};
  if (ok === false && (reason === 'sala_inexistente' || (role !== 'admin' && ERRORS[reason]))) {
    return <RoomEntry initialError={ERRORS[reason]} />;
  }
  return children;
}

function RoomEntry({ initialError = null }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState(initialError);
  const [creating, setCreating] = useState(false);
  const [room, setRoom] = useState(null);

  async function onCreate() {
    setCreating(true);
    setError(null);
    try {
      const created = await createRoom();
      sessionStorage.setItem('qm.adminPin', created.adminPin);
      setRoom(created);
    } catch (err) {
      setError(ERRORS[err.message] || GENERIC_ERROR);
    }
    setCreating(false);
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6">
      <LogoLockup />
      {room ? <RoomCreated room={room} /> : (
        <div className="flex w-full max-w-sm flex-col gap-4 animate-slide-up">
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              goToRoom(code, window.location.pathname);
            }}
          >
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5))}
              placeholder={t('Código da sala', 'Room code')}
              aria-label={t('Código da sala', 'Room code')}
              autoComplete="off"
              autoCapitalize="characters"
              className="w-full rounded-2xl border border-stage-line bg-stage-800 px-5 py-4 text-center font-display text-2xl tracking-[0.2em] text-white placeholder-white/30 outline-none focus:border-accent"
            />
            <Button type="submit" disabled={code.length < 5} className="py-4 text-xl">
              {t('Entrar na sala', 'Enter room')}
            </Button>
          </form>
          {error && <p role="alert" className="text-center font-bold text-danger">{error}</p>}
          <Button variant="ghost" onClick={onCreate} disabled={creating}>
            {creating ? t('A criar…', 'Creating…') : t('Criar sala nova', 'Create a new room')}
          </Button>
        </div>
      )}
    </div>
  );
}

function RoomCreated({ room }) {
  return (
    <Card className="flex w-full max-w-sm flex-col gap-4 text-center animate-slide-up">
      <div>
        <div className="text-sm text-white/60">{t('A tua sala', 'Your room')}</div>
        <div className="font-display text-5xl tracking-[0.15em] text-accent">{room.code}</div>
        <div className="mt-2 text-sm text-white/60">
          {t('PIN de admin', 'Admin PIN')}: <span className="font-bold text-white">{room.adminPin}</span>
        </div>
      </div>
      <Button onClick={() => goToRoom(room.code, '/display')}>{t('Este ecrã é a TV', 'Use this screen as the TV')}</Button>
      <Button variant="ghost" onClick={() => goToRoom(room.code, '/')}>{t('Jogar neste aparelho', 'Play on this device')}</Button>
      <Button variant="ghost" onClick={() => goToRoom(room.code, '/admin')}>{t('Painel de admin', 'Admin panel')}</Button>
    </Card>
  );
}
