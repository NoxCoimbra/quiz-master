import { HOST_POSITION, podiumHalfWidth, podiumSlot } from './layout';

// ── Marcações de palco ────────────────────────────────────────────────
// Onde fica cada equipa e o apresentador em cada cena do estúdio, e que plano
// a câmara faz. São sempre os mesmos atores: mudar de cena é mudar de marca, e
// Podiums/HostSpot levam-nos a pé até lá.
//   slots[teamId]  { position, rotationY, size, bare, scale, rise }
//                  bare = sem pódio (o móvel desce pelo chão); scale = tamanho da
//                  personagem quando está sem pódio; size = escala do pódio todo
//   shot           nome de um plano do CameraRig ou uma caixa própria

const HOST = { position: [HOST_POSITION[0], 0, HOST_POSITION[2]], rotationY: 0 };
export const MAX_RISE = 1.9;

// Tábua de temas (e painel do Reflexo): centro em y e largura/altura do quadro.
export const BOARD = { y: 4.22, z: -1.6, width: 8.9, height: 3.1 };
export const RECAP = { y: 4.85, z: -1.6, width: 12.9, height: 4.2 };
export const CHOOSER = { x: -6, top: 0.42, z: 0.6 };
export const THIEF_TOP = 0.42;
export const SAFE_Y = 3.62;

const spread = (index, count, step) => (index - (count - 1) / 2) * step;

function arc(teams) {
  return Object.fromEntries(teams.map((team, i) => [team.teamId, { ...podiumSlot(i, teams.length), size: 1 }]));
}

// Lobby com mais de quatro equipas: duas filas, a de trás em colunas, para que
// toda a gente se veja em grande ao lado do QR.
function grandstand(teams) {
  return Object.fromEntries(
    teams.map((team, i) => {
      const back = i >= 4;
      const side = i % 2 ? 1 : -1;
      const x = side * ((back ? 2.9 : 1.98) + (Math.floor(i / 2) % 2) * 1.85);
      return [team.teamId, { position: [x, 0, back ? -1.2 : 0.9], rotationY: -x * 0.05, size: 1, rise: back ? 1.04 : 0 }];
    })
  );
}

// Plateia: todos de pé numa fila à frente, sem pódios.
function crew(teams, { centre = 0, halfWidth = 4.6, scale = 0.72 } = {}) {
  const step = Math.min(1.5, (halfWidth * 2) / Math.max(1, teams.length - 1));
  return Object.fromEntries(
    teams.map((team, i) => [team.teamId, { position: [centre + spread(i, teams.length, step), 0, 1.3], rotationY: 0, bare: true, scale }])
  );
}

function columns(order, step) {
  return Object.fromEntries(order.map((id, i) => [id, { position: [spread(i, order.length, step), 0, 0], rotationY: 0, size: 1.12 }]));
}

const TITLED = { x0: 0.02, x1: 0.98, y0: 0.19, y1: 0.98 };

export function formation(scene, { teams, order, landed, chooserId, thiefId }) {
  const count = teams.length;
  switch (scene) {
    case 'lobby':
      if (count <= 4) return { slots: arc(teams), host: HOST, shot: null };
      return {
        slots: grandstand(teams),
        host: { position: [0, 0, 0.4], rotationY: 0 },
        shot: { center: [0, 2.95, 0], width: 11.4, depth: 1.2, height: 6.2, elevation: 0.06, region: { x0: 0.35, x1: 0.99, y0: 0.04, y1: 0.97 } },
      };
    case 'intro': {
      // o palco é do apresentador: as equipas esperam debaixo do chão e sobem no 3-2-1
      const slots = arc(teams);
      for (const slot of Object.values(slots)) slot.position = [slot.position[0], -3.6, slot.position[2]];
      return { slots, host: HOST, shot: null };
    }
    case 'category': {
      const slots = crew(teams, { centre: -0.35, halfWidth: 4.25 });
      if (landed && slots[chooserId]) {
        slots[chooserId] = { position: [CHOOSER.x, CHOOSER.top, CHOOSER.z], rotationY: 0.45, bare: true, scale: 1.02, leap: 0.9 };
      }
      return {
        slots,
        host: { position: [6.25, 0, 0.4], rotationY: -0.35 },
        shot: { center: [0, 3.05, 0], width: 14.6, depth: 1, height: 6.3, elevation: 0.05, region: TITLED },
      };
    }
    case 'recap':
      return {
        slots: crew(teams, { centre: -0.7, halfWidth: 5.4 }),
        host: { position: [6.2, 0, 1], rotationY: -0.3 },
        shot: { center: [0, 3.35, 0], width: 14.4, depth: 1.2, height: 7.5, elevation: 0.04, region: { ...TITLED, y0: 0.165 } },
      };
    case 'stakes':
      return {
        slots: arc(teams),
        host: HOST,
        shot: { center: [0, 2.2, 0], width: Math.max(9, podiumHalfWidth(count) * 2), depth: count ? podiumSlot(0, count).position[2] + 0.35 : 0, height: 4.5, elevation: 0.05, region: { x0: 0.02, x1: 0.98, y0: 0.2, y1: 0.85 } },
      };
    case 'steal': {
      const victims = teams.filter((team) => team.teamId !== thiefId);
      const step = victims.length <= 4 ? 1.9 : 1.55;
      const row = Math.max(0, victims.length - 1) * step + 1.4;
      const width = 2.6 + row + 3.5;
      const left = -width / 2;
      const slots = Object.fromEntries(
        victims.map((team, i) => [team.teamId, { position: [left + 2.6 + 0.7 + i * step, 0, 0], rotationY: 0, size: 1.05 }])
      );
      slots[thiefId] = { position: [left + 1.1, THIEF_TOP, 0.9], rotationY: 0.6, bare: true, scale: 1.05, leap: 0.9 };
      return {
        slots,
        host: { position: [left + 2.6 + row + 1.95, 0, 0.2], rotationY: -0.4 },
        shot: { center: [0, 2.05, 0], width, depth: 0.9, height: 4.5, elevation: 0.06, region: { ...TITLED, y1: 0.95 } },
      };
    }
    case 'scoreboard':
    case 'intermission': {
      const step = count <= 5 ? 2.1 : 1.72;
      const slots = columns(order, step);
      const half = (Math.max(0, count - 1) * step) / 2 + 0.75;
      const width = half * 2 + 2.9;
      // as colunas puxadas para a esquerda: o apresentador comenta da ponta direita
      for (const slot of Object.values(slots)) slot.position[0] -= 1.45;
      return {
        slots,
        host: { position: [half + 0.15, 0, 0.3], rotationY: -0.35 },
        shot: { center: [0, 2.6, 0], width, depth: 0.7, height: 5.5, elevation: 0.05, region: TITLED },
      };
    }
    case 'victory': {
      // pódio clássico: 1.º ao meio, 2.º à esquerda, 3.º à direita, e por aí fora
      const places = [];
      order.forEach((id, i) => (i % 2 ? places.unshift(id) : places.push(id)));
      const step = count <= 5 ? 2.1 : 1.72;
      const slots = columns(places, step);
      const right = Math.max(...Object.values(slots).map((slot) => slot.position[0]), 0);
      for (const slot of Object.values(slots)) slot.position[0] -= 0.9;
      const width = Math.max(0, count - 1) * step + 1.5 + 2.6;
      return {
        slots,
        host: { position: [right + 1.1, 0, 0.4], rotationY: -0.35 },
        shot: { center: [0.3, 2.95, 0], width, depth: 0.7, height: 6.1, elevation: 0.03, region: { x0: 0.02, x1: 0.98, y0: 0.175, y1: 0.83 } },
      };
    }
    default:
      return { slots: arc(teams), host: HOST, shot: null };
  }
}
