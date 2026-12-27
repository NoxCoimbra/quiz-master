// Geometria do tabuleiro do Território, partilhada pelo palco e pelo realizador.
// O tabuleiro está deitado no chão do estúdio, centrado em (0, BOARD_Z); a
// linha 0 da grelha é a do fundo (como na cena 2D, em que é a de cima).

export const TILE = 1.6; // lado de uma casa (m)
export const GAP = 0.09;
export const TOP = 0.14; // altura do tampo de uma casa em repouso
export const PLINTH = 0.5; // quanto sobem os territórios em duelo
export const BOARD_Z = 0.2;
const LABELS = 0.9; // folga de cada lado do tabuleiro para os nomes das equipas

export function tileXZ(index, grid) {
  const col = index % grid.cols;
  const row = Math.floor(index / grid.cols);
  return [(col - (grid.cols - 1) / 2) * TILE, (row - (grid.rows - 1) / 2) * TILE];
}

// Casa onde fica a personagem de cada equipa: a mais próxima do centróide do
// território (empate → a mais encostada à margem esquerda/direita, onde a
// etiqueta tem espaço livre; depois a mais perto da câmara). { teamId: índice }
export function anchorTiles(grid) {
  const byTeam = {};
  grid.tiles.forEach((owner, i) => {
    if (owner) (byTeam[owner] ||= []).push(i);
  });
  const anchors = {};
  for (const [teamId, indexes] of Object.entries(byTeam)) {
    const points = indexes.map((i) => tileXZ(i, grid));
    const cx = points.reduce((sum, p) => sum + p[0], 0) / points.length;
    const cz = points.reduce((sum, p) => sum + p[1], 0) / points.length;
    let best = indexes[0];
    let bestScore = Infinity;
    indexes.forEach((i, n) => {
      const score = Math.hypot(points[n][0] - cx, points[n][1] - cz) - Math.abs(points[n][0]) * 0.01 - points[n][1] * 0.001;
      if (score < bestScore - 1e-6) {
        best = i;
        bestScore = score;
      }
    });
    anchors[teamId] = best;
  }
  return anchors;
}

// Casa onde se escreve o tema de cada equipa: uma casa do território que NÃO
// seja a da personagem (de preferência ao lado dela, na mesma fila, para a
// personagem não tapar o texto); território de uma casa só → a própria.
export function labelTiles(grid, anchors) {
  const labels = {};
  for (const [teamId, anchor] of Object.entries(anchors)) {
    const [ax, az] = tileXZ(anchor, grid);
    let best = anchor;
    let bestScore = Infinity;
    grid.tiles.forEach((owner, i) => {
      if (owner !== teamId || i === anchor) return;
      const [x, z] = tileXZ(i, grid);
      const score = Math.hypot(x - ax, z - az) + (z === az ? 0 : z > az ? 0.2 : 0.6);
      if (score < bestScore - 1e-6) {
        best = i;
        bestScore = score;
      }
    });
    labels[teamId] = best;
  }
  return labels;
}

// O tabuleiro ANTES da conquista (o REVEAL já traz as casas com o novo dono).
export function gridBefore(grid, result) {
  if (!result?.tiles?.length) return grid;
  const tiles = [...grid.tiles];
  for (const i of result.tiles) tiles[i] = result.loserTeamId;
  return { ...grid, tiles };
}

// Plano de câmara (caixa do CameraRig) que enquadra um conjunto de casas, em
// três-quartos e de cima. `region` = zona do ecrã que o HUD deixa livre.
export function shotFor(indexes, grid, region, { azimuth = 0.3, elevation = 0.78, margin = 0.7, lift = 0 } = {}) {
  const points = indexes.map((i) => tileXZ(i, grid));
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  const w = Math.max(...xs) - Math.min(...xs) + TILE;
  const d = Math.max(...zs) - Math.min(...zs) + TILE;
  const across = w * Math.cos(azimuth) + d * Math.sin(azimuth);
  const along = d * Math.cos(azimuth) + w * Math.sin(azimuth);
  const tall = 2.3 + lift; // personagem com chapéu (+ plinto)
  return {
    center: [(Math.max(...xs) + Math.min(...xs)) / 2, tall * 0.42, BOARD_Z + (Math.max(...zs) + Math.min(...zs)) / 2],
    width: across + margin * 2 + LABELS * 2,
    height: along * Math.sin(elevation) + tall * Math.cos(elevation) + margin,
    depth: along / 2,
    elevation,
    azimuth,
    region,
  };
}
