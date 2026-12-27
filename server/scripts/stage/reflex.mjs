// Fotografa o Reflexo: par ganho, falsa partida, par errado sem ninguém, par certo que ninguém viu.
// Uso: node scripts/stage/reflex.mjs [animated|classic] [pasta] [pt|en] [equipas]
import { startStage } from './harness.mjs';

const mode = process.argv[2] || 'animated';
const s = await startStage({
  teams: Number(process.argv[5]) || 6,
  mode,
  lang: process.argv[4] || 'pt',
  out: process.argv[3] || `/tmp/stage-shots/reflex-${mode}`,
});
if (process.env.REDUCED_MOTION) await s.page.emulateMedia({ reducedMotion: 'reduce' });
process.env.QUIZ_LANG = process.argv[4] || 'pt'; // o banco daqui tem de estar na língua do servidor
const { banks } = (await import('../../src/questions/index.js')).default;
s.players.forEach((p, i) => s.admin.adjust(p.teamId, 60 + i * 20));
const matches = ({ left, right }) => banks.pairs.some((pair) => pair.left === left && pair.right === right);
const flash = (isMatch) => s.phase((p) => p.phase === 'question' && matches(p.phaseData) === isMatch, 60000);
const result = () => new Promise((resolve) => s.admin.socket.once('reflex:result', resolve));

await s.startRound('reflex');
let next = s.phase('question');
s.admin.next();
await next;
await s.shot('par', 1200);
await s.shot('par-1s-depois', 700);

// O desfecho só dura 1,5 s: fotografa-se com o jogo em pausa (sem a cortina da pausa à frente).
const still = async (name, { reload = false } = {}) => {
  await s.sleep(250);
  s.admin.socket.emit('admin:pause');
  if (reload) {
    await s.page.reload();
    await s.sleep(800);
    await s.page.mouse.click(800, 450);
    await s.sleep(mode === 'animated' ? 3500 : 800);
  }
  await s.sleep(150);
  await s.page.evaluate(() => {
    const label = [...document.querySelectorAll('div')].filter((el) => /^(Jogo em pausa|Game paused|Pausa|Paused)\b/.test(el.textContent.trim())).pop();
    const curtain = label?.closest('.fixed');
    if (curtain) curtain.style.display = 'none';
  });
  await s.shot(name, 0);
  s.admin.socket.emit('admin:resume');
};

await flash(true);
await s.sleep(700);
let done = result();
s.players[2 % s.players.length].buzz();
await done;
await still('combina-ganhou');

await flash(false);
done = result();
await s.sleep(500);
s.players[0].buzz();
s.players[s.players.length - 1].buzz();
await s.shot('falsa-partida-ainda-em-segredo', 50);
await done;
await still('falsa-partida');

await flash(false);
await result();
await still('nao-combina-ninguem');
await flash(true);
await result();
await still('combinava-ninguem');

// TV recarregada com o desfecho no ar
await flash(true);
done = result();
s.players[1].buzz();
await done;
await still('recarregada', { reload: true });
next = s.phase('scoreboard', 120000);
await next;
await s.shot('recap', 1500);
console.log('erros de consola:', s.consoleErrors.length ? s.consoleErrors : 'nenhum');
await s.close();
process.exit(0);
