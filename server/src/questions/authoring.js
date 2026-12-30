const fs = require('fs');
const path = require('path');
const { shuffle } = require('../utils/shuffle');
const { isDifficulty, LEVELS } = require('./difficulty');

// Camada de AUTORIA: lê a pasta perguntas/ (raiz do repo) — ficheiros simples,
// um por categoria — e normaliza para o schema interno dos bancos.
//
// Formato de autoria (ver perguntas/README.md):
//   escolha/*.js           { categoria, perguntas: [{ pergunta, opcoes: ['certa *', ...], imagem?, video?, som? }] }
//   verdadeiro-falso/*.js  { categoria, perguntas: [{ pergunta, resposta: true|false }] }
//   ordenar/*.js           { categoria, perguntas: [{ pergunta, opcoes: [JÁ NA ORDEM CERTA], imagem? }] }
//   video/*.js             { categoria, perguntas: [{ pergunta, video: 'x.mp4', opcoes: ['certa *', ...] }] }
//   pares/*.js             { categoria, perguntas: [{ esquerda, direita }] }
//   numero/*.js            { categoria, perguntas: [{ pergunta, resposta: 330, unidade: 'm', min: 0, max: 1000, passo?: 10 }] }
//   aberta/*.js            { categoria, perguntas: [{ pergunta, resposta: 'x', aceites?: ['y'], iscos: [3 falsas] }] }
//
// Qualquer pergunta pode trazer `dificuldade: 1 | 2 | 3` (1 = fácil, 3 = difícil); sem
// ela conta como 2 (difficulty.js). Não entra no id nem na chave do histórico.
//
// Regras: a resposta certa marca-se com * no fim da opção; media indica-se só
// pelo nome do ficheiro (resolvido para /media/images|videos|sons/); na
// ordenação escreve-se pela ordem certa e o jogo baralha sozinho.

const TYPE_DIRS = {
  escolha: 'choice',
  'verdadeiro-falso': 'boolean',
  ordenar: 'ordering',
  video: 'memory',
  pares: 'pairs',
  lista: 'lista',
  interprete: 'interprete',
  numero: 'numeric',
  aberta: 'open',
};

// QUIZ_LANG=en → banco inglês em perguntas-en/ (mesma estrutura e mesmo formato)
const { LANG } = require('../config/lang');
const PERGUNTAS_DIR = path.join(__dirname, '../../..', LANG === 'en' ? 'perguntas-en' : 'perguntas');

function resolveMedia(item, where, errors) {
  const present = ['imagem', 'video', 'som'].filter((k) => item[k]);
  if (present.length > 1) {
    errors.push(`${where}: tem ${present.join(' E ')} — escolhe um só`);
    return null;
  }
  if (item.imagem) {
    const url = item.imagem.startsWith('/') ? item.imagem : `/media/images/${item.imagem}`;
    return { type: 'image', url };
  }
  if (item.video) {
    const url = item.video.startsWith('/') ? item.video : `/media/videos/${item.video}`;
    return { type: 'video', url, autoplay: true };
  }
  if (item.som) {
    const url = item.som.startsWith('/') ? item.som : `/media/sons/${item.som}`;
    return { type: 'audio', url, autoplay: true };
  }
  return null;
}

// opções com '*' no fim de exatamente uma → { options, correct }
// As opções são BARALHADAS ao carregar: o autor pode escrever a certa em
// qualquer posição (até sempre em primeiro) sem que "o A" denuncie a resposta.
function parseStarredOptions(item, where, errors, { min = 4, max = 4 } = {}) {
  const raw = item.opcoes;
  if (!Array.isArray(raw) || raw.length < min || raw.length > max) {
    const esperado = min === max ? `exatamente ${min}` : `${min}-${max}`;
    errors.push(`${where}: precisa de ${esperado} opções (tem ${Array.isArray(raw) ? raw.length : 0})`);
    return null;
  }
  const options = [];
  const starred = [];
  raw.forEach((option, i) => {
    const text = String(option);
    if (/\s*\*\s*$/.test(text)) {
      starred.push(i);
      options.push(text.replace(/\s*\*\s*$/, '').trim());
    } else {
      options.push(text.trim());
    }
  });
  if (starred.length === 0) {
    errors.push(`${where}: nenhuma opção tem * (marca a certa com * no fim)`);
    return null;
  }
  if (starred.length > 1) {
    errors.push(`${where}: ${starred.length} opções têm * — só pode haver uma certa`);
    return null;
  }
  const correctText = options[starred[0]];
  const display = shuffle(options);
  return { options: display, correct: display.indexOf(correctText) };
}

// pergunta curta sem media = candidata da ronda A Bomba
function autoTags(text, media) {
  return !media && text.length <= 75 ? ['quick'] : undefined;
}

const NORMALIZERS = {
  choice(item, ctx) {
    const media = resolveMedia(item, ctx.where, ctx.errors);
    const parsed = parseStarredOptions(item, ctx.where, ctx.errors);
    if (!parsed) return null;
    return {
      id: ctx.id,
      type: 'choice',
      category: ctx.category,
      text: item.pergunta,
      options: parsed.options,
      correct: parsed.correct,
      ...(media ? { media } : {}),
      ...(autoTags(item.pergunta, media) ? { tags: autoTags(item.pergunta, media) } : {}),
    };
  },

  boolean(item, ctx) {
    if (typeof item.resposta !== 'boolean') {
      ctx.errors.push(`${ctx.where}: falta "resposta: true" ou "resposta: false"`);
      return null;
    }
    return {
      id: ctx.id,
      type: 'boolean',
      category: ctx.category,
      text: item.pergunta,
      correct: item.resposta,
    };
  },

  ordering(item, ctx) {
    const media = resolveMedia(item, ctx.where, ctx.errors);
    const raw = item.opcoes;
    if (!Array.isArray(raw) || raw.length !== 4) {
      ctx.errors.push(`${ctx.where}: precisa de exatamente 4 opções pela ordem certa`);
      return null;
    }
    // autor escreve pela ordem certa; baralhamos a apresentação aqui
    const inOrder = raw.map((o) => String(o).trim());
    let display = shuffle(inOrder);
    if (display.every((v, i) => v === inOrder[i])) {
      // saiu igual à ordem certa — roda uma posição para não denunciar
      display = [...display.slice(1), display[0]];
    }
    const correct = inOrder.map((item2) => display.indexOf(item2));
    return {
      id: ctx.id,
      type: 'ordering',
      category: ctx.category,
      text: item.pergunta,
      options: display,
      correct,
      ...(media ? { media } : {}),
    };
  },

  memory(item, ctx) {
    const media = resolveMedia(item, ctx.where, ctx.errors);
    if (!media) {
      ctx.errors.push(`${ctx.where}: pergunta de vídeo precisa de "video: 'ficheiro.mp4'"`);
      return null;
    }
    const parsed = parseStarredOptions(item, ctx.where, ctx.errors);
    if (!parsed) return null;
    // "O Que Mudou": segunda imagem opcional, mostrada JUNTO à pergunta para
    // comparar com a que passou na fase MEDIA (imagem: A → imagemDepois: B).
    const mediaAfter = item.imagemDepois
      ? {
          type: 'image',
          url: item.imagemDepois.startsWith('/')
            ? item.imagemDepois
            : `/media/images/${item.imagemDepois}`,
        }
      : null;
    return {
      id: ctx.id,
      type: 'memory',
      category: ctx.category,
      text: item.pergunta,
      media,
      ...(mediaAfter ? { mediaAfter } : {}),
      options: parsed.options,
      correct: parsed.correct,
    };
  },

  pairs(item, ctx) {
    if (!item.esquerda || !item.direita) {
      ctx.errors.push(`${ctx.where}: par precisa de "esquerda" e "direita"`);
      return null;
    }
    return {
      id: ctx.id,
      category: ctx.category,
      left: String(item.esquerda),
      right: String(item.direita),
    };
  },

  // O Intérprete (estilo Taboo): alvo marcado com * nas opções + palavras
  // proibidas escritas à mão — as que tornariam a descrição trivial.
  interprete(item, ctx) {
    // 6 candidatos por carta (mais difícil do que os 4 do resto do jogo)
    const parsed = parseStarredOptions(item, ctx.where, ctx.errors, { min: 5, max: 8 });
    if (!parsed) return null;
    const proibidas = Array.isArray(item.proibidas)
      ? item.proibidas.map((w) => String(w).trim()).filter(Boolean)
      : [];
    if (proibidas.length < 3) {
      ctx.errors.push(`${ctx.where}: precisa de pelo menos 3 "proibidas" (tem ${proibidas.length})`);
      return null;
    }
    return {
      id: ctx.id,
      type: 'interprete',
      category: ctx.category,
      text: item.pergunta,
      options: parsed.options,
      correct: parsed.correct,
      forbidden: proibidas,
    };
  },

  // O Salto: a resposta é um número; min/max são os extremos do slider no
  // telemóvel e passo a sua resolução. A resposta NÃO deve ficar sempre a meio.
  numeric(item, ctx) {
    const [answer, min, max] = [item.resposta, item.min, item.max].map(Number);
    const step = item.passo === undefined ? 1 : Number(item.passo);
    if (![answer, min, max, step].every(Number.isFinite) || item.resposta === undefined) {
      ctx.errors.push(`${ctx.where}: precisa de "resposta", "min" e "max" numéricos`);
      return null;
    }
    return {
      id: ctx.id,
      type: 'numeric',
      category: ctx.category,
      text: item.pergunta,
      answer,
      min,
      max,
      step,
      unit: item.unidade ? String(item.unidade) : '',
    };
  },

  // A Mentira Coletiva: resposta em texto. aceites = outras formas de a escrever (quem
  // as escrever tem de inventar outra); iscos = mentiras da casa, se faltarem as dos jogadores.
  open(item, ctx) {
    const list = (value) => (Array.isArray(value) ? value.map((s) => String(s).trim()).filter(Boolean) : []);
    if (!item.resposta) {
      ctx.errors.push(`${ctx.where}: falta "resposta"`);
      return null;
    }
    return {
      id: ctx.id,
      type: 'open',
      category: ctx.category,
      text: item.pergunta,
      correct: String(item.resposta).trim(),
      accepted: list(item.aceites),
      decoys: list(item.iscos),
    };
  },

  // Cadeia: lista de itens certos + intrusos. O autor escreve os dois grupos;
  // aqui baralham-se juntos e guardam-se os índices dos certos.
  lista(item, ctx) {
    const certas = Array.isArray(item.certas) ? item.certas.map((s) => String(s).trim()) : [];
    const intrusos = Array.isArray(item.intrusos) ? item.intrusos.map((s) => String(s).trim()) : [];
    if (certas.length < 5 || intrusos.length < 2) {
      ctx.errors.push(`${ctx.where}: lista precisa de >=5 "certas" e >=2 "intrusos" (tem ${certas.length}/${intrusos.length})`);
      return null;
    }
    if (certas.length + intrusos.length > 12) {
      ctx.errors.push(`${ctx.where}: máximo 12 itens no total (tem ${certas.length + intrusos.length})`);
      return null;
    }
    const items = shuffle([...certas, ...intrusos]);
    const correct = items
      .map((text, i) => (certas.includes(text) ? i : -1))
      .filter((i) => i >= 0);
    return {
      id: ctx.id,
      type: 'lista',
      category: ctx.category,
      text: item.pergunta,
      items,
      correct,
    };
  },
};

function loadAuthoredBanks(rootDir = PERGUNTAS_DIR) {
  const banks = { choice: [], boolean: [], ordering: [], memory: [], pairs: [], lista: [], interprete: [], numeric: [], open: [] };
  const errors = [];

  if (!fs.existsSync(rootDir)) {
    errors.push(`pasta de perguntas não encontrada: ${rootDir}`);
    return { banks, errors };
  }

  for (const [dirName, type] of Object.entries(TYPE_DIRS)) {
    const dir = path.join(rootDir, dirName);
    if (!fs.existsSync(dir)) continue;

    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort();
    for (const file of files) {
      const relative = `${path.basename(rootDir)}/${dirName}/${file}`;
      const slug = path.basename(file, '.js');
      let mod;
      try {
        mod = require(path.join(dir, file));
      } catch (err) {
        errors.push(`${relative}: erro de sintaxe — ${err.message.split('\n')[0]}`);
        continue;
      }

      const category = mod.categoria || slug;
      const items = mod.perguntas;
      if (!Array.isArray(items)) {
        errors.push(`${relative}: falta "perguntas: [...]"`);
        continue;
      }

      items.forEach((item, i) => {
        const where = `${relative}, pergunta ${i + 1}`;
        if (type !== 'pairs' && !item.pergunta) {
          errors.push(`${where}: falta o texto em "pergunta"`);
          return;
        }
        const ctx = { where, category, errors, id: `${dirName}-${slug}-${i + 1}` };
        const normalized = NORMALIZERS[type](item, ctx);
        if (!normalized) return;
        if (item.dificuldade !== undefined) {
          if (isDifficulty(item.dificuldade)) normalized.difficulty = item.dificuldade;
          else errors.push(`${where}: "dificuldade" tem de ser ${LEVELS.join(', ')} (1 = fácil, ${LEVELS.length} = difícil) — está ${JSON.stringify(item.dificuldade)}`);
        }
        banks[type].push(normalized);
      });
    }
  }

  return { banks, errors };
}

module.exports = { loadAuthoredBanks, PERGUNTAS_DIR };
