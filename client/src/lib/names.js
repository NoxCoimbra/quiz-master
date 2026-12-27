import LIMITS from '../../../shared/players/limits.json';

export const NAME_MAX = LIMITS.nameMax;

// Mesma contagem que o servidor (server/src/utils/names.js): um emoji ou uma
// letra acentuada vale 1. Browsers sem Intl.Segmenter contam code points.
const segmenter = Intl.Segmenter && new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const split = (name) => (segmenter ? [...segmenter.segment(name)].map((g) => g.segment) : [...name]);

export const nameLength = (name) => split(name).length;
export const cutName = (name) => split(name).slice(0, NAME_MAX).join('');
export const cleanName = (name) => cutName(name.trim().replace(/\s+/g, ' ')).trim();
