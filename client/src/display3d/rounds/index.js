import batoteiro from './batoteiro';
import bomb from './bomb';
import cadeia from './cadeia';
import chaoCai from './chaoCai';
import cofre from './cofre';
import dart from './dart';
import finalCountdown from './finalCountdown';
import interprete from './interprete';
import mentiraColetiva from './mentiraColetiva';
import oQueEIsto from './oQueEIsto';
import ordering from './ordering';
import reflex from './reflex';
import salto from './salto';
import theFloor from './theFloor';
import wheel from './wheel';

// Rondas com PALCO 3D próprio. Cada entrada (display3d/rounds/<ronda>/index.js):
//   Stage   componente r3f desenhado dentro do Canvas no lugar dos pódios e do
//           apresentador — recebe { round, teams, reducedMotion }
//   Hud     camada DOM por cima — recebe { round }
//   direct  (round) => { shot, lighting, … } para o realizador (useShowDirector).
//           `shot` pode ser um nome do CameraRig ou uma caixa
//           { center, width, height, depth?, elevation, azimuth?, region }
//   studio  false = o palco traz o seu próprio cenário e luzes (sem estúdio)
//   camera  false = o palco move a câmara sozinho (sem CameraRig)
//   victoryShot  (só a finale) plano do vencedor: o Stage fica montado no fim do
//           jogo e recebe também { gameResult }, com round a null
// Fases comuns (intro, 3-2-1, escolha de tema, classificação) continuam no
// estúdio normal. Ronda sem entrada (ou null) = cena 2D num painel, com aviso na consola.
const ROUND_STAGES = {
  batoteiro, bomb, cadeia, chaoCai, cofre, dart, finalCountdown, interprete, mentiraColetiva, oQueEIsto, ordering, reflex, salto, theFloor, wheel,
};

export const stageFor = (roundType) => ROUND_STAGES[roundType] || null;
