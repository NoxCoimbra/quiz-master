import { io } from 'socket.io-client';
import { SOCKET_URL } from '../config';
import { C2S } from './protocol';
import { useStore } from '../state/store';

// Ligação única por separador. Só abre em main.jsx, DEPOIS de bindSocket.js
// registar os listeners — senão o 1.º 'connect' podia perder-se.
export const socket = io(SOCKET_URL, {
  autoConnect: false,
  transports: ['websocket', 'polling'],
  reconnectionDelay: 500,
  reconnectionDelayMax: 3000,
});

// ── emissores (única forma de falar com o servidor) ──────────────────
// phaseId = a fase que este ecrã está a mostrar. O servidor recusa reações a uma
// fase que já passou (toque atrasado pela rede) em vez de as aplicar à seguinte.
const phaseId = () => useStore.getState().round?.phaseId;

export const hello = (role, extras = {}) => socket.emit(C2S.HELLO, { role, ...extras });
export const requestSync = () => socket.emit(C2S.REQUEST_SYNC);
export const join = ({ name, teamId, character, soundId, profileId, saveProfile }) =>
  socket.emit(C2S.JOIN, { name, teamId, character, soundId, profileId, saveProfile });
export const saveProfile = () => socket.emit(C2S.SAVE_PROFILE);
export const setSound = (soundId) => socket.emit(C2S.SET_SOUND, { soundId });
export const sendAnswer = (value) => socket.emit(C2S.ANSWER, { value, phaseId: phaseId() });
export const sendBuzz = () => socket.emit(C2S.BUZZ, { phaseId: phaseId() });
export const sendPick = (kind, value) => socket.emit(C2S.PICK, { kind, value, phaseId: phaseId() });
// anfitrião-jogador (jogo remoto sem admin): 'next' avança fases; 'startRound' escolhe a ronda
export const hostAction = (action, roundType) => socket.emit(C2S.HOST_ACTION, { action, roundType, phaseId: phaseId() });
// modo espetáculo: 'startShow' | 'playAgain' | 'skipPhase' | 'skipRound' | 'stopShow'.
// role: 'admin' (PIN) ou 'host' (anfitrião-jogador). phaseId 0 = nenhuma ronda no ar.
export const showAction = (role, action, payload = {}) =>
  socket.emit(role === 'admin' ? C2S.ADMIN_SHOW : C2S.HOST_ACTION, { action, phaseId: phaseId() ?? 0, ...payload });
export const setPlayMode = (role, mode) =>
  role === 'admin' ? socket.emit(C2S.ADMIN_SET_PLAY_MODE, { mode }) : socket.emit(C2S.HOST_ACTION, { action: 'setPlayMode', mode });
// diz-se o que se quer (e não "troca"): dois telemóveis a pausar ao mesmo tempo não se anulam
export const sendPause = (paused) => socket.emit(C2S.PAUSE, { paused });
export const displayEvent = (name, payload) => socket.emit(C2S.DISPLAY_EVENT, { name, payload });

export const admin = {
  startRound: (roundType, options) => socket.emit(C2S.ADMIN_START_ROUND, { roundType, options }),
  next: () => socket.emit(C2S.ADMIN_NEXT, { phaseId: phaseId() }),
  reveal: () => socket.emit(C2S.ADMIN_REVEAL),
  skipQuestion: () => socket.emit(C2S.ADMIN_SKIP_QUESTION),
  endRound: () => socket.emit(C2S.ADMIN_END_ROUND),
  pause: () => socket.emit(C2S.ADMIN_PAUSE),
  resume: () => socket.emit(C2S.ADMIN_RESUME),
  adjustScore: (teamId, delta) => socket.emit(C2S.ADMIN_ADJUST_SCORE, { teamId, delta }),
  removeTeam: (teamId) => socket.emit(C2S.ADMIN_REMOVE_TEAM, { teamId }),
  reset: () => socket.emit(C2S.ADMIN_RESET),
  // visual do apresentador 3D — o servidor só aceita no lobby
  setPresenterLook: (look) => socket.emit(C2S.ADMIN_SET_PRESENTER_LOOK, { look }),
  renameProfile: (profileId, name) => socket.emit(C2S.ADMIN_RENAME_PROFILE, { profileId, name }),
  deleteProfile: (profileId) => socket.emit(C2S.ADMIN_DELETE_PROFILE, { profileId }),
  // null = todos os temas ativos; lista = só estes aparecem nas escolhas de tema
  setCategories: (categories) => socket.emit(C2S.ADMIN_SET_CATEGORIES, { categories }),
};
