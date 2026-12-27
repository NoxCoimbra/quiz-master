import { useEffect, useLayoutEffect, useState } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';

// Texto/avatares dentro da cena: canvas 2D → textura. Usa as fontes self-hosted
// da app (o <Text> do drei iria buscar fontes à internet, que na festa não há).

function createTexture(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function repaint(texture, draw) {
  const canvas = texture.image;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  draw(ctx, canvas.width, canvas.height);
  ctx.restore();
  texture.needsUpdate = true;
}

// Pedidas logo ao abrir a TV: quando o 1.º palco monta já cá estão.
let fontsReady = false;
const fontsPromise = Promise.all([
  document.fonts.load('64px "Titan One"'),
  document.fonts.load('900 64px "Nunito"'),
])
  .catch(() => {})
  .then(() => (fontsReady = true));

// `draw(ctx, w, h)` tem de vir de useCallback: repinta quando muda. Pinta-se
// antes do 1.º frame (layout effect): um palco acabado de montar nunca aparece
// com as texturas ainda pretas.
export function useCanvasTexture(width, height, draw) {
  const [texture] = useState(() => createTexture(width, height));

  useLayoutEffect(() => {
    let alive = true;
    repaint(texture, draw);
    if (!fontsReady) fontsPromise.then(() => alive && repaint(texture, draw));
    return () => {
      alive = false;
    };
  }, [texture, draw]);

  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

// Escreve `text` centrado, encolhendo a fonte até caber em maxWidth.
export function fitText(ctx, text, { x, y, maxWidth, size, font = '"Titan One"', weight = '' }) {
  let px = size;
  do {
    ctx.font = `${weight} ${px}px ${font}, system-ui, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth) break;
    px -= 2;
  } while (px > 14);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y, maxWidth);
}

// Cor de uma variável do @theme (index.css), para uso em three/canvas.
export const themeColor = (name) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#ffffff';
