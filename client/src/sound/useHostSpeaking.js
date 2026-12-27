import { useSyncExternalStore } from 'react';
import { soundManager } from './SoundManager';

const subscribe = (listener) => {
  soundManager.speakingListeners.add(listener);
  return () => soundManager.speakingListeners.delete(listener);
};

// true enquanto sai MESMO voz do apresentador (não durante o carregamento).
export const useHostSpeaking = () => useSyncExternalStore(subscribe, () => soundManager.speaking);
