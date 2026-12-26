import { getRoomCode } from '../net/room';

// Identidade do jogador — { teamId, token, name }; o token é a credencial da
// equipa. Uma por sala: entrar noutra sala não apaga o lugar na anterior.
const key = () => ['qm.identity', getRoomCode()].filter(Boolean).join('.');

export function loadIdentity() {
  try {
    const raw = localStorage.getItem(key());
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.teamId ? parsed : null;
  } catch {
    return null;
  }
}

export function saveIdentity(identity) {
  localStorage.setItem(key(), JSON.stringify(identity));
}

export function clearIdentity() {
  localStorage.removeItem(key());
}
