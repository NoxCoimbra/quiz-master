// Fotografa a Roleta da Sorte. Uso: node scripts/stage/wheel.mjs [animated|classic] [pasta] [equipas] [efeitos] [none|image|audio|video]
// Efeitos (até 4, um por giro): x2,stealFromLeader,lightning,swapRandom,rain,chooseCategory,…
import { startRigged } from './rigged.mjs';

const mode = process.argv[2] || 'animated';
const out = process.argv[3] || `/tmp/stage-shots/wheel-${mode}`;
const teams = Number(process.argv[4] || 6);
const effects = (process.argv[5] || 'stealFromLeader,x2,swapRandom,giftToLast').split(',');
const s = await startRigged({ teams, mode, out, effects: effects.join(), media: process.argv[6] || 'none' });
s.players.forEach((p, i) => s.admin.adjust(p.teamId, 30 + i * 10));

await s.startRound('wheel');
for (const [i, effect] of effects.slice(0, 4).entries()) {
  const wheel = s.phase('wheel');
  s.admin.next();
  const spinner = s.player((await wheel).phaseData.spinnerTeamId);
  if (i === 0) {
    await s.shot('a-espera', 2500);
    await s.checkMoving('à espera');
  }
  const spun = s.phase((p) => p.phase === 'wheel' && p.phaseData.spun);
  const landed = s.phase((p) => p.phase === 'wheel' && p.phaseData.landed);
  spinner.pick('spin');
  await spun;
  if (i === 0) await s.shot('a-girar', 1200);
  if (i === 1) await s.reload('a-girar-tv-religada', 500);
  await landed;
  const tema = effect === 'chooseCategory' ? s.phase('categoryPick') : null;
  const question = s.phase('question', 40000);
  await s.shot(`${effect}-saiu`, 2500);
  if (i > 0 || tema) s.admin.skip(); // salta as regras
  if (tema) {
    const pick = await tema;
    s.player(pick.phaseData.chooserTeamId).pick('category', pick.phaseData.options[0]);
  }
  const correct = s.correctOf((await question).phaseData.question);
  const reveal = s.phase('reveal', 40000);
  if (effect !== 'lightning') await s.shot(`${effect}-pergunta`, 2500);
  // quem girou e metade das equipas acertam; no 2.º giro ninguém responde certo
  s.players.forEach((p, k) => {
    if (k === teams - 1 && p !== spinner) return; // a última fica calada
    p.answer(i === 3 ? (correct + 1) % 4 : p === spinner || k % 2 === 0 ? correct : (correct + 1) % 4);
  });
  if (i === 0) await s.reload(`${effect}-pergunta-tv-religada`, 1500);
  s.admin.reveal();
  await reveal;
  await s.shot(`${effect}-reveal-pontos`, 900);
  await s.shot(`${effect}-reveal-efeito`, 500);
  await s.shot(`${effect}-reveal-fim`, 2500);
  if (i === 0) await s.reload(`${effect}-reveal-tv-religada`);
}
await s.finish();
