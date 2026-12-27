// Deslocações das personagens, em matemática pura: dado um percurso e os segundos
// desde a partida, diz onde está, para onde vira, a que velocidade vão os pés e que
// clip toca. Sem estado: a mesma hora dá sempre a mesma pose (TV recarregada a meio).

// Marcos dos clips (tools/players/moves.py)
export const CLIP = {
  takeOff: 0.42, // JumpStart: larga o chão
  crouch: 0.12, // JumpStart: daqui para a frente já se vê o balanço
  land: 0.42, // Land: de volta ao repouso
  release: 0.5, // Throw: abre a mão
  header: 0.3, // Header: toca na bola
  pull: 0.55, // PullLever: a alavanca começa a descer
  slam: 0.26, // SlamButton: bate no botão
};

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ACCEL = 0.22; // s a ganhar velocidade
const BRAKE = 0.26; // s a travar
const PACE = { walk: 1.35, run: 3.1 }; // unidades/s
const GRAVITY = 14;

// caminho mais curto entre dois ângulos
export const turnTo = (from, to, k) => from + (((((to - from) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k;

const flat = (a, b) => Math.hypot(b[0] - a[0], b[2] - a[2]);
const between = (a, b, k) => a.map((value, i) => lerp(value, b[i], k));

// Troço no chão (um ou mais pontos seguidos) com velocidade em trapézio e curvas
// arredondadas. `within`: tem de caber nestes segundos.
function groundLeg(points, { pace, within }) {
  const marks = [0];
  for (let i = 1; i < points.length; i++) marks.push(marks[i - 1] + flat(points[i - 1], points[i]));
  const distance = marks[marks.length - 1];
  const onLine = (s) => {
    let i = 1;
    while (i < points.length - 1 && s > marks[i]) i++;
    return between(points[i - 1], points[i], clamp01((s - marks[i - 1]) / (marks[i] - marks[i - 1] || 1)));
  };
  const spot = (s) => {
    const cut = Math.min(0.5, s, distance - s);
    if (points.length < 3 || cut <= 0) return onLine(s);
    return between(between(onLine(s - cut), onLine(s + cut), 0.5), onLine(s), 0.5);
  };
  // um passo curto para longe da câmara dá-se às arrecuas, sem virar as costas
  const [dx, dz] = [points[points.length - 1][0] - points[0][0], points[points.length - 1][2] - points[0][2]];
  const sign = distance < 1.25 && dz < 0 && Math.abs(dx) < -dz ? -1 : 1;
  // direção e quanto o corpo avança por metro de percurso (nas curvas corta caminho)
  const tangent = (s) => {
    const [from, to] = [Math.max(0, s - 0.06), Math.min(distance, s + 0.06)];
    const [a, b] = [spot(from), spot(to)];
    return { heading: Math.atan2(sign * (b[0] - a[0]), sign * (b[2] - a[2])), ratio: flat(a, b) / (to - from || 1) };
  };
  const gait = pace || (distance > 1.25 ? 'run' : 'walk');
  let speed = PACE[gait] ?? gait;
  if (within) speed = Math.max(speed, distance / Math.max(0.1, within - (ACCEL + BRAKE) / 2));
  speed = Math.min(speed, distance / ((ACCEL + BRAKE) / 2));
  const seconds = distance / speed + (ACCEL + BRAKE) / 2;
  return {
    seconds,
    enter: tangent(0).heading,
    exit: tangent(distance).heading,
    at(t) {
      const tilt = Math.min(1, speed / 2.5);
      let done;
      let now = speed;
      let lean = 0;
      if (t < ACCEL) {
        now = (speed * t) / ACCEL;
        done = (now * t) / 2;
        lean = 0.1 * tilt * Math.sin((t / ACCEL) * Math.PI);
      } else if (t < seconds - BRAKE) done = speed * (t - ACCEL / 2);
      else {
        const left = Math.max(0, seconds - t);
        now = (speed * left) / BRAKE;
        done = distance - (now * left) / 2;
        lean = -0.14 * tilt * Math.sin((left / BRAKE) * Math.PI);
      }
      const [x, y, z] = spot(done);
      const { heading, ratio } = tangent(done);
      return { x, y, z, speed: now * ratio * sign, lean: lean * sign, action: null, heading };
    },
  };
}

// Salto: agacha, voa em arco, aterra amortecendo.
function jumpLeg(from, to, { leap, air, strafe }) {
  const distance = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const rise = to[1] - from[1];
  const peak = typeof leap === 'number' ? leap : Math.max(0.45, Math.abs(rise) * 0.35 + distance * 0.12);
  const flight = air ?? Math.min(1.05, 0.5 + 0.07 * distance + 0.08 * Math.abs(rise));
  const wind = CLIP.takeOff - CLIP.crouch;
  return {
    seconds: wind + flight + CLIP.land,
    ...(distance > 0.4 && !strafe ? { enter: Math.atan2(to[0] - from[0], to[2] - from[2]), exit: Math.atan2(to[0] - from[0], to[2] - from[2]) } : null),
    at(t) {
      const u = clamp01((t - wind) / flight);
      const action = t < wind ? { name: 'JumpStart', time: CLIP.crouch + t }
        : t < wind + flight ? { name: 'JumpAir', time: t - wind }
        : { name: 'Land', time: t - wind - flight };
      return { x: lerp(from[0], to[0], u), y: lerp(from[1], to[1], u) + 4 * peak * u * (1 - u), z: lerp(from[2], to[2], u), speed: 0, lean: 0, action };
    },
  };
}

// Queda livre; ao chegar ao fundo cai de pé, amassado.
function fallLeg(from, to) {
  const drop = Math.max(0.01, from[1] - to[1]);
  const flight = Math.sqrt((2 * drop) / GRAVITY);
  return {
    seconds: flight + CLIP.land,
    at(t) {
      const u = clamp01(t / flight);
      return {
        x: lerp(from[0], to[0], u), y: Math.max(to[1], from[1] - (GRAVITY * t * t) / 2), z: lerp(from[2], to[2], u), speed: 0, lean: 0,
        action: t < flight ? { name: 'Fall', time: t } : { name: 'Land', time: t - flight },
      };
    },
  };
}

// points: [[x, y, z], …]. Pontos à mesma altura percorrem-se pelo chão; com desnível
// (ou `leap`) salta; com `fall` cai.
//   pace 'walk' | 'run' | número · within segundos para cada troço de chão
//   leap true | altura do arco · fall · air segundos no ar · strafe salta sem se virar
export function planTravel(points, options = {}) {
  const legs = [];
  let start = 0;
  const add = (leg) => {
    legs.push({ ...leg, start });
    start += leg.seconds;
  };
  let walk = [points[0]];
  const flush = () => {
    if (walk.length < 2) return;
    if (legs.length) start -= 0.24; // sai da aterragem já a correr
    add(groundLeg(walk, options));
  };
  for (const to of points.slice(1)) {
    const from = walk[walk.length - 1];
    const dy = to[1] - from[1];
    if (Math.hypot(flat(from, to), dy) < 0.02) continue;
    if (Math.abs(dy) <= 0.2 && !options.leap) {
      if (flat(from, to) > 0.02) walk.push(to);
      continue;
    }
    flush();
    add(options.fall && dy < 0 ? fallLeg(from, to) : jumpLeg(from, to, options));
    walk = [to];
  }
  flush();
  const [first, end] = [points[0], points[points.length - 1]];
  const rest = ([x, y, z], turn) => ({ x, y, z, speed: 0, lean: 0, action: null, moving: false, turn });
  return {
    seconds: start,
    // `turn0` e `turn1`: para onde está virada antes e depois
    at(t, turn0 = 0, turn1 = 0) {
      if (legs.length && t < 0) return rest(first, turn0);
      const last = legs[legs.length - 1];
      if (!last || t >= start) {
        const back = clamp01((t - start) / 0.28);
        return rest(end, last?.exit === undefined ? turn1 : turnTo(last.exit, turn1, back * back * (3 - 2 * back)));
      }
      const leg = legs.findLast((one) => one.start <= t);
      const before = legs[legs.indexOf(leg) - 1];
      const local = t - leg.start;
      const pose = leg.at(local);
      const k = clamp01(local / 0.16);
      const coming = before ? before.exit ?? turn1 : turn0;
      return { ...pose, moving: true, turn: turnTo(coming, pose.heading ?? leg.exit ?? (before ? coming : turn1), k * k * (3 - 2 * k)) };
    },
  };
}
