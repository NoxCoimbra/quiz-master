import { getLang } from '../i18n.js';
// ── Quem diz os nomes das equipas ─────────────────────────────────────
// Os nomes são escritos pelos jogadores: não podem estar gravados. Usa-se a voz do
// próprio browser da TV, na língua do jogo; sem nenhuma, o nome fica só no balão.
// Para outro motor (um TTS no servidor, por exemplo) basta outro objeto com a mesma forma:
//   warm()                       chamado num toque do utilizador
//   speak(text, { onStart, onEnd }) → { cancel() }
//     onEnd é chamado UMA vez, aconteça o que acontecer (sem voz, erro, motor mudo);
//     depois de cancel() já não há mais avisos.

const START_MS = 1200; // sem arrancar neste tempo, desiste
const endLimit = (text) => 1500 + text.length * 130; // há motores que nunca dizem que acabaram

// O que se lê em voz alta de um nome: sem emojis nem enfeites, e sem maiúsculas
// seguidas (que algumas vozes soletram). '' = não há nada que se leia.
export function spokenName(name) {
  return String(name || '')
    .normalize('NFC')
    .replace(/&/g, ' e ')
    .replace(/[^\p{L}\p{M}\p{N}\s,.'’-]/gu, ' ')
    .split(/\s+/)
    .map((word) => (/^\p{Lu}{4,}$/u.test(word) ? word[0] + word.slice(1).toLowerCase() : word))
    .filter((word) => /[\p{L}\p{N}]/u.test(word))
    .join(' ');
}

// A língua do jogo: pt-PT primeiro (en-US no jogo inglês), depois qualquer variante; entre
// iguais, as vozes "naturais" e as que vivem na máquina (não dependem da internet da festa).
export function pickVoice(voices, game = getLang()) {
  const best = game === 'en' ? 'en-us' : 'pt-pt';
  const lang = (voice) => String(voice.lang || '').replace('_', '-').toLowerCase();
  const score = (voice) =>
    (lang(voice) === best ? 8 : 0) + (/natural|neural|enhanced|premium/i.test(voice.name) ? 2 : 0) + (voice.localService ? 1 : 0);
  return voices.filter((voice) => lang(voice).split('-')[0] === game).sort((a, b) => score(b) - score(a))[0] || null;
}

export function createNameSpeaker({
  synth = globalThis.speechSynthesis,
  Utterance = globalThis.SpeechSynthesisUtterance,
  start = (fn, ms) => setTimeout(fn, ms),
  stop = (id) => clearTimeout(id),
} = {}) {
  let voice = null;
  const refresh = () => {
    try {
      voice = pickVoice(synth?.getVoices?.() || []);
    } catch {
      voice = null;
    }
  };
  refresh();
  synth?.addEventListener?.('voiceschanged', refresh); // chegam depois da página

  return {
    warm() {
      refresh();
      if (!synth || !Utterance) return;
      try {
        // o iOS só deixa falar mais tarde se a 1.ª fala sair de um toque
        const silent = new Utterance(' ');
        silent.volume = 0;
        synth.speak(silent);
      } catch {
        // sem voz: os nomes ficam no balão
      }
    },

    speak(text, { onStart, onEnd } = {}) {
      const words = spokenName(text);
      if (!voice) refresh();
      let done = false;
      let timer = null;
      const settle = (notify) => {
        if (done) return;
        done = true;
        stop(timer);
        if (notify) onEnd?.();
      };
      const silence = () => {
        try {
          synth.cancel();
        } catch {
          // já não havia nada a sair
        }
      };
      const handle = {
        cancel() {
          if (done) return;
          settle(false);
          if (synth) silence();
        },
      };
      if (!voice || !Utterance || !words) {
        settle(true);
        return handle;
      }
      const giveUp = () => {
        if (done) return;
        silence();
        settle(true);
      };
      try {
        const utterance = new Utterance(words);
        Object.assign(utterance, { voice, lang: voice.lang, rate: 1.05, pitch: 1.1, volume: 1 });
        utterance.onstart = () => {
          if (done) return;
          stop(timer);
          timer = start(giveUp, endLimit(words));
          onStart?.();
        };
        utterance.onend = () => settle(true);
        utterance.onerror = () => settle(true);
        handle.utterance = utterance; // o Chrome deita fora a fala que ninguém guarda, e o onend com ela
        if (synth.speaking || synth.pending) synth.cancel();
        if (synth.paused) synth.resume();
        timer = start(giveUp, START_MS);
        synth.speak(utterance);
      } catch {
        settle(true);
      }
      return handle;
    },
  };
}
