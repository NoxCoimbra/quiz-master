// Opções da TV escolhidas por URL (?mode=, ?presenter=, ?look=) e lembradas em localStorage.
export function readPersistedParam(param, storageKey, allowed, fallback) {
  const fromUrl = new URLSearchParams(window.location.search).get(param);
  try {
    if (allowed.includes(fromUrl)) {
      localStorage.setItem(storageKey, fromUrl);
      return fromUrl;
    }
    const saved = localStorage.getItem(storageKey);
    return allowed.includes(saved) ? saved : fallback;
  } catch {
    // localStorage bloqueado: vale só o URL
    return allowed.includes(fromUrl) ? fromUrl : fallback;
  }
}

export const readDisplayMode = () =>
  readPersistedParam('mode', 'quiz.displayMode', ['classic', 'animated'], 'classic');

// three.js exige WebGL2
export function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}
