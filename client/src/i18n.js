// i18n mínimo: o idioma é fixo por arranque do servidor (QUIZ_LANG) e chega
// via /api/server-info ANTES do primeiro render (ver main.jsx) — por isso t()
// é uma função pura, sem hooks, e funciona também em constantes de módulo.
// Uso: t('Texto em português', 'English text')
let lang = 'pt';

export const setLang = (value) => {
  lang = value === 'en' ? 'en' : 'pt';
  document.documentElement.lang = lang;
};

export const getLang = () => lang;

export const t = (pt, en) => (lang === 'en' ? en : pt);
