// Filma (relógio da página comandado) o placar da ronda e a classificação geral.
// Uso: node scripts/stage/standings.mjs [pasta] [caso] [pt|en]
//   casos: 2 4 8 (nº de equipas) · empate · zeros · perdas
//   VOZ=1: em vez de filmar, corre em tempo real com um speechSynthesis a fingir e
//          escreve o que se ouviu e o que se leu no balão, com os instantes.
//          PAUSA=ms (e PAUSA_EM=placar|classificacao) mete uma pausa de 4 s a meio.
import { LONG_NAMES, sleep } from './harness.mjs';
import { startRigged } from './rigged.mjs';

// [pontos à entrada da ronda, pontos à saída]
const CASES = {
  1: [[50, 90]],
  2: [[60, 80], [80, 140]],
  4: [[90, 110, 70, 100], [150, 120, 170, 100]],
  8: [[310, 280, 250, 230, 200, 160, 140, 90], [320, 340, 250, 290, 210, 270, 130, 150]],
  empate: [[90, 110, 70, 100, 60], [150, 150, 90, 110, 110]],
  zeros: [[0, 0, 0, 0], [0, 0, 0, 0]],
  perdas: [[120, 90, 60], [80, 100, 0]],
};
const [out = '/tmp/stage-shots/standings', name = '4', lang = 'pt'] = process.argv.slice(2);
const [before, after] = CASES[name];
const voice = !!process.env.VOZ;
const s = await startRigged({ teams: before.length, out, lang, film: !voice, names: before.length > 4 ? LONG_NAMES : undefined, viewport: { width: 1280, height: 720 } });
const { admin, players, page } = s;

if (voice) {
  await page.addInitScript(() => {
    const t0 = performance.now();
    window.ouvido = [];
    const log = (what) => window.ouvido.push([Math.round(performance.now() - t0), what]);
    window.registar = log;
    let current = null;
    const synth = Object.assign(new EventTarget(), {
      speaking: false, pending: false, paused: false,
      getVoices: () => (performance.now() - t0 > 2000 ? [{ name: 'Fingida', lang: 'pt-PT', localService: true }] : []),
      cancel() { clearTimeout(current); this.speaking = false; log('cancel'); },
      resume() {},
      speak(u) {
        if (!u.text.trim()) return;
        this.speaking = true;
        log(`🗣 ${u.text}`);
        u.onstart?.();
        current = setTimeout(() => { this.speaking = false; log(`   fim ${u.text}`); u.onend?.(); }, 300 + u.text.length * 55);
      },
    });
    Object.defineProperty(window, 'speechSynthesis', { value: synth });
    window.SpeechSynthesisUtterance = function Utterance(text) { this.text = text; };
    setTimeout(() => synth.dispatchEvent(new Event('voiceschanged')), 2100);
    const { play } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = function patched() {
      const id = this.src.split('/').pop();
      if (this.src.includes('/voz/') && !this.dataset.visto) {
        this.dataset.visto = 1;
        this.addEventListener('playing', () => log(`🔊 ${id}`));
        this.addEventListener('ended', () => log(`   fim ${id}`));
        this.addEventListener('error', () => log(`   sem ficheiro ${id}`));
      }
      return play.call(this);
    };
    // o balão é uma textura: apanha-se o texto que lá é escrito
    const { fillText } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.fillText = function patched(text, ...rest) {
      if (this.canvas.width === 1024 && this.canvas.height === 320) log(`💬 ${text}`);
      return fillText.call(this, text, ...rest);
    };
  });
  await page.reload();
  await sleep(1500);
  await page.mouse.click(600, 350);
  await sleep(4000);
}

players.forEach((p, i) => admin.adjust(p.teamId, before[i]));
await s.startRound('ordering');
await sleep(1500);
players.forEach((p, i) => admin.adjust(p.teamId, after[i] - before[i]));
const reached = s.phase('scoreboard', 120000);
for (let guard = 0; s.round.phase !== 'scoreboard' && guard < 80; guard++) {
  if (guard && s.round.phase === 'reveal' && s.round.questionNumber === s.round.totalQuestions && !voice) await s.hold();
  const { phaseId, phase, phaseData } = s.round;
  if (phase === 'categoryPick' && !phaseData.chosen) s.player(phaseData.chooserTeamId).pick('category', phaseData.options[0]);
  else if (phase === 'question') admin.reveal();
  else admin.next();
  for (let i = 0; i < 60 && s.round.phaseId === phaseId; i++) await sleep(100);
}
await reached;

if (voice) {
  const mark = (what) => page.evaluate((text) => window.registar(text), what);
  const pause = async (where) => {
    if (!process.env.PAUSA || (process.env.PAUSA_EM || 'placar') !== where) return;
    await sleep(Number(process.env.PAUSA));
    admin.socket.emit('admin:pause');
    await mark('⏸');
    await sleep(4000);
    admin.socket.emit('admin:resume');
    await mark('▶');
  };
  await mark('══ placar');
  await pause('placar');
  await sleep(13000);
  admin.next();
  await mark('══ classificação');
  await pause('classificacao');
  await sleep(14000);
  const heard = await page.evaluate(() => window.ouvido);
  const from = heard.findIndex(([, what]) => what.startsWith('══'));
  heard.slice(from).forEach(([ms, what]) => console.log(String(ms - heard[from][0]).padStart(6), what));
} else {
  await s.film(`${name}-placar`, { frames: 25, stepMs: 500 });
  admin.next();
  await sleep(400);
  await s.film(`${name}-classificacao`, { frames: 26, stepMs: 500 });
}
await s.finish();
