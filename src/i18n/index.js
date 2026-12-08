const STORAGE_KEY = 'cosmic-draughts:language:v1';

import ru from './ru.js';
import en from './en.js';

const DICTIONARIES = { ru, en };
const SUPPORTED = Object.keys(DICTIONARIES);

let current = detectInitial();

function detectInitial() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && DICTIONARIES[saved]) return saved;
  } catch {
    // ignore
  }
  const candidates = [];
  try {
    if (Array.isArray(navigator.languages)) candidates.push(...navigator.languages);
  } catch {
    // ignore
  }
  try {
    if (navigator.language) candidates.push(navigator.language);
  } catch {
    // ignore
  }
  for (const lang of candidates) {
    if (typeof lang === 'string' && lang.toLowerCase().startsWith('ru')) return 'ru';
  }
  return 'en';
}

export function supportedLanguages() {
  return SUPPORTED.slice();
}

export function getLang() {
  return current;
}

export function setLang(lang) {
  if (!DICTIONARIES[lang]) return false;
  current = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore
  }
  return true;
}

export function isLang(lang) {
  return current === lang;
}

function interpolate(template, vars) {
  if (!vars) return template;
  return String(template).replace(/\{(\w+)\}/g, (match, name) => {
    if (Object.prototype.hasOwnProperty.call(vars, name)) return vars[name];
    return match;
  });
}

export function t(key, vars) {
  const dict = DICTIONARIES[current] || DICTIONARIES.en;
  let value = dict && Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : undefined;
  if (value === undefined) {
    const fallback = DICTIONARIES.en;
    value = fallback && Object.prototype.hasOwnProperty.call(fallback, key) ? fallback[key] : undefined;
  }
  if (value === undefined) return key;
  return interpolate(value, vars);
}

export function hasTranslation(key) {
  const dict = DICTIONARIES[current] || DICTIONARIES.en;
  return Boolean(dict && Object.prototype.hasOwnProperty.call(dict, key));
}