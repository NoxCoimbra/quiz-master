// Geometria do teatrinho, partilhada pelo palco e pelo realizador.

export const FIGURE = 0.78;
export const PODIUM = { x: -4.15, z: 0.7, height: 0.4, radius: 1.1 };
export const MIC = { x: PODIUM.x + 0.82, z: PODIUM.z + 0.55 };
export const CARD = { x: PODIUM.x, y: 4.05, z: -0.9, width: 2.9, height: 1.75 };
export const BACK = { y: 1.75, z: -1.35 };
export const CENTRE = 2.85; // meio da bancada

export const spacingOf = (columns) => (columns > 3 ? 1.72 : 1.95);

// Lugares da bancada: até 4 à frente, os outros atrás, mais altos e desencontrados.
export function seats(count) {
  const front = count <= 4 ? count : Math.ceil(count / 2);
  return Array.from({ length: count }, (_, i) => {
    const back = i >= front;
    const inRow = back ? count - front : front;
    const col = back ? i - front : i;
    // filas iguais: desencontram-se meio lugar, um quarto para cada lado
    const nudge = count > 4 && count - front === front ? (back ? 0.25 : -0.25) : 0;
    const x = CENTRE + (col - (inRow - 1) / 2 + nudge) * spacingOf(front);
    return { x, y: back ? BACK.y : 0.12, z: back ? BACK.z : 0.75, back };
  });
}

// Ritmo do reveal, em ms desde revealAt.
export const FLIP_MS = 700;
export const VERDICT = 900; // quem acertou festeja
export const GAG = 1900; // o descritor: sobe em glória ou cai pelo alçapão
