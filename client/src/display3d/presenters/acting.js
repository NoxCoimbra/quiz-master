// O que faz o apresentador enquanto apresenta: decide, a cada frame, que clip toca, para
// onde olha e se dá uns passos. Sem React nem three; o acaso vem de fora (testável).
//
// Regras: nunca dança; abre cada momento com a reação certa (OPENING) e depois vai
// variando — gestos a falar só enquanto há voz, afazeres calmos nos silêncios, e não
// repete o último. Quando há alguém para apontar, volta à marca e fica quieto.

// duração dos clips (tools/presenter/animate.py); loop = pode ficar a repetir
export const ACTS = {
  Idle: { seconds: 4, loop: true },
  Talk: { seconds: 4, loop: true },
  Talk2: { seconds: 4, loop: true },
  Talk3: { seconds: 4.6, loop: true },
  Think: { seconds: 6, loop: true },
  Applaud: { seconds: 2, loop: true },
  Intro: { seconds: 3.4 },
  Ask: { seconds: 3.55 },
  Correct: { seconds: 2.55 },
  Wrong: { seconds: 3.4 },
  Laugh: { seconds: 3.2 },
  Card: { seconds: 3.4 },
  Glasses: { seconds: 2.2 },
  Point: { seconds: 2.55 },
  LookAround: { seconds: 3.55 },
};
const FADE = 0.28; // s: uma reação larga o palco um pouco antes de acabar

const OPENING = { intro: 'Intro', asking: 'Ask', correct: 'Correct', wrong: 'Wrong', celebrate: 'Applaud', taunt: 'Laugh' };
const TALKING = ['Talk', 'Talk2', 'Talk3'];
const QUIET = {
  thinking: ['Think', 'Card', 'Glasses', 'LookAround', 'pace', 'pace'],
  celebrate: ['Applaud', 'Applaud', 'LookAround', 'pace'],
  default: ['Card', 'Glasses', 'LookAround', 'LookAround', 'pace', 'pace'],
};
const LATE = 2.5; // s: reação que esperou mais do que isto (vinha a caminho) já não faz sentido
const HUSH = 0.35; // s de silêncio entre frases que ainda contam como estar a falar
const MIN_WALK = 0.6; // m: menos do que isto não se anda, dá-se um jeito ao corpo

export function createActing(random = Math.random) {
  const s = { mood: null, focus: null, queue: [], act: 'Idle', time: 0, until: 1.2, last: null, offset: 0, still: 0, quiet: 9, gaze: null, gazeFor: 0, firm: false };
  // firm: fica até ao fim, haja ou não voz (reações e gestos de uma vez só)
  const start = (act, seconds = ACTS[act].seconds, firm = false) => {
    const { loop, seconds: whole } = ACTS[act];
    const time = loop && act === s.act ? s.time : 0; // continuar no mesmo ciclo não o recomeça
    Object.assign(s, { act, time, until: loop ? time + seconds : whole - FADE, firm: firm || !loop });
  };
  const choose = (list) => {
    const fresh = list.filter((one) => one !== s.last);
    const pick = (fresh.length ? fresh : list)[Math.floor(random() * (fresh.length || list.length))];
    s.last = pick;
    return pick;
  };
  // passo seguinte: um ponto do espaço livre a uma distância que se veja
  const pace = ([low, high]) => {
    if (s.still > 0) return false;
    const spots = [low, high, (low + high) / 2].filter((x) => Math.abs(x - s.offset) >= MIN_WALK);
    if (!spots.length) return false;
    s.offset = spots[Math.floor(random() * spots.length)];
    return true;
  };

  // moving: ainda vai a caminho · roam [mín, máx]: metros livres para cada lado da marca
  // focus: identifica quem está em destaque (muda → aponta-se) · teams: quantas há para olhar
  return function update(delta, { mood, talking, moving, roam, focus, teams, reducedMotion }) {
    s.time += delta;
    s.still = Math.max(0, s.still - delta);
    s.quiet = talking ? 0 : s.quiet + delta;
    const speaking = s.quiet < HUSH;

    if (mood !== s.mood || focus !== s.focus) {
      const reaction = mood !== s.mood ? OPENING[mood] : null;
      const point = focus && focus !== s.focus ? 'Point' : null;
      Object.assign(s, { mood, focus });
      const queue = [reaction, point].filter(Boolean);
      if (queue.length) {
        s.queue = queue.map((act) => ({ act, age: 0 }));
        s.offset = 0; // para reagir e apontar vai-se à marca, e fica-se lá um bocado
        s.still = 4 + queue.length * 2.5;
      }
    }
    if (reducedMotion) {
      Object.assign(s, { act: speaking ? 'Talk' : 'Idle', offset: 0, queue: [], gaze: null });
      return s;
    }

    // olhar: público, uma equipa ao calhas, ou quem está em destaque (null)
    s.gazeFor -= delta;
    if (s.gazeFor < 0) {
      s.gazeFor = 1.8 + random() * 3;
      const roll = random();
      s.gaze = roll < 0.4 ? 'audience' : roll < 0.7 && teams ? Math.floor(random() * teams) : null;
    }

    if (moving) {
      for (const cue of s.queue) cue.age += delta;
      s.queue = s.queue.filter((cue) => cue.age < LATE);
      // a caminho manda o passo; por baixo fica a pose em que vai parar
      if (s.act !== 'Idle') start('Idle', 0.4);
      s.time = 0;
      return s;
    }
    if (s.firm && s.time < s.until) return s;
    if (s.queue.length) {
      const { act } = s.queue.shift();
      start(act, 3.2, true);
      if (act === 'Point') s.gaze = null;
      return s;
    }
    const talks = TALKING.includes(s.act);
    if (s.time < s.until && talks === speaking) return s;
    if (speaking) {
      // de vez em quando fala a andar (WalkTalk)
      if (talks && random() < 0.4 && pace(roam)) return s;
      const act = choose(TALKING);
      start(act, ACTS[act].seconds * (random() < 0.5 ? 1 : 0.6));
      return s;
    }
    if (s.act !== 'Idle') {
      start('Idle', 0.7 + random() * 1.3);
      return s;
    }
    const list = QUIET[mood] || QUIET.default;
    let act = choose(list);
    if (act === 'pace' && !pace(roam)) act = choose(list.filter((one) => one !== 'pace'));
    if (act !== 'pace') start(act, act === 'Applaud' ? 2.4 + random() * 1.6 : undefined);
    return s;
  };
}

// Quanto pode andar para cada lado sem se meter à frente de ninguém nem sair do plano.
// `slots`: lugares das equipas (formation.js).
const BODY = 0.55;
export function freeSpace(mark, slots, { most = 1.15, outwards = 0.1 } = {}) {
  const [x, , z] = mark.position;
  // nas pontas do palco só se anda para dentro
  let low = x < -2 ? -outwards : -most;
  let high = x > 2 ? outwards : most;
  for (const { position, bare, size = 1, scale = 1 } of Object.values(slots)) {
    if (position[1] < -1 || Math.abs(position[2] - z) > 1.7) continue;
    const half = (bare ? 0.45 * scale : 0.72 * size) + BODY;
    const dx = position[0] - x;
    if (dx > 0) high = Math.min(high, dx - half);
    else low = Math.max(low, dx + half);
  }
  return [Math.min(0, low), Math.max(0, high)];
}
