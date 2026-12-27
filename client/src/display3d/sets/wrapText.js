// Parte `text` em linhas que cabem em maxWidth com a fonte atual do contexto.
export function wrapText(ctx, text, maxWidth) {
  const lines = [''];
  for (const word of String(text).split(/\s+/)) {
    const last = lines[lines.length - 1];
    const next = last ? `${last} ${word}` : word;
    if (last && ctx.measureText(next).width > maxWidth) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

// Escreve `text` centrado numa caixa, na maior letra que caiba em `maxLines`.
export function fitBlock(ctx, text, { x, y, maxWidth, maxLines = 2, size, min = 24, font = '"Titan One"', weight = '', leading = 1.08 }) {
  let px = size;
  let lines;
  for (;;) {
    ctx.font = `${weight} ${px}px ${font}, system-ui, sans-serif`;
    lines = wrapText(ctx, text, maxWidth);
    if (px <= min || (lines.length <= maxLines && lines.every((line) => ctx.measureText(line).width <= maxWidth))) break;
    px -= 4;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => ctx.fillText(line, x, y + (i - (lines.length - 1) / 2) * px * leading, maxWidth));
}
