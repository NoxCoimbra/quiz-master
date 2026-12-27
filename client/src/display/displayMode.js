// Opções da TV escolhidas por URL (?presenter=, …) e lembradas em localStorage.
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

// A TV é animada por omissão. O modo clássico só vale enquanto o URL o pedir:
// nunca é lembrado, e o que versões antigas guardaram apaga-se.
export function readDisplayMode() {
  try {
    localStorage.removeItem('quiz.displayMode');
  } catch {
    // localStorage bloqueado: não havia nada guardado
  }
  return new URLSearchParams(window.location.search).get('mode') === 'classic' ? 'classic' : 'animated';
}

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
