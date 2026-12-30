// Fotografa a Roleta da Sorte: na TV e em dois telemóveis (quem gira e outro), um
// desafio por giro, passo a passo. As fotografias servem também de ensaio: tudo o que
// os dois telemóveis fazem é a carregar nos botões a sério.
// Uso: node scripts/stage/wheel.mjs [animated|classic] [pasta] [equipas] [fatias] [none|image|audio|video]
//   fatias: as que quiseres, por ordem (4 por ronda) · omissão: todas
//   VIEWPORT=960x540 para outra TV · PHONE=375x667 para outro telemóvel
import { createRequire } from 'node:module';
import { tapAway, wheelMove } from '../wheelBot.mjs';
import { startRigged } from './rigged.mjs';

const { rounds } = createRequire(import.meta.url)('../../src/config/gameConfig');
const all = rounds.find((r) => r.type === 'wheel').effects.map((e) => e.id);
const size = (text) => { const [width, height] = text.split('x').map(Number); return { width, height }; };

const mode = process.argv[2] || 'animated';
const out = process.argv[3] || `/tmp/stage-shots/wheel-${mode}`;
const teams = Number(process.argv[4] || 6);
const effects = (process.argv[5] || all.join()).split(',');
process.env.WHEEL_SPINNER = '1';
const s = await startRigged({
  teams, mode, out, effects: effects.join(), media: process.argv[6] || 'none', viewport: size(process.env.VIEWPORT || '1600x900'),
});
s.players.forEach((p, i) => s.admin.adjust(p.teamId, 60 + i * 10));

// dois telemóveis a sério tomam o lugar das duas primeiras equipas
const phones = [];
for (const player of s.players.slice(0, 2)) {
  const context = await s.page.context().browser().newContext({ viewport: size(process.env.PHONE || '390x844'), deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await context.addInitScript(([teamId, name]) => localStorage.setItem('qm.identity', JSON.stringify({ teamId, name })), [player.teamId, player.name]);
  const page = await context.newPage();
  page.on('pageerror', (error) => s.consoleErrors.push(`telemóvel: ${error.message}`));
  await page.goto(`${s.url}/play`);
  phones.push(page);
}
const [spinner, rival] = phones;
const bots = s.players.slice(2);
await s.sleep(2000);

const shoot = async (name, settleMs = 1800) => {
  await s.shot(name, settleMs);
  await spinner.screenshot({ path: `${out}/${name}-tel-gira.png` });
  await rival.screenshot({ path: `${out}/${name}-tel-outro.png` });
};
const here = (test) => (test(s.round) ? Promise.resolve(s.round) : s.phase(test, 60000));
const step = (name) => here((p) => p.phase === 'challenge' && p.phaseData.step === name);
const phase = (name) => here((p) => p.phase === name);
const tap = (page, text) => page.getByRole('button', { name: text }).first().click();
const botsMove = () => bots.forEach((bot) => { const move = wheelMove(s.round.phaseData, bot.teamId); if (move) bot.pick(move.kind, move.value); });

// quem gira acerta; das outras, acertam uma sim, uma não
async function answer({ spinnerRight = true } = {}) {
  const { question, playerIds } = (await phase('question')).phaseData;
  const right = s.correctOf(question);
  const plays = (i) => !playerIds || playerIds.includes(s.players[i].teamId);
  const press = (page, index) => page.locator('main button.key').nth(index).click();
  if (plays(0)) await press(spinner, spinnerRight ? right : (right + 1) % 4);
  if (plays(1) && s.round.phase === 'question') await press(rival, (right + 1) % 4);
  bots.forEach((bot, i) => plays(i + 2) && bot.answer(i % 2 ? right : (right + 1) % 4));
}

const PLAY = {
  async duel(id) {
    if (teams > 2) {
      await step('rival');
      await shoot(`${id}-1-rival`);
      await tap(spinner, s.players[1].name);
      await step('bet');
      await shoot(`${id}-2-apostas`, 3000);
      botsMove();
    }
    await phase('question');
    await shoot(`${id}-3-pergunta`, 3000);
    await answer();
  },
  async hotSeat(id) {
    await step('theme');
    await shoot(`${id}-1-tema`);
    await rival.locator('main button.key').nth(1).click();
    botsMove();
    await phase('question');
    await shoot(`${id}-2-pergunta`);
    await answer({ spinnerRight: false });
  },
  async finger(id) {
    if (teams > 2) {
      await step('finger');
      await shoot(`${id}-1-aponta`);
      await tap(spinner, s.players[1].name);
    }
    await phase('question');
    await shoot(`${id}-2-pergunta`, 3000);
    await answer();
  },
  async taps(id) {
    await step('tapReady');
    await shoot(`${id}-1-prontos`, 300);
    const race = await step('taps');
    bots.forEach((bot) => tapAway(bot.socket, race));
    for (let i = 0; i < 25; i++) await spinner.locator('main button').first().dispatchEvent('pointerdown');
    for (let i = 0; i < 14; i++) await rival.locator('main button').first().dispatchEvent('pointerdown');
    await shoot(`${id}-2-corrida`, 3000);
  },
  async mind(id) {
    await step('mind');
    await shoot(`${id}-1-opiniao`);
    for (const page of phones) await page.locator('main button.key').nth(2).click();
    botsMove();
  },
  async dare(id) {
    await step('dare');
    await shoot(`${id}-1-palco`);
    await tap(spinner, 'JÁ FIZ!');
    await step('judge');
    await shoot(`${id}-2-voto`);
    await tap(rival, 'Aprovado');
    botsMove();
  },
  async words(id) {
    await phase('question');
    await shoot(`${id}-1-a-meio`, 1500);
    await answer();
  },
  async peek(id) {
    await phase('question');
    await shoot(`${id}-1-pergunta`, 1500);
    await answer();
  },
};
const plain = async (id) => {
  await phase('question');
  await shoot(`${id}-1-pergunta`);
  await answer();
};

for (const [i, id] of effects.entries()) {
  if (i % 4 === 0) {
    if (i > 0) s.admin.endRound();
    await s.sleep(500);
    await s.startRound('wheel');
  }
  const wheel = s.phase('wheel');
  s.admin.next();
  await wheel;
  if (i === 0) {
    await shoot('0-a-espera', 2500);
    await s.checkMoving('à espera');
  }
  const landed = s.phase((p) => p.phaseData.landed);
  await tap(spinner, 'GIRAR A ROLETA');
  await s.sleep(800);
  if (!s.round.phaseData.spun) {
    console.log('⚠️  o toque para girar não chegou', await spinner.locator('main').innerText());
    await tap(spinner, 'GIRAR A ROLETA');
  }
  if (i === 0) await shoot('0-a-girar', 1200);
  await landed;
  await shoot(`${id}-0-saiu`, 2500);
  const moved = s.phase((p) => p.phase !== 'wheel');
  s.admin.skip(); // salta as regras
  await moved;
  await (PLAY[id] || plain)(id);
  await phase('reveal');
  await shoot(`${id}-9-reveal`, 1200);
  await s.shot(`${id}-9-reveal-fim`, 2500);
  if (i === 0) await s.reload(`${id}-9-reveal-tv-religada`);
}
await s.finish();
