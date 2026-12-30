// O som que cada equipa escolheu: quando se pode ouvir, e como não vira barulho.
// Funções puras (testadas em server/test/teamSound.test.js).
//
// Regra: o som próprio diz QUEM foi. Só se usa se, nesse instante, a TV já mostra
// quem foi; caso contrário toca o som neutro, igual para todos.
//   team    → o som da equipa
//   soft    → o som da equipa, baixinho (há outra coisa a ouvir ao mesmo tempo)
//   neutral → som igual para todos: quem agiu é segredo, ou é uma pista
// Uma ronda ou um momento que não esteja aqui fica neutro. Um momento sem som
// (ex: a resposta de quem já buzinou) simplesmente não é pedido por useSoundCues.
export const TEAM_SOUND_RULES = {
  fastFinger: { answer: 'team' }, // ✓ em cada equipa; a resposta só no reveal
  ordering: { answer: 'team' }, // idem
  chaoCai: { answer: 'team' }, // vê-se quem já decidiu, não para que lado
  salto: { answer: 'team' }, // ✓ na placa; o palpite fica escondido
  cofre: { answer: 'team', stake: 'team' }, // stake = sair ou ficar: vê-se quem já decidiu, nunca o quê
  // ✓ em cada equipa.
  wheel: { answer: 'team' },
  highStakes: { stake: 'team', answer: 'team' }, // vê-se que apostou, nunca quanto
  dart: { answer: 'team', buzz: 'team' }, // buzz = lançar; o atirador está em cena
  interprete: { answer: 'soft' }, // ✓ visível, mas há alguém a descrever em voz alta
  bomb: { answer: 'team' }, // só responde quem tem a bomba na mão
  finalCountdown: { answer: 'team' }, // a torre tranca à vista de todos
  cadeia: { move: 'team' }, // joga-se à vez: a TV anuncia de quem é
  oQueEIsto: { buzz: 'team' }, // a imagem para com o nome de quem carregou
  pointThief: { buzz: 'team' }, // a fila está no ecrã
  reflex: { buzz: 'team' }, // os pontos de quem carregou mudam logo
  // Aposta: o nome de quem apostou aparece, em quem não. Duelo: a vez é pública,
  // mas as respostas vêm em rajada por cima do certo/errado.
  theFloor: { bet: 'team', move: 'soft' },
  // ✓ em quem já escreveu ou votou, nunca o quê
  mentiraColetiva: { answer: 'team', vote: 'team' },
  // O batoteiro não vota (o som de cada voto denunciava-o por exclusão) e, como já
  // sabe a resposta, costuma ser dos primeiros: a ordem de resposta é uma pista.
  batoteiro: { answer: 'neutral', vote: 'neutral' },
};

const ANSWERED_AS = { question: 'answer', stakePick: 'stake', decision: 'stake', duelPick: 'bet', vote: 'vote' };
// question:answered serve para respostas, apostas e votos: a fase diz qual foi.
export const answeredMoment = (phase) => ANSWERED_AS[phase] || 'answer';

const GAIN = { team: 1, soft: 0.4 };

// O que tocar: { sound: 'team'|'neutral', gain } ou null (silêncio).
// clip: há som/vídeo da pergunta a tocar; talking: o apresentador está a falar.
export function soundFor(roundType, moment, { clip = false, talking = false } = {}) {
  const buzz = moment === 'buzz'; // interrompe o jogo: ouve-se sempre
  if (clip && !buzz) return null;
  const rule = TEAM_SOUND_RULES[roundType]?.[moment] ?? 'neutral';
  if (rule === 'neutral') return { sound: 'neutral', gain: 1 };
  return { sound: 'team', gain: clip || (talking && !buzz) ? GAIN.soft : GAIN[rule] };
}

// Rondas em que se responde à vez, sem question:answered: de quem foi a jogada que
// esta fase anuncia. `key` muda a cada jogada (a mesma fase pode ser reanunciada).
export function moveIn({ roundType, phaseData = {}, questionNumber }) {
  if (roundType === 'cadeia') {
    const { declaration, lastMove, picked = [], reason } = phaseData;
    if (declaration) return { teamId: declaration.teamId, key: `${questionNumber}:fecho` };
    if (!lastMove || lastMove.kind === 'tempo' || reason === 'skip') return null;
    return { teamId: lastMove.teamId, key: `${questionNumber}:${picked.length}` };
  }
  if (roundType === 'theFloor' && phaseData.duel?.last) {
    return { teamId: phaseData.duel.last.teamId, key: `${questionNumber}:${phaseData.duel.itemNumber}` };
  }
  return null;
}

// 8 equipas a responder no mesmo segundo: os sons saem em fila, um de cada vez. O
// seguinte corta o anterior passado GAP_MS, o bastante para reconhecer cada um (os
// 8 cabem em 1,6 s); sozinho, um som toca até ao fim. Um buzz passa à frente.
export const GAP_MS = 220;

// play(item) toca e devolve uma função que o corta.
export function createTeamSoundQueue({ play, now = () => Date.now(), start = setTimeout, stop = clearTimeout }) {
  let pending = [];
  let last = -Infinity;
  let cut = null;
  let timer = null;

  const pump = () => {
    if (timer !== null || !pending.length) return;
    const wait = last + GAP_MS - now();
    if (wait > 0) {
      timer = start(() => {
        timer = null;
        pump();
      }, wait);
      return;
    }
    cut?.();
    last = now();
    cut = play(pending.shift());
    pump();
  };

  return {
    push(item) {
      item.at = now();
      const at = item.buzz ? pending.findIndex((other) => !other.buzz) : -1;
      if (at < 0) pending.push(item);
      else pending.splice(at, 0, item);
      pump();
    },
    // A fase acabou: o que está a tocar acaba e quem esperava perdeu a vez, menos
    // quem acabou de agir (foi essa resposta que fechou a fase: tem de se ouvir).
    clear() {
      stop(timer);
      timer = null;
      pending = pending.filter((item) => now() - item.at < 100);
      pump();
    },
  };
}
