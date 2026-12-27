import batoteiro from './batoteiro';
import cadeia from './cadeia';
import chaoCai from './chaoCai';
import interprete from './interprete';
import oQueEIsto from './oQueEIsto';
import salto from './salto';
import theFloor from './theFloor';

// Rondas com PALCO 3D próprio. Cada entrada (display3d/rounds/<ronda>/index.js):
//   Stage   componente r3f desenhado dentro do Canvas no lugar dos pódios e do
//           apresentador — recebe { round, teams, reducedMotion }
//   Hud     camada DOM por cima — recebe { round }
//   direct  (round) => { shot, lighting, … } para o realizador (useShowDirector).
//           `shot` pode ser um nome do CameraRig ou uma caixa
//           { center, width, height, depth?, elevation, azimuth?, region }
//   studio  false = o palco traz o seu próprio cenário e luzes (sem estúdio)
//   camera  false = o palco move a câmara sozinho (sem CameraRig)
// Fases comuns (intro, 3-2-1, escolha de tema, classificação) continuam no
// estúdio normal. Ronda sem entrada (ou null) = cena 2D num painel.
const ROUND_STAGES = { batoteiro, cadeia, chaoCai, interprete, oQueEIsto, salto, theFloor };

export const stageFor = (roundType) => ROUND_STAGES[roundType] || null;
