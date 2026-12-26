import { socket } from './socket';
import { C2S } from './protocol';
import { useStore } from '../state/store';

// Acerto de relógio por ida-e-volta: offset = relógio do servidor a meio do
// percurso − relógio local. O serverTime dos snapshots chega já atrasado pela
// rede, e com 200 ms de atraso o countdown mostrava tempo que já não havia.
const SAMPLES = 5;
const REFRESH_MS = 60_000;

let timer = null;

function sample() {
  return new Promise((resolve) => {
    const sentAt = Date.now();
    socket.timeout(3000).emit(C2S.TIME, {}, (err, serverTime) => {
      const now = Date.now();
      resolve(err ? null : { rtt: now - sentAt, offset: serverTime - (sentAt + now) / 2 });
    });
  });
}

async function measure() {
  let best = null;
  for (let i = 0; i < SAMPLES && socket.connected; i++) {
    const s = await sample();
    if (s && (!best || s.rtt < best.rtt)) best = s; // menor rtt = menos assimetria
  }
  if (best) useStore.setState({ clockOffset: best.offset, clockSynced: true });
}

export function bindClock() {
  socket.on('connect', () => {
    clearInterval(timer);
    measure();
    timer = setInterval(measure, REFRESH_MS);
  });
  socket.on('disconnect', () => clearInterval(timer));
}
