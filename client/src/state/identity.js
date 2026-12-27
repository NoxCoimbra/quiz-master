// Identidade do jogador — a ÚNICA coisa de jogo persistida no telemóvel.
const KEY = 'qm.identity';
// O último perfil usado neste telemóvel: sobrevive ao reinício do jogo, para a
// próxima vez o sugerir em primeiro lugar.
const PROFILE_KEY = 'qm.profile';

export const loadLastProfile = () => localStorage.getItem(PROFILE_KEY);
export const saveLastProfile = (profileId) => localStorage.setItem(PROFILE_KEY, profileId);

export function loadIdentity() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.teamId ? parsed : null;
  } catch {
    return null;
  }
}

export function saveIdentity(identity) {
  localStorage.setItem(KEY, JSON.stringify(identity));
}

export function clearIdentity() {
  localStorage.removeItem(KEY);
}
