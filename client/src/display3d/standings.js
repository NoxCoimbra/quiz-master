// ── Encenação do fim de ronda ─────────────────────────────────────────
// Guião no tempo das duas cenas de pontos, em ms desde que começam. É a mesma conta
// para quem desenha (useShowDirector, Podiums) e para quem fala (sound/hostBrain):
// assim o nome sai da boca do apresentador quando a equipa sobe. Puro, testado em Node
// (server/test/standings.test.js), que também garante que cabe em showConfig.dwell.
//
//   race   placar da ronda: sobem todas ao mesmo ritmo e cada uma para nos pontos que
//          fez; a última a parar foi a melhor da ronda
//   climb  classificação: do último ao primeiro, cada equipa sobe dos pontos antigos
//          para os novos e ultrapassa quem ficou para trás
//
// Plano: { kind, tracks, cues, marks, totalMs, … }
//   tracks[id]  { values, rises, signed?, soft? }: [[ms, valor], …] — pontos à vista (com
//               sinal, se forem os ganhos da ronda) e altura do pódio (0–1)
//   cues        [{ key, line, at, revealAt, teamIds, named, value }] — o que o apresentador diz:
//               `line` (id do guião, ou null = só balão) em `at`, os nomes em `revealAt`
//   marks       instantes em que muda alguma coisa além dos números

import { getLang } from '../i18n.js';

export const RECAP_MS = 7500; // quadro dos pares do Reflexo, antes dos pontos
const RACE = { startMs: 1200, endMs: 9000, afterRecapMs: 5200, loneMs: 1500, tailMs: 1700 };
const CLIMB = { startMs: 700, silentMs: 320, climberMs: 2100, moveMs: 900, tailMs: 1500 };
// tempo guardado para cada frase gravada (o teste hostVoiceTiming compara com os mp3)
export const PHRASE_MS = { ronda: 1900, subida: 1400, terceiro: 1400, segundo: 1400, primeiro: 1700 };
const NAME_MS = 950;
const MAX_NAMES = 3; // empates maiores do que isto não se leem em voz alta

const sum = (list) => list.reduce((total, n) => total + n, 0);
const unique = (list) => [...new Set(list)];
const variant = (group, after) => `${group}-${1 + (Math.abs(sum(Object.values(after))) % 2)}`;
const ranked = (ids, scores) => [...ids].sort((a, b) => scores[b] - scores[a]);
export const placeOf = (id, ids, scores) => 1 + ids.filter((other) => scores[other] > scores[id]).length;

// Valor de um traço [[ms, v], …] num instante. `soft` arranca e trava devagar.
export function valueAt(points, ms, soft = false) {
  if (ms <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [end, to] = points[i];
    if (ms >= end) continue;
    const [start, from] = points[i - 1];
    const u = (ms - start) / (end - start);
    return from + (to - from) * (soft ? u * u * (3 - 2 * u) : u);
  }
  return points[points.length - 1][1];
}

const finish = (plan, instants, totalMs) => ({ ...plan, totalMs, marks: unique(instants).sort((a, b) => a - b) });

// Placar da ronda. before = pontos à entrada da ronda (null: a TV não os viu — nesse
// caso conta os totais e não anuncia ninguém).
export function planRace({ ids, before, after, recap = false }) {
  const offset = recap ? RECAP_MS : 0;
  const start = offset + RACE.startMs;
  const end = offset + (recap ? RACE.afterRecapMs : RACE.endMs);
  const points = Object.fromEntries(ids.map((id) => [id, before ? after[id] - (before[id] ?? after[id]) : after[id]]));
  const levels = unique(Object.values(points).filter((v) => v > 0)).sort((a, b) => a - b);
  const top = levels[levels.length - 1] || 0;

  // a melhor sobe sozinha no fim; as outras param ao longo do caminho, espaçadas a
  // meio termo entre a proporção dos pontos e a ordem (para não pararem todas juntas)
  const runnerUp = levels[levels.length - 2];
  const stops = levels.map((level, i) => {
    if (level === top) return end;
    const share = ((i + 1) / (levels.length - 1) + level / runnerUp) / 2;
    return Math.round(start + (end - RACE.loneMs - start) * share);
  });
  const landed = {};
  const tracks = Object.fromEntries(ids.map((id) => {
    const mine = points[id];
    if (mine <= 0) {
      landed[id] = start + 600;
      return [id, { values: [[start, 0], [landed[id], mine]], rises: [[0, 0]], signed: !!before }];
    }
    const last = levels.indexOf(mine);
    landed[id] = stops[last];
    const values = [[start, 0], ...levels.slice(0, last + 1).map((level, i) => [stops[i], level])];
    return [id, { values, rises: values.map(([ms, v]) => [ms, v / top]), signed: !!before }];
  }));

  const cues = [];
  const best = ids.filter((id) => top > 0 && points[id] === top);
  if (before && ids.length > 1) {
    const cue = { key: 'best', at: end - PHRASE_MS.ronda, revealAt: end, teamIds: best, value: top, named: false };
    if (!top) Object.assign(cue, { key: 'nobody', line: 'placar-ronda-zero' });
    else if (best.length === ids.length) Object.assign(cue, { key: 'everyone', line: 'placar-ronda-todos' });
    else if (best.length > MAX_NAMES) cue.line = null;
    else Object.assign(cue, { named: true, line: best.length > 1 ? 'placar-ronda-empate' : variant('placar-ronda', after) });
    cues.push(cue);
  }
  const names = cues[0]?.named ? best.length : 1;
  return finish(
    { kind: 'race', signed: !!before, tracks, cues, landed, points, best, order: ranked(ids, before || after) },
    [...(recap ? [offset] : []), start, ...Object.values(landed), ...cues.flatMap((cue) => [cue.at, cue.revealAt])],
    end + NAME_MS * names + RACE.tailMs
  );
}

// Classificação geral, do último ao primeiro.
export function planClimb({ ids, before, after }) {
  const old = Object.fromEntries(ids.map((id) => [id, before?.[id] ?? after[id]]));
  const place = Object.fromEntries(ids.map((id) => [id, placeOf(id, ids, after)]));
  const groups = unique(Object.values(place)).sort((a, b) => b - a).map((rank) => ({ rank, teamIds: ids.filter((id) => place[id] === rank) }));
  const allTied = groups.length === 1 && ids.length > 1;
  const isNamed = ({ rank, teamIds }) => ids.length > 1 && !allTied && (rank === 1 ? teamIds.length <= MAX_NAMES : rank <= 3 && teamIds.length < MAX_NAMES);

  // quem mais lugares subiu, se não for já dito no pódio
  const jump = (id) => placeOf(id, ids, old) - place[id];
  const climber = groups.filter((group) => !isNamed(group)).flatMap((group) => group.teamIds)
    .filter((id) => !allTied && jump(id) >= 2).sort((a, b) => jump(b) - jump(a))[0];

  const cues = [];
  const steps = [];
  let t = CLIMB.startMs;
  for (const group of groups) {
    const { rank, teamIds } = group;
    let at = t;
    if (rank === 1) {
      const line = ids.length === 1 ? null : allTied ? 'placar-empate'
        : teamIds.length > MAX_NAMES ? 'placar-primeiro-multidao'
          : teamIds.length > 1 ? 'placar-primeiro-empate' : variant('placar-primeiro', after);
      at = t + PHRASE_MS.primeiro;
      cues.push({ key: allTied ? 'tied' : 'first', line, at: t, revealAt: at, teamIds, named: isNamed(group) });
      t = at + (isNamed(group) ? NAME_MS * teamIds.length : 0);
    } else if (isNamed(group)) {
      const name = rank === 2 ? 'segundo' : 'terceiro';
      at = t + PHRASE_MS[name];
      cues.push({ key: name, line: variant(`placar-${name}`, after), at: t, revealAt: at, teamIds, named: true });
      t = at + NAME_MS * teamIds.length + 100;
    } else if (teamIds.includes(climber)) {
      at = Math.max(t, CLIMB.climberMs);
      cues.push({ key: 'climber', line: 'placar-subida', at: at - PHRASE_MS.subida, revealAt: at, teamIds: [climber], named: true, value: jump(climber) });
      t = at + NAME_MS + 100;
    } else {
      t += CLIMB.silentMs;
    }
    steps.push({ rank, teamIds, at, end: at + CLIMB.moveMs });
  }

  // as alturas exageram as diferenças: entre 940 e 980 pontos também se vê quem subiu
  const all = [...Object.values(old), ...Object.values(after)].map((score) => Math.max(0, score));
  const top = Math.max(...all);
  const base = Math.min(...all) * 0.6;
  const height = (score) => (top > 0 ? (Math.max(0, score) - base) / (top - base) : 0);
  const tracks = Object.fromEntries(steps.flatMap(({ teamIds, at, end }) => teamIds.map((id) => {
    const values = [[at, old[id]], [end, after[id]]];
    return [id, { values, rises: values.map(([ms, score]) => [ms, height(score)]), soft: true }];
  })));
  const leaders = groups[groups.length - 1].teamIds;
  return finish(
    { kind: 'climb', tracks, cues, steps, old, after, ids, place, leaderIds: allTied || !(after[leaders[0]] > 0) ? [] : leaders },
    [...steps.flatMap((step) => [step.at, step.end]), ...cues.flatMap((cue) => [cue.at, cue.revealAt])],
    Math.max(t, steps[steps.length - 1].end) + CLIMB.tailMs
  );
}

// Como está o quadro num instante: ordem no palco, lugares já anunciados e quem vai à
// frente. Quem ainda não subiu continua no lugar (e com os pontos) de antes.
export function boardAt(plan, ms) {
  if (plan.kind === 'race') return { order: plan.order, ranks: {}, leaderIds: [], climbing: [] };
  const { ids, old, after, place, steps } = plan;
  const revealed = new Set(steps.filter((step) => ms >= step.at).flatMap((step) => step.teamIds));
  const settled = steps.filter((step) => ms >= step.end).flatMap((step) => step.teamIds);
  const score = (id) => (revealed.has(id) ? after[id] : old[id]);
  const before = ranked(ids, old);
  const order = [...before].sort((a, b) => score(b) - score(a));
  return {
    order,
    ranks: Object.fromEntries(settled.map((id) => [id, place[id]])),
    leaderIds: plan.leaderIds.filter((id) => settled.includes(id)),
    climbing: [...revealed].filter((id) => !settled.includes(id)),
  };
}

// A deixa do apresentador num instante, ou a que ele está mesmo a dizer (`spoken`, do
// SoundManager: a chave da deixa, com '!' quando já vai no nome).
export function cueAt(plan, ms, spoken = null) {
  const said = spoken && plan.cues.find((cue) => cue.key === spoken.replace('!', ''));
  if (said) return { ...said, revealed: spoken.endsWith('!') || !said.named };
  const cue = [...plan.cues].reverse().find((one) => ms >= one.at);
  return cue ? { ...cue, revealed: ms >= cue.revealAt || !cue.named } : null;
}

// As falas de um plano, para o SoundManager.say. Uma deixa que já vai atrasada é
// saltada (`by`), menos a última: o vencedor diz-se sempre.
export function speechOf(plan, nameOf) {
  return plan.cues.filter((cue) => cue.line || cue.named).map((cue) => ({
    id: cue.line,
    cue: cue.key,
    at: cue.at,
    ...(cue !== plan.cues[plan.cues.length - 1] ? { by: cue.at + 1200 } : {}),
    ...(cue.named ? { name: listNames(cue.teamIds.map(nameOf).filter(Boolean)), nameAt: cue.revealAt } : {}),
  }));
}

export function listNames(names, and = getLang() === 'en' ? 'and' : 'e') {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} ${and} ${names[names.length - 1]}`;
}
