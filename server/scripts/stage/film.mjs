// Filma os movimentos das personagens: sequências de fotogramas espaçados em tempo de JOGO
// (relógio da página comandado), para julgar deslizes, saltos de pose e contactos.
// Uso: node scripts/stage/film.mjs <ronda> [pasta] [equipas]
//   depois: montage pasta/<cena>/*.png …  ou  ffmpeg -framerate 8 -i pasta/<cena>/%02d.png cena.gif
import { startStage } from './harness.mjs';

process.env.STAGE_SLOW ||= '1';
process.env.WHEEL_EFFECTS ||= 'swapRandom'; // roleta: um giro que acaba numa pergunta para todos
process.env.NODE_OPTIONS = `${process.env.NODE_OPTIONS || ''} --require ${new URL('./rig.cjs', import.meta.url).pathname}`;
const [round = 'chaoCai', out = `/tmp/stage-shots/film-${process.argv[2]}`, teams = '6'] = process.argv.slice(2);
const s = await startStage({ teams: Number(teams), out, film: true, viewport: { width: 1120, height: 630 }, dist: process.env.CLIENT_DIST });
if (process.env.REDUCED_MOTION) await s.page.emulateMedia({ reducedMotion: 'reduce' });
const { banks } = (await import('../../src/questions/index.js')).default;
const later = (name, ms = 60000) => s.phase(name, ms);
const run = async (ms) => { await s.resume(); await s.sleep(ms); };
const reload = async () => {
  await s.page.reload();
  await s.sleep(500);
  await s.page.mouse.click(500, 300);
};
// as opções são baralhadas por processo: a certa acha-se pelo texto
const correctOf = (question) => {
  const mine = Object.values(banks).flat().find((q) => q.id === question.id);
  return question.options ? question.options.indexOf(mine.options[mine.correct]) : mine.correct;
};

const scenes = {
  async chaoCai() {
    await s.startRound('chaoCai');
    let next = later('question');
    s.admin.next();
    let q = await next;
    let right = correctOf(q.phaseData.question);
    const alive = () => s.players.filter((p) => q.phaseData.alive.includes(p.teamId));
    await s.sleep(2500);
    alive().slice(0, 2).forEach((p) => p.answer(right));
    await s.sleep(800);
    await s.film('1-espera', { frames: 4, stepMs: 500 });
    // metade certa, uma sem responder, o resto errado; a última decide-se tarde
    const list = alive();
    const n = list.length;
    list.slice(2, Math.ceil(n / 2)).forEach((p) => p.answer(right));
    list.slice(Math.ceil(n / 2), n - 1).forEach((p) => p.answer(!right));
    await s.sleep(300);
    next = later('reveal');
    s.admin.reveal();
    await next;
    await s.film('2-reveal', { frames: 30, stepMs: 150 });
    if (process.env.RELOAD) return;
    next = later('question');
    s.admin.next();
    q = await next;
    await s.film('3-pergunta-seguinte', { frames: 10, stepMs: 150 });
    // toda a gente do lado errado
    right = correctOf(q.phaseData.question);
    next = later('reveal');
    alive().forEach((p) => p.answer(!right));
    await next;
    await s.film('4-todos-caem', { frames: 14, stepMs: 150, skipMs: 1900 });
    next = later('question');
    s.admin.next();
    q = await next;
    await s.film('5-onda-nova', { frames: 12, stepMs: 130 });
    // ninguém responde
    next = later('reveal');
    s.admin.reveal();
    await next;
    await s.film('6-ninguem-respondeu', { frames: 14, stepMs: 150, skipMs: 1900 });
  },

  async salto() {
    await s.startRound('salto');
    let next = later('question');
    s.admin.next();
    const { id } = (await next).phaseData.question;
    const full = banks.numeric.find((one) => one.id === id);
    const span = full.max - full.min;
    const guess = (k) => Math.min(full.max, Math.max(full.min, full.answer + Math.round((k * span) / full.step) * full.step));
    await s.sleep(2000);
    await s.hold();
    next = later('reveal');
    s.players.forEach((p, i) => p.answer(guess([-0.3, -0.12, -0.04, 0.05, 0.12, -0.2, 0, 0.3][i])));
    s.admin.reveal();
    await next;
    await s.film('1-salto', { frames: 15, stepMs: 150, skipMs: 350 });
    await s.film('2-aterragem', { frames: 12, stepMs: 180, skipMs: 2100 });
    await s.film('3-queda', { frames: 15, stepMs: 200, skipMs: 3900 });
  },

  async bomb() {
    await s.startRound('bomb');
    let next = later('categoryPick');
    s.admin.next();
    const pick = await next;
    next = later('question');
    s.player(pick.phaseData.chooserTeamId).pick('category', pick.phaseData.options[0]);
    let q = await next;
    await s.sleep(2500);
    await s.film('1-nas-maos', { frames: 8, stepMs: 110 });
    next = later('passPick');
    s.player(q.phaseData.holderTeamId).answer(correctOf(q.phaseData.question));
    await next;
    await s.film('2-passe', { frames: 18, stepMs: 100 });
    // o rastilho (rig.cjs) acaba com a TV parada: filma-se desde o estoiro
    next = later('reveal', 180000);
    await s.resume();
    await s.phase('question', 60000);
    await run(2500);
    await s.hold();
    await next;
    await s.film('3-explosao', { frames: 22, stepMs: 150 });
  },

  async dart() {
    await s.startRound('dart');
    let next = later('question');
    s.admin.next();
    const [a, b] = s.players;
    let q = await next;
    let target = null;
    s.admin.socket.on('dart:target', ({ targetTeamId }) => { target = targetTeamId; });
    const release = async (thrower, victim) => {
      const reveal = later('reveal');
      while (target !== victim.teamId) await s.sleep(30);
      thrower.buzz();
      await reveal;
    };
    await s.sleep(1500);
    await s.hold();
    next = later('dart');
    a.answer(correctOf(q.phaseData.question));
    await next;
    await s.film('1-vai-a-marca', { frames: 15, stepMs: 160 });
    await release(a, b);
    await s.film('2-lanca', { frames: 13, stepMs: 110 });
    next = later('question');
    s.admin.next();
    q = await next;
    await s.film('3-volta', { frames: 5, stepMs: 200 });
    await run(1500);
    next = later('dart');
    a.answer(correctOf(q.phaseData.question));
    await next;
    await run(3500);
    await s.hold();
    await release(a, b);
    await s.film('4-eliminada', { frames: 10, stepMs: 130, skipMs: 2400 });
  },

  async wheel() {
    await s.startRound('wheel');
    await s.sleep(800);
    await s.hold();
    let next = later('wheel');
    s.admin.next();
    const spinner = s.player((await next).phaseData.spinnerTeamId);
    await s.film('1-sobe-a-torre', { frames: 20, stepMs: 160 });
    const spun = later((p) => p.phase === 'wheel' && p.phaseData.spun);
    spinner.pick('spin');
    await spun;
    await s.film('2-alavanca', { frames: 14, stepMs: 130 });
    const question = later('question', 120000);
    await run(9000);
    s.admin.skip();
    await s.hold();
    await question;
    await s.film('3-desce', { frames: 20, stepMs: 170 });
    const reveal = later('reveal');
    s.admin.reveal();
    await reveal;
    await s.film('4-efeito', { frames: 16, stepMs: 200, skipMs: 1000 });
  },

  async cadeia() {
    const items = (data, good) => {
      const list = banks.lista.find((one) => one.text === data.list.text);
      const right = new Set(list.correct.map((i) => list.items[i]));
      const taken = new Set(data.picked.map((p) => p.index));
      return data.list.items.map((item, i) => ({ item, i })).filter(({ item, i }) => right.has(item) === good && !taken.has(i)).map(({ i }) => i);
    };
    const play = async (good) => {
      const id = s.round.phaseId;
      const next = later((p) => p.phaseId !== id && (p.phase === 'question' || p.phase === 'reveal'));
      s.player(s.round.phaseData.currentTeamId).pick('chain', items(s.round.phaseData, good)[0]);
      await next;
    };
    await s.startRound('cadeia');
    const next = later('question');
    s.admin.next();
    await next;
    await s.sleep(2500);
    await s.hold();
    await play(true);
    await s.film('1-atira-o-elo', { frames: 15, stepMs: 120 });
    await run(1500);
    await s.hold();
    await play(false);
    await s.film('2-intruso-cai', { frames: 18, stepMs: 150, skipMs: 300 });
  },

  async finalCountdown() {
    s.players.forEach((p, i) => s.admin.adjust(p.teamId, 160 + ((i * 230) % 900)));
    const scores = {};
    s.admin.socket.on('drain:tick', (tick) => Object.assign(scores, tick.scores));
    await s.startRound('finalCountdown');
    const next = later('question');
    s.admin.next();
    const q = await next;
    await s.sleep(3000);
    s.players[0].answer(correctOf(q.phaseData.question));
    await s.film('1-certa', { frames: 8, stepMs: 150 });
    await run(1500);
    await s.hold();
    const victim = s.players[2];
    const gone = new Promise((resolve) => { s.admin.socket.on('drain:tick', (tick) => tick.eliminated.includes(victim.teamId) && resolve()); });
    s.admin.adjust(victim.teamId, 1 - (scores[victim.teamId] ?? 0));
    await gone;
    await s.film('2-afunda', { frames: 15, stepMs: 110 });
  },

  // cenas do estúdio: entrada no lobby, escolha de tema, pergunta, roubo e classificação
  async estudio() {
    s.players.forEach((p, i) => s.admin.adjust(p.teamId, 40 + i * 10));
    await s.resume();
    await s.page.reload();
    await s.page.getByText('Toca no ecrã').click();
    await s.hold();
    await s.sleep(4000);
    await s.film('0-lobby', { frames: 16, stepMs: 200 });
    await run(3000);
    await s.startRound('pointThief');
    await s.sleep(2500);
    await s.hold();
    let next = later('categoryPick');
    s.admin.next();
    const pick = await next;
    await s.film('1-tema', { frames: 15, stepMs: 250 });
    await run(1500);
    await s.hold();
    next = later('question', 90000);
    s.player(pick.phaseData.chooserTeamId).pick('category', pick.phaseData.options[0]);
    const q = await next;
    await s.film('2-tema-para-pergunta', { frames: 15, stepMs: 150 });
    await run(1500);
    await s.hold();
    const thief = s.players[1];
    next = later('stealPick');
    thief.buzz();
    await s.sleep(400);
    thief.answer(correctOf(q.phaseData.question));
    await next;
    await s.film('3-roubo', { frames: 15, stepMs: 170 });
    next = later('reveal');
    s.admin.next();
    await Promise.race([next.catch(() => {}), s.sleep(3000)]);
    await run(1500);
    await s.hold();
    next = later('scoreboard');
    s.admin.adjust(s.players[0].teamId, 200);
    s.admin.endRound();
    await Promise.race([next.catch(() => {}), s.sleep(3000)]);
    await s.film('4-classificacao', { frames: 20, stepMs: 300 });
  },

  // o apresentador sozinho: passeio, gestos e afazeres durante uma pergunta longa
  async apresentador() {
    await s.startRound('pointThief');
    let next = later('categoryPick');
    s.admin.next();
    const pick = await next;
    next = later('question', 90000);
    s.player(pick.phaseData.chooserTeamId).pick('category', pick.phaseData.options[0]);
    await next;
    await s.film('1-pergunta', { frames: 90, stepMs: 200, skipMs: 3000 });
  },

  // classificação e vitória: só o primeiro lugar dança
  async vitoria() {
    const tie = process.env.TIE;
    s.players.forEach((p, i) => s.admin.adjust(p.teamId, tie === 'zero' ? 0 : tie ? 50 - Math.max(0, i - 1) * 10 : 80 - i * 15));
    await s.startRound('fastFinger');
    await s.sleep(2500);
    await s.hold();
    s.admin.endRound();
    await s.sleep(1500);
    await s.film('1-classificacao', { frames: 16, stepMs: 300 });
    await run(500);
    await s.startRound('finalCountdown');
    const next = later('question');
    s.admin.next();
    await next;
    await run(2500);
    await s.hold();
    s.admin.endRound();
    await s.sleep(1500);
    await s.film('2-vitoria', { frames: 16, stepMs: 300 });
  },

  async reflex() {
    const matches = ({ left, right }) => banks.pairs.some((pair) => pair.left === left && pair.right === right);
    const flash = (good) => later((p) => p.phase === 'question' && matches(p.phaseData) === good, 900000);
    const result = () => new Promise((resolve) => { s.admin.socket.once('reflex:result', resolve); });
    await s.startRound('reflex');
    let next = flash(true);
    s.admin.next();
    await next;
    await s.hold();
    let done = result();
    // a página fica atrás do servidor; salta-se até ao instante do desfecho
    const lag = async ({ at }) => Math.max(0, at - (await s.page.evaluate(() => Date.now())) - 40);
    const catchUp = async () => { while (Date.now() < (await s.page.evaluate(() => Date.now())) + 250) await s.sleep(50); };
    await catchUp();
    s.players[2].buzz();
    await s.film('1-esmaga', { frames: 12, stepMs: 90, skipMs: await lag(await done) });
  },
};
await scenes[round]();

console.log('erros de consola:', s.consoleErrors.length ? s.consoleErrors : 'nenhum');
await s.close();
process.exit(0);
