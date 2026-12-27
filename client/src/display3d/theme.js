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
  title: { fill: CREAM, shadow: 'rgba(8,28,40,0.95)' },
  podium: { body: '#6b3f22', screen: DEEP, score: MUSTARD, offBody: '#4a5a60', offText: '#8ba0a6', offBand: '#5f7178', offFigure: '#3b4d54' },
  badge: { answered: ORANGE, queued: '#4fb3c9', other: '#3d6472', dark: DEEP },
  confetti: [ORANGE, MUSTARD, CREAM, TEAL, '#e98a3c', '#4fb3c9'],

  // Cores dos palcos próprios das rondas (display3d/rounds/<ronda>/)
  rounds: {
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
    oQueEIsto: { frame: '#6b3f22', trim: MUSTARD, frameWin: '#2f8a4c', frameMiss: '#c9401c', screen: '#02080c', easel: '#6b4a2f', halo: CREAM },
    salto: {
      skyTop: '#1c6f86', skyMid: '#7cc0bf', horizon: '#f7dfae', haze: '#f0c99a', sun: '#ffe9b8',
      lightSky: '#fff4dc', lightGround: '#8a5a3c',
      rock: '#b5562f', rockTop: '#cf7a45', rockDark: '#7d3a22', mesa: '#c98a5e', abyss: '#5b3a3a',
      runway: '#8fa3a6', runwaySide: '#5d7074', runwayMark: '#6f8589', line: CREAM, edge: ORANGE,
      fog: '#f3ead6', fogPuff: '#fff8e8', post: '#6b4a2f', board: CREAM, boardText: DEEP,
      safe: '#2f8a4c', over: '#c9401c',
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
