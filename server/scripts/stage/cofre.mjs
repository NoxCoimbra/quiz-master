// Fotografa O Cofre fase a fase: na TV e em dois telemóveis a sério (as duas primeiras
// equipas), que jogam a carregar nos botões.
// Uso: node scripts/stage/cofre.mjs [animated|classic] [pasta] [equipas] [pt|en]
//   WORST=1: nomes compridos · PHONE=375x667 para outro telemóvel
// O guião: assalto 1 — todos acertam menos dois; uns saem, outros ficam; ninguém sai;
// fica uma equipa sozinha, que falha a última (o saco fica na mesa para o assalto 2).
// Assalto 2 — a mesa já vem com pontos; a última equipa acerta e sai com tudo.
process.env.STAGE_SLOW ||= '1'; // as fases ficam à espera do admin:next (rig.cjs)
const { startRigged } = await import('./rigged.mjs');
const { LONG_NAMES } = await import('./harness.mjs');

const mode = process.argv[2] || 'animated';
const out = process.argv[3] || `/tmp/stage-shots/cofre-${mode}`;
const teams = Number(process.argv[4] || 6);
const lang = process.argv[5] || 'pt';
const size = (text) => { const [width, height] = text.split('x').map(Number); return { width, height }; };
process.env.QUIZ_LANG = lang;
const s = await startRigged({ teams, mode, out, lang, port: Number(process.env.PORT) || 3931, ...(process.env.WORST ? { names: LONG_NAMES } : {}) });
s.players.forEach((p, i) => s.admin.adjust(p.teamId, 40 + i * 15));

const phones = [];
for (const player of s.players.slice(0, 2)) {
  const context = await s.page.context().browser().newContext({ viewport: size(process.env.PHONE || '390x844'), deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await context.addInitScript(([teamId, name]) => localStorage.setItem('qm.identity', JSON.stringify({ teamId, name })), [player.teamId, player.name]);
  const page = await context.newPage();
  page.on('pageerror', (error) => s.consoleErrors.push(`telemóvel: ${error.message}`));
  await page.goto(`${s.url}/play`);
  phones.push(page);
}
const bots = s.players.slice(2);
await s.sleep(2000);

const shoot = async (name, settleMs = 1800) => {
  await s.shot(name, settleMs);
  await phones[0].screenshot({ path: `${out}/${name}-tel-1.png` });
  await phones[1].screenshot({ path: `${out}/${name}-tel-2.png` });
};
const here = (test) => (test(s.round) ? Promise.resolve(s.round) : s.phase(test, 60000));
const inside = (i) => s.round.phaseData.inside.includes(s.players[i].teamId);
const press = (page, index) => page.locator('main button.key').nth(index).click();
const LEAVE = lang === 'en' ? 'LEAVE' : 'SAIR';
const STAY = lang === 'en' ? 'STAY' : 'FICAR';
const decide = (page, leave) => page.getByRole('button', { name: leave ? LEAVE : STAY }).first().click();

// Uma pergunta: `plan[i]` = true (acerta), false (erra), null (não responde); o resto acerta.
// Devolve a promessa da revelação, com metade das respostas já dadas na fotografia.
async function question(name, plan = {}) {
  const round = await here((p) => p.phase === 'question');
  const right = s.correctOf(round.phaseData.question);
  const reveal = s.phase('reveal', 60000);
  const value = (i) => (plan[i] === false ? (right + 1) % 4 : right);
  const playing = s.players.map((_, i) => i).filter((i) => inside(i) && plan[i] !== null);
  const early = playing.filter((i) => i >= 2).slice(0, Math.ceil(bots.length / 2));
  early.forEach((i) => s.players[i].answer(value(i)));
  if (name) await shoot(name, 3000);
  for (const i of playing.filter((i) => i < 2)) if (s.round.phase === 'question') await press(phones[i], value(i));
  playing.filter((i) => i >= 2 && !early.includes(i)).forEach((i) => s.players[i].answer(value(i)));
  await s.sleep(400);
  if (s.round.phase === 'question') s.admin.reveal();
  await reveal;
  return Date.now();
}
const at = (t0) => (name, ms) => shoot(name, Math.max(0, ms - (Date.now() - t0)));

// Sair ou ficar: `leavers` = índices de quem sai; os outros ficam. `late` não decide.
async function decision(name, leavers, late = []) {
  s.admin.next();
  await here((p) => p.phase === 'decision' && !p.phaseData.done);
  const done = s.phase((p) => p.phase === 'decision' && p.phaseData.done, 60000);
  const deciding = s.players.map((_, i) => i).filter((i) => inside(i) && !late.includes(i));
  const early = deciding.filter((i) => i >= 2).slice(0, 2);
  early.forEach((i) => s.players[i].pick('leave', leavers.includes(i)));
  if (name) await shoot(name, 2500);
  for (const i of deciding.filter((i) => i < 2)) await decide(phones[i], leavers.includes(i));
  if (name) await shoot(`${name}-fechada`, 1200);
  deciding.filter((i) => i >= 2 && !early.includes(i)).forEach((i) => s.players[i].pick('leave', leavers.includes(i)));
  await s.sleep(400);
  if (!s.round.phaseData.done) s.admin.next();
  await done;
  return Date.now();
}

await s.startRound('cofre');
await s.shot('intro');
s.admin.next();

// ── assalto 1 ──
await here((p) => p.phase === 'question');
await s.shot('a1-p1-entrada', 1200);
let shot = at(await question('a1-p1-pergunta', { [teams - 1]: false, ...(teams > 4 ? { [teams - 2]: null } : {}) }));
await shot('a1-p1-reveal-ganhos', 1500);
await shot('a1-p1-reveal-jaula', 3000);
await shot('a1-p1-reveal-fim', 5200);

// o 1.º telemóvel sai (e um bot, se houver equipas que cheguem); os outros ficam
shot = at(await decision('a1-decisao', teams > 5 ? [0, 2] : [0]));
await shot('a1-decisao-reveal', 1300);
await shot('a1-decisao-corrida', 2600);
await shot('a1-decisao-mesa', 4300);
await shot('a1-decisao-fim', 6000);

if (s.round.phaseData.done.stayers.length > 1) {
  s.admin.next();
  shot = at(await question('a1-p2-pergunta'));
  await shot('a1-p2-reveal', 3000);
  // ninguém sai
  shot = at(await decision(null, []));
  await shot('a1-ninguem-sai', 2500);
  s.admin.next();
  shot = at(await question(null));
  // saem todos menos o 2.º telemóvel, que fica sozinho: última pergunta
  shot = at(await decision(null, s.players.map((_, i) => i).filter((i) => i !== 1)));
  await shot('a1-fica-um', 5600);
}
s.admin.next();
shot = at(await question('a1-ultima-pergunta', { 1: false }));
await shot('a1-ultima-reveal', 3200);
await shot('a1-fim-do-assalto', 6500);

// ── assalto 2: a mesa vem do assalto 1 ──
s.admin.next();
shot = at(await question('a2-p1-mesa-herdada', { 0: false }));
await shot('a2-p1-reveal', 4000);
// saem todos menos um bot, que acerta a última e leva a mesa
shot = at(await decision(null, s.players.map((_, i) => i).filter((i) => i !== 2), [1]));
await shot('a2-decisao-fim', 5600);
if (s.round.phaseData.done.stayers.length) {
  s.admin.next();
  shot = at(await question('a2-ultima-pergunta'));
  await shot('a2-ultima-reveal-saida', 4600);
  await shot('a2-ultima-reveal-banco', 7200);
}
s.admin.next();
await here((p) => p.phase === 'scoreboard');
await shoot('placar', 3500);
if (s.fallbacks.length) console.log('❌ cenas de recurso:', s.fallbacks);
await s.finish();
