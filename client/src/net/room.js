// Em que sala está este separador (só interessa no modo online; em modo festa o
// servidor tem uma sala única e ignora o código).
const KEY = 'qm.room';

const normalize = (code) => String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);

let online = false;
let roomCode = null;

const read = (storage) => {
  try {
    return storage().getItem(KEY);
  } catch {
    return null; // storage bloqueado
  }
};

// Ordem: ?room= (QR/link) → este separador → a última sala deste aparelho.
// A navegação interna perde o ?room=, por isso fica logo guardado.
export function initRoom({ online: isOnline }) {
  online = !!isOnline;
  if (!online) return;
  const fromUrl = new URLSearchParams(window.location.search).get('room');
  roomCode = normalize(fromUrl || read(() => sessionStorage) || read(() => localStorage)) || null;
  if (!roomCode) return;
  try {
    sessionStorage.setItem(KEY, roomCode);
    localStorage.setItem(KEY, roomCode);
  } catch {
    // vale só para esta página
  }
}

export const isOnline = () => online;
export const getRoomCode = () => roomCode;

export const roomPath = (path, code = roomCode) => (online && code ? `${path}?room=${code}` : path);

// Mudar de sala recarrega a página: nenhum estado da sala anterior sobrevive.
export const goToRoom = (code, path = '/') => window.location.assign(roomPath(path, normalize(code)));

// Endereço do QR. Com PUBLIC_URL ou em modo festa manda o servidor (o IP da LAN
// serve aos telemóveis, "localhost" não); online manda o endereço do browser.
export const joinUrlFor = ({ joinUrl, remote }) =>
  (online && !remote) || !joinUrl ? window.location.origin + roomPath('/') : joinUrl + roomPath('/').replace(/^\/$/, '');

export async function createRoom() {
  const res = await fetch('/api/rooms', { method: 'POST' });
  const body = await res.json();
  if (!res.ok) throw new Error(body.code);
  return body; // { code, adminPin }
}
