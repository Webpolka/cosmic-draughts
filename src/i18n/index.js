const STORAGE_KEY = 'cosmic-draughts:language:v1';

import ru from './ru.js';
import en from './en.js';

const DICTIONARIES = { ru, en };
const SUPPORTED = Object.keys(DICTIONARIES);
export const DEFAULT_LANG = 'en';

/**
 * Resolve the interface language from a query string (`?lang=`).
 * Only exact `ru` / `en` are accepted (case-insensitive); anything else,
 * including a missing parameter, falls back to English. Other parameters
 * in the URL are irrelevant here and are never modified by this module.
 */
export function languageFromSearch(search) {
  try {
    const value = new URLSearchParams(search || '').get('lang');
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (Object.prototype.hasOwnProperty.call(DICTIONARIES, normalized)) {
        return normalized;
      }
    }
  } catch {
    // A malformed query string must never break startup.
  }
  return DEFAULT_LANG;
}

function detectInitial() {
  // The URL parameter is authoritative and is read before the first render
  // (this module is evaluated synchronously during app bootstrap), so the
  // interface never flashes in the wrong language. Per the localization
  // spec, a missing/invalid parameter means English — the saved preference
  // and the browser locale intentionally do not override the URL.
  let search = '';
  try {
    if (typeof location !== 'undefined' && location) search = location.search || '';
  } catch {
    search = '';
  }
  return languageFromSearch(search);
}

let current = detectInitial();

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
