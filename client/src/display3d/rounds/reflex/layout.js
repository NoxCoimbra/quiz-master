// Geometria do Reflexo, partilhada pelo palco 3D e pelo HUD. A câmara é fixa e
// olha a direito: um painel virado para ela é um retângulo exato no ecrã, e por
// isso as palavras podem ser DOM (nítidas) pousadas em cima da máquina 3D.

export const FOV = 32;
const CAMERA_Y = 3.62;
const FRAME = { width: 14.2, height: 7.95 }; // o que tem de caber em z = 0
const TAN = Math.tan((FOV / 2) * (Math.PI / 180));

export const PANEL = { width: 5.3, height: 2.5, x: 3.62, y: 4.9, z: -1 };

export const slotX = (index, count) => (index - (count - 1) / 2) * Math.min(2.4, 11.1 / Math.max(1, count - 1));

export function cameraAt(aspect) {
  return { y: CAMERA_Y, z: Math.max(FRAME.width / 2 / (TAN * aspect), FRAME.height / 2 / TAN) };
}

// Retângulo (px) de um painel no ecrã. side: -1 esquerda, 1 direita.
export function panelRect(side, screenWidth, screenHeight) {
  const camera = cameraAt(screenWidth / screenHeight);
  const px = screenHeight / 2 / (TAN * (camera.z - PANEL.z));
  return {
    left: screenWidth / 2 + (side * PANEL.x - PANEL.width / 2) * px,
    top: screenHeight / 2 - (PANEL.y + PANEL.height / 2 - camera.y) * px,
    width: PANEL.width * px,
    height: PANEL.height * px,
  };
}
