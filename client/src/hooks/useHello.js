import { useEffect } from 'react';
import { socket, hello } from '../net/socket';
import { useStore } from '../state/store';

// Anuncia o papel desta ligação ao servidor (e re-anuncia em cada reconnect).
// O servidor responde com hello:ack + state:sync — é isto que ressuscita o
// ecrã certo depois de um refresh ou de uma quebra de rede.
export function useHello(role, extras = {}) {
  const extrasKey = JSON.stringify(extras);
  useEffect(() => {
    const announce = () => {
      const identity = useStore.getState().identity;
      const payload = { ...JSON.parse(extrasKey) };
      if (role === 'player' && identity?.teamId) {
        payload.teamId = identity.teamId;
        payload.token = identity.token;
      }
      hello(role, payload);
    };
    if (socket.connected) announce();
    socket.on('connect', announce);
    return () => socket.off('connect', announce);
  }, [role, extrasKey]);
}
