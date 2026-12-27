// Fotografa o espetáculo comum da TV animada, no modo por omissão: lobby, intro,
// tema, apostas, roubo, pergunta, pontos da ronda, classificação, Reflexo,
// passagem do estúdio para os palcos e final.
// Uso: node scripts/stage/show.mjs [pasta] [equipas] [cena,cena,…] [pt|en]
//   cenas: lobby fastFinger highStakes pointThief reflex cuts finale
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { sleep } from './harness.mjs';
import { startRigged } from './rigged.mjs';

const [out = '/tmp/stage-shots/show', count = '8', only = '', lang = 'pt'] = process.argv.slice(2);
const total = Number(count);
const wants = (name) => !only || only.split(',').includes(name);
process.env.QUIZ_LANG = lang;
const s = await startRigged({ teams: wants('lobby') ? 2 : total, out, lang });
const { page, admin, players } = s;

if (wants('lobby')) {
  await s.shot('lobby-2-equipas', 1500);
  while (players.length < total) {
    await s.join();
    if (players.length === 4) await s.shot('lobby-a-entrar', 700);
  }
  await s.shot('lobby-cheio', 5000);
}
players.forEach((p, i) => admin.adjust(p.teamId, 40 + ((i * 37) % 90)));

const pickTopic = async (shots) => {
  const { chooserTeamId, options } = s.round.phaseData;
  if (shots) {
    await s.shot('tema-sorteio', 250);
    await s.shot('tema-a-escolher', 4000);
  }
  const chosen = s.phase((p) => p.phase === 'categoryPick' && p.phaseData.chosen);
  s.player(chooserTeamId).pick('category', options[options.length - 1]);
  await chosen;
  if (shots) await s.shot('tema-escolhido', 1900);
};
const start = async (type, first) => {
  await s.startRound(type);
  const next = s.phase(first);
  admin.next();
  await next;
};
const finishRound = async (shots) => {
  for (let guard = 0; s.round.phase !== 'scoreboard' && guard < 60; guard++) {
    const before = s.round.phaseId;
    if (s.round.phase === 'categoryPick' && !s.round.phaseData.chosen) await pickTopic(false);
    else if (s.round.phase === 'question') admin.reveal();
    else admin.next();
    for (let i = 0; i < 40 && s.round.phaseId === before; i++) await sleep(100);
  }
  if (!shots) return;
  await s.shot('pontos-da-ronda-antes', 300);
  await s.shot('pontos-da-ronda', 4500);
  admin.next();
  await s.shot('classificacao-antes', 700);
  await s.shot('classificacao-a-trocar', 900);
  await s.shot('classificacao', 4500);
};

if (wants('fastFinger')) {
  await s.startRound('fastFinger');
  await s.shot('intro', 4500);
  let next = s.phase('countdown');
  admin.next();
  await next;
  await s.shot('contagem', 900);
  if (s.round.phase !== 'categoryPick') await s.phase('categoryPick');
  const asked = s.phase('question', 60000);
  await pickTopic(true);
  const question = await asked;
  await s.shot('pergunta', 3500);
  const right = s.correctOf(question.phaseData.question);
  next = s.phase('reveal');
  players.forEach((p, i) => p.answer(i % 3 === 0 ? (right + 1) % 4 : right));
  await next;
  await s.shot('reveal', 1500);
  await finishRound(true);
}

if (wants('highStakes')) {
  await start('highStakes', 'stakePick');
  await s.shot('apostas-abertas', 2500);
  const question = s.phase('question');
  players.slice(0, Math.ceil(total / 2)).forEach((p, i) => p.pick('stake', i % 4));
  await s.shot('apostas-metade', 1500);
  players.slice(Math.ceil(total / 2)).forEach((p, i) => p.pick('stake', (i + 1) % 4));
  const { phaseData } = await question;
  await s.shot('apostas-pergunta', 3000);
  const reveal = s.phase('reveal');
  const right = s.correctOf(phaseData.question);
  players.forEach((p, i) => p.answer(i % 2 ? right : (right + 1) % 4));
  await reveal;
  await s.shot('apostas-reveladas', 2200);
  await finishRound(false);
  admin.next();
  await sleep(500);
}

if (wants('pointThief')) {
  await start('pointThief', 'categoryPick');
  const asked = s.phase('question');
  await pickTopic(false);
  const question = await asked;
  const right = s.correctOf(question.phaseData.question);
  players[1].buzz();
  await sleep(400);
  const steal = s.phase('stealPick', 20000);
  players[1].answer(right);
  await steal;
  await s.shot('roubo-a-escolher', 3500);
  const done = s.phase((p) => p.phase === 'stealPick' && p.phaseData.done);
  players[1].pick('victim', players[total - 1].teamId);
  await done;
  await s.shot('roubo-moedas', 900);
  await s.shot('roubo-feito', 2500);
  await finishRound(false);
  admin.next();
  await sleep(500);
}

if (wants('reflex')) {
  await start('reflex', 'question');
  const buzz = setInterval(() => players.forEach((p) => Math.random() < 0.18 && p.buzz()), 700);
  while (s.round.phase !== 'scoreboard') await sleep(200);
  clearInterval(buzz);
  await s.shot('reflexo-quadro', 5000);
  await s.shot('reflexo-pontos', 9000);
  admin.next();
  await sleep(500);
}

// Passagem do estúdio para um palco. Uma fotografia demora mais de um segundo em
// GL por software, por isso filma-se (screencast): guarda-se o 1.º frame depois da
// mudança de fase e o de 300 ms depois, e mede-se o brilho de todos.
if (wants('cuts')) {
  const cdp = await page.context().newCDPSession(page);
  let film = null;
  cdp.on('Page.screencastFrame', ({ data, sessionId, metadata }) => {
    film?.push({ data, at: metadata.timestamp * 1000 });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  const brightness = (data) =>
    page.evaluate(async (base64) => {
      const image = new Image();
      image.src = `data:image/jpeg;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 36;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0, 64, 36);
      const { data: px } = ctx.getImageData(0, 0, 64, 36);
      let sum = 0;
      for (let i = 0; i < px.length; i += 4) sum += Math.max(px[i], px[i + 1], px[i + 2]);
      return Math.round(sum / (px.length / 4));
    }, data);
  for (const type of ['reflex', 'bomb', 'chaoCai', 'wheel']) {
    await s.startRound(type);
    await sleep(2500);
    const next = s.phase((p) => ['question', 'categoryPick', 'wheel'].includes(p.phase));
    film = [];
    // o instante conta-se na TV: com GL por software ela anda segundos atrás do servidor
    await page.evaluate(() => {
      const show = document.querySelector('[data-scene]');
      window.stageAt = null;
      new MutationObserver(() => {
        if (show.dataset.scene === 'stage') window.stageAt ??= Date.now();
      }).observe(show, { attributes: true });
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80 });
    admin.next();
    if ((await next).phase === 'categoryPick') {
      const asked = s.phase('question');
      await sleep(1800);
      await pickTopic(false);
      await asked;
    }
    await page.waitForFunction(() => window.stageAt);
    await sleep(6000);
    const born = await page.evaluate(() => window.stageAt);
    await cdp.send('Page.stopScreencast');
    const shots = film.filter((frame) => frame.at >= born);
    film = null;
    const levels = [];
    for (const frame of shots) levels.push(await brightness(frame.data));
    const first = shots[0];
    const later = shots.find((frame) => frame.at >= first.at + 300);
    for (const frame of [first, later, shots.find((shot) => shot.at >= first.at + 3500) || shots.at(-1)]) {
      const file = path.join(out, `passagem-${type}-${String(Math.round(frame.at - born)).padStart(4, '0')}ms.jpg`);
      writeFileSync(file, Buffer.from(frame.data, 'base64'));
      console.log('🎞️', file);
    }
    console.log(`${Math.min(...levels) < 25 ? '❌ frame preto' : '✅ sem frames pretos'}: ${type} — ${shots.length} frames, brilho mínimo ${Math.min(...levels)}`);
    admin.endRound();
    await sleep(800);
  }
}

if (wants('finale')) {
  await start('finalCountdown', 'question');
  await s.shot('finale', 3000);
  while (s.round?.phase !== 'scoreboard') await sleep(300);
  await s.shot('finale-vencedor', 6000);
}

console.log('cenas de recurso:', s.fallbacks.length ? s.fallbacks : 'nenhuma');
await s.finish();
