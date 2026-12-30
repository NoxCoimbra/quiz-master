// Tema do modo animado — ÚNICO sítio com cores do estúdio 3D e do HUD.
// Para outro visual: criar outro objeto com a mesma forma e exportá-lo como THEME.
// O modo clássico e os telemóveis não usam nada disto.

const NAVY = '#0f2a3a';
const DEEP = '#081c28';
const TEAL = '#2a9d8f';
const PINE = '#1f7a70';
const MUSTARD = '#f2b134';
const ORANGE = '#e4572e';
const CREAM = '#f6ecd4';

// Televisão dos anos 70: azul-petróleo, mostarda, laranja queimado e creme.
const RETRO_TV = {
  // variáveis do @theme (index.css) redefinidas só dentro do HUD animado
  hud: {
    '--tv-cream': CREAM,
    '--color-stage-950': NAVY,
    '--color-stage-900': '#13354a',
    '--color-stage-800': '#1a4459',
    '--color-stage-700': '#24586d',
    '--color-stage-line': MUSTARD,
    '--color-accent': MUSTARD,
    '--color-accent-deep': ORANGE,
    // mesmos matizes que os botões nos telemóveis, em tons da época
    '--color-answer-0': '#1d6fa5',
    '--color-answer-1': '#d14a1f',
    '--color-answer-2': '#2f8a4c',
    '--color-answer-3': MUSTARD,
  },
  answerText: ['#ffffff', '#ffffff', '#ffffff', DEEP],

  background: DEEP,
  stripes: [ORANGE, MUSTARD, CREAM], // arcos à volta do sol
  sparkles: '#ffe2a8',
  truss: '#6b4a2f',
  lamp: '#3a2617',
  sky: '#f3efe2', // luz de enchimento (hemisfério)
  ground: '#17404a',
  key: '#ffeed6', // tungsténio
  floor: { centre: '#2d94a0', mid: '#13566d', edge: '#07202e', line: 'rgba(246,236,212,0.13)', ring: ORANGE },
  dais: { side: ORANGE, top: '#17536a' },
  title: { fill: CREAM, accent: MUSTARD, relief: ORANGE },
  podium: { body: '#6b3f22', screen: DEEP, score: MUSTARD, offBody: '#4a5a60', offText: '#8ba0a6', offBand: '#5f7178', offFigure: '#3b4d54' },
  badge: { answered: ORANGE, queued: '#4fb3c9', other: '#3d6472', dark: DEEP },
  bubble: { fill: CREAM, line: ORANGE, ink: DEEP },
  medal: ['#f7c843', '#d7dde0', '#d08a4a', '#24586d'], // 1.º, 2.º, 3.º, resto
  crown: '#ffd24a',
  board: { frame: '#6b3f22', inset: '#3a2214', trim: MUSTARD, bulb: '#fff1bf', bulbOff: '#8a5a20', back: ORANGE, backAlt: MUSTARD, paper: CREAM, ink: DEEP, good: '#2f8a4c', bad: '#c9401c' },
  safe: { body: '#3f6473', door: '#5d8796', inside: DEEP, trim: MUSTARD, lamp: '#5fd08a', lampOff: '#7a3a2a', rope: '#cfd6d8', tag: CREAM },
  drum: { side: ORANGE, band: CREAM, top: MUSTARD },
  coin: '#ffcf4a',
  confetti: [ORANGE, MUSTARD, CREAM, TEAL, '#e98a3c', '#4fb3c9'],

  // Cores dos palcos próprios das rondas (display3d/rounds/<ronda>/)
  rounds: {
    batoteiro: { wall: '#b9a67c', wallLine: '#94825c', wallBand: ORANGE, wallText: '#5e3d26', step: '#6b3f22', edge: MUSTARD, shade: '#1f7a70', bulb: '#ffe2a8', bulbOff: '#22323b', alarm: '#ff3b2a', cage: '#d8dde0', mask: '#10181d', missed: '#8ba0a6', box: '#e4572e', paper: CREAM },
    mentiraColetiva: { floor: '#6b3f22', top: '#8a5a2f', edge: MUSTARD, back: '#1f7a70', stripe: '#1a665e', nose: '#e8b98a', tip: '#d8735a', paper: CREAM, ink: '#3d6472' },
    interprete: { riser: '#6b3f22', riserTop: '#17536a', edge: MUSTARD, podium: ORANGE, podiumTop: '#24586d', pit: '#02080c', metal: '#cfd6d8', mic: '#2b2f33', card: CREAM, cardBack: '#a5401f', cardInk: DEEP, bubble: CREAM, bubbleInk: DEEP, off: '#24586d', ready: MUSTARD, right: '#5fd08a', wrong: '#ff3b2a', wave: MUSTARD },
    cadeia: { post: '#6b3f22', beam: '#8a5a2f', stripe: MUSTARD, drum: ORANGE, trolley: TEAL, hook: '#cfd6d8', rust: '#c9401c', spark: '#ffd266', gold: MUSTARD, shackle: '#e8ecee', board: DEEP, digit: MUSTARD, digitCard: '#13354a', pit: '#02080c', rim: ORANGE, beamLight: CREAM },
    bomb: {
      background: '#2a1710', wall: '#8a4a22', wallRing: '#c9762f', wallDot: '#e0a03a', wallCore: '#5a2d18', sky: '#ffe9c8', ground: '#5a3020',
      floor: '#5c3520', rugA: '#d9822f', rugB: CREAM, rugC: '#8a3a1c', rugEdge: '#6b2f18', sofa: '#1f7a70', sofaBack: '#2a9d8f', lamp: '#ffdf9a',
      piping: CREAM, bomb: '#1b1e26', band: ORANGE, fuse: '#d9c08a', spark: '#ffd24a', fire: '#f0562a', smoke: '#3b3a40', smokeLight: '#8d8783',
    },
    reflex: {
      idle: '#1d6d78', match: '#25a05a', miss: '#d03a24', rayDark: 0.62, floor: '#0e3340', cabinet: '#6b3f22', trim: MUSTARD, face: '#fdf4dc', faceText: DEEP,
      bulbOff: '#5a4326', bulb: '#ffd98a', button: '#d8321f', buttonBase: CREAM, plinth: '#143d4c', dust: ['#fff8e8', '#e9dcc0'], sky: '#fff4dc', ground: '#1a4a58',
    },
    finalCountdown: {
      background: '#1a0409', wallDark: '#3a0a10', wallLight: '#6e1714', dial: '#f2b134', hand: CREAM, surface: '#ff6a1f', surfaceHot: '#ffd15a', surfaceDark: '#a31f12',
      cap: CREAM, groove: 'rgba(0,0,0,0.38)', clamp: '#ffffff', stump: '#4a3a3c', beam: '#ffe2a8', correct: '#1f9a4c', wrong: '#d8321f', sky: '#ffd9b8', ground: '#7a1a10',
    },
    chaoCai: { yes: '#2f8a4c', no: '#c9401c', wait: '#1a4459', pit: '#02080c', rim: MUSTARD, sign: DEEP, signText: CREAM },
    ordering: { wood: '#6b3f22', beltTop: '#22323b', beltSide: '#13354a', trim: MUSTARD, machine: ORANGE, mouth: '#02080c', plate: CREAM, plateText: DEEP, screen: DEEP, lampOff: '#24465a', armed: MUSTARD, right: '#2f8a4c', wrong: '#c9401c', text: CREAM },
    wheel: { roxo: '#7b3fa0', roxoAlt: '#6a338c', amarelo: '#f2b92e', amareloAlt: '#e3a51c', roxoText: '#ffffff', amareloText: DEEP, line: CREAM, hub: ORANGE, cabinet: '#6b3f22', inset: '#8f5a30', trim: MUSTARD, bulbOn: '#fff1bf', bulbOff: '#8a5a20', pointer: ORANGE, metal: '#c9d2cf', tower: TEAL, coin: '#ffcf4a', gift: ORANGE, ribbon: CREAM },
    dart: { base: '#6b3f22', baseOff: '#3a4a51', string: CREAM, rail: '#6b4a2f', ringA: ORANGE, ringB: CREAM, bull: DEEP, body: '#c9d2cf', tip: '#f6ecd4', flight: ORANGE, mark: MUSTARD },
    oQueEIsto: { frame: '#6b3f22', trim: MUSTARD, frameWin: '#2f8a4c', frameMiss: '#c9401c', screen: '#02080c', easel: '#6b4a2f', halo: CREAM },
    salto: {
      skyTop: '#1c6f86', skyMid: '#7cc0bf', horizon: '#f7dfae', haze: '#f0c99a', sun: '#ffe9b8',
      lightSky: '#fff4dc', lightGround: '#8a5a3c',
      rock: '#b5562f', rockTop: '#cf7a45', rockDark: '#7d3a22', mesa: '#e6c596', pit: '#1c1014',
      runway: '#8fa3a6', runwayMark: '#6f8589', line: CREAM, edge: MUSTARD, board: CREAM, boardText: DEEP,
      safe: '#2f8a4c', over: '#c9401c', fell: '#ff8a6a', none: '#9fb0b4',
    },
    cofre: {
      wall: '#3f6473', wallLine: '#2b4855', drawer: '#5d8796', floor: '#24485a', floorAlt: '#1c3b4b', outFloor: '#2f8a4c', outWall: '#123243',
      door: '#8fa6ad', doorDark: '#5d7780', trim: MUSTARD, hazard: MUSTARD, hazardDark: DEEP, table: '#6b3f22', cloth: PINE,
      bag: '#d2ad74', bagTie: '#6b3f22', coin: '#ffcf4a', cage: '#d8dde0', alarm: '#ff3b2a', alarmOff: '#5a1f18',
      waiting: '#3d6472', decided: MUSTARD, right: '#5fd08a', wrong: '#ff3b2a', stay: '#4fb3c9',
      sign: ORANGE, signText: CREAM, exit: '#2f8a4c', banked: '#2f8a4c', caught: '#c9401c', ink: DEEP, paper: CREAM,
    },
    theFloor: { empty: '#22323b', dim: '#0b1a22', base: '#04121a', frame: CREAM, labelBg: 'rgba(8,28,40,0.88)', labelText: CREAM },
  },

  // Presets de luz escolhidos pelo realizador (useShowDirector).
  // wallA/wallB = raios do cenário; sun = disco atrás do apresentador
  lighting: {
    lobby: { spotA: MUSTARD, spotB: ORANGE, wallA: '#14485a', wallB: PINE, sun: MUSTARD, key: 2.0, fill: 1.0, spots: 45, beams: 0.12, sweep: 0.5, pulse: 0.15 },
    intro: { spotA: MUSTARD, spotB: '#ff8a4a', wallA: '#1b5a63', wallB: TEAL, sun: MUSTARD, key: 2.2, fill: 1.1, spots: 55, beams: 0.16, sweep: 0.9, pulse: 0.3 },
    countdown: { spotA: ORANGE, spotB: MUSTARD, wallA: '#0c2733', wallB: '#8a3216', sun: ORANGE, key: 1.2, fill: 0.6, spots: 70, beams: 0.22, sweep: 2.2, pulse: 1 },
    tense: { spotA: TEAL, spotB: '#3d86b8', wallA: '#0d2f42', wallB: '#17566a', sun: '#d9962a', key: 1.9, fill: 0.85, spots: 38, beams: 0.1, sweep: 0.25, pulse: 0.5 },
    correct: { spotA: '#5fd08a', spotB: MUSTARD, wallA: '#12513c', wallB: '#2f9a5c', sun: '#ffd266', key: 2.2, fill: 1.0, spots: 60, beams: 0.2, sweep: 1.4, pulse: 0.6 },
    wrong: { spotA: '#e2442a', spotB: '#a8321c', wallA: '#3a1712', wallB: '#8a2a18', sun: '#e4572e', key: 1.8, fill: 0.8, spots: 50, beams: 0.14, sweep: 0.15, pulse: 0.3 },
    standings: { spotA: '#4fb3c9', spotB: MUSTARD, wallA: '#14485a', wallB: '#22808a', sun: MUSTARD, key: 2.1, fill: 1.0, spots: 50, beams: 0.15, sweep: 0.8, pulse: 0.3 },
    celebrate: { spotA: MUSTARD, spotB: ORANGE, wallA: '#a5401f', wallB: '#dd8a2c', sun: CREAM, key: 2.3, fill: 1.1, spots: 75, beams: 0.24, sweep: 1.8, pulse: 0.8 },
    dim: { spotA: TEAL, spotB: ORANGE, wallA: '#0c2733', wallB: '#154250', sun: '#a8752a', key: 1.6, fill: 0.7, spots: 24, beams: 0.05, sweep: 0.2, pulse: 0.1 },
  },
};

export const THEME = RETRO_TV;
