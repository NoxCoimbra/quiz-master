// O Cofre — geometria e guião do palco. À esquerda a sala do cofre, com um lugar fixo
// por equipa e a MESA à frente; à direita, depois da porta redonda, "cá fora", para
// onde corre quem sai com o saco. Quem é apanhado fica no lugar, debaixo de uma jaula.
// Tudo o que mexe é função dos milissegundos desde o início da fase (relógio do servidor).

export const BACK = -2.0; // parede do fundo
export const FRONT = 2.9;
export const WALL = 3.5; // altura das paredes
export const ROOM = { x0: -6.6, x1: 2.7 }; // a sala do cofre; x1 = a parede da porta
export const OUT = { x0: 2.7, x1: 6.7 }; // cá fora
export const DOORWAY = -0.95; // a parede da porta vai do fundo até aqui: o resto é passagem
export const TABLE = { x: -1.95, z: 2.05, width: 2.5, depth: 0.95, height: 0.72 };
export const FIGURE = 0.74;

// Reveal de uma pergunta (ms)
export const VERDICT_MS = 700; // diz-se a resposta: os lugares ficam verdes ou vermelhos
export const GAIN_MS = 1200; // os sacos de quem acertou crescem
export const ALARM_MS = 1700; // alarme: quem errou foi apanhado
export const CAGE_MS = 2150; // cai a jaula…
export const CAGE_FALL_MS = 350; // …e bate no chão
export const TOSS_MS = 2750; // o saco de quem foi apanhado voa para a mesa
export const FLIGHT_MS = 650; // tempo no ar (sacos para a mesa, moedas para quem sai)
// Última pergunta: quem acertou sai logo a seguir
export const FINAL_EXIT_MS = 3600;

// Revelação das decisões (ms)
export const SHOW_MS = 900; // todas ao mesmo tempo: SAI ou FICA
export const EXIT_MS = 1700; // quem sai arranca a correr com o saco
export const RUN_MS = 1500; // e chega cá fora
export const SHARE_MS = 3400; // a mesa reparte-se por quem saiu (a contar do EXIT: SHARE_MS - EXIT_MS)
// os pontos de quem saiu contam-se quando as moedas chegam
export const BANK_MS = SHARE_MS + FLIGHT_MS;
export const CLOSE_MS = 5200; // fim do assalto: diz-se o que fica na mesa

// Marcos de quem sai, conforme saia numa revelação de decisões ou na última pergunta.
export const exitMarks = (final) => {
  const exit = final ? FINAL_EXIT_MS : EXIT_MS;
  return { exit, share: exit + SHARE_MS - EXIT_MS, bank: exit + BANK_MS - EXIT_MS, close: exit + CLOSE_MS - EXIT_MS };
};

// Lugar de cada equipa dentro do cofre: uma fila; com mais de 5, em ziguezague.
export function insideSlot(index, count) {
  const zigzag = count > 5;
  const spacing = Math.min(1.3, 8.1 / Math.max(1, count));
  const x = TABLE.x + (index - (count - 1) / 2) * spacing;
  return [x, 0, zigzag ? (index % 2 ? -0.62 : 0.3) : 0];
}

// Lugar cá fora: até 4 numa fila, mais do que isso em duas, desencontradas.
export function outsideSlot(index, count) {
  const perRow = count > 4 ? Math.ceil(count / 2) : count;
  const row = index < perRow ? 0 : 1;
  const col = row ? index - perRow : index;
  const spacing = Math.min(1.1, 3.0 / Math.max(1, perRow - 1));
  // a fila de trás fica nos intervalos da da frente, para se verem as caras
  const x = (OUT.x0 + OUT.x1) / 2 + 0.15 + (col - (perRow - 1) / 2) * spacing + (row ? spacing * 0.5 : 0) - (perRow < count ? spacing * 0.25 : 0);
  return [Math.min(OUT.x1 - 0.45, x), 0, row ? -0.95 : 0.75];
}

// Onde fica o saco em relação aos pés de quem o tem (à direita, um pouco à frente).
export const BAG_AT = [0.4, 0, 0.3];
// Tamanho do saco conforme o que leva: vê-se crescer, mas nunca tapa o vizinho.
export const bagSize = (value) => (value > 0 ? 0.2 + 0.2 * Math.sqrt(Math.min(1, value / 320)) : 0.13);

// ── Câmara ──
export const SHOT = { center: [0.05, 1.62, 0.4], width: 13.7, height: 4.1, depth: 2.6, elevation: 0.3 };
