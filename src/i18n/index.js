import ru from './ru.js';
import en from './en.js';

/**
 * Localization runtime — shared Cosmic routing (same scheme as Cosmic
 * Chess and Cosmic Games):
 *
 * 1. URL path segment `/ru/` or `/en/` wins.
 * 2. Shared storage key `cosmic-universe-lang` (one-time migration from
 *    the legacy Draughts key `cosmic-draughts:language:v1`).
 * 3. Supported browser language (`navigator.languages`).
 * 4. English.
 *
 * The query string NEVER selects a language — there is no `?lang=`
 * support. Switching language updates the URL segment through the
 * History API without a reload; Back/Forward (`popstate`) re-applies
 * the language of the history entry.
 */

const DICTIONARIES = { ru, en };
const SUPPORTED = Object.keys(DICTIONARIES);
export const DEFAULT_LANG = 'en';
export const TRANSLATIONS = DICTIONARIES;

const STORAGE_KEY = 'cosmic-universe-lang';
const LEGACY_STORAGE_KEY = 'cosmic-draughts:language:v1';
const UNIVERSE_BASE = 'https://webpolka.github.io/cosmic-games/';

export function isSupported(id) {
  return Object.prototype.hasOwnProperty.call(DICTIONARIES, id);
}

function storageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStoredLocale(id) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
    // Migration is complete once the shared key is written: drop the
    // legacy Draughts key so only the shared one remains.
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    /* storage may be unavailable (private mode) */
  }
}

function readStoredLocale() {
  const shared = storageGet(STORAGE_KEY);
  if (isSupported(shared)) return shared;
  const legacy = storageGet(LEGACY_STORAGE_KEY);
  if (isSupported(legacy)) return legacy;
  return null;
}

function readBrowserLocale() {
  try {
    const list = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const value of list) {
      const prefix = String(value ?? '').toLowerCase().split('-')[0];
      if (isSupported(prefix)) return prefix;
    }
  } catch {
    /* navigator may be unavailable */
  }
  return null;
}

/** Language from a pathname's last segment (`/cosmic-draughts/ru/` → `ru`), or null. */
export function languageFromPath(pathname) {
  if (typeof pathname !== 'string') return null;
  const segments = pathname.split('/').filter(Boolean);
  const last = segments[segments.length - 1];
  return isSupported(last) ? last : null;
}

/**
 * Pure priority resolution (path > stored > browser > EN), exported for
 * tests. `stored` is the value already read from storage (shared key,
 * with the legacy key as migration source); `browserLanguages` is a
 * navigator.languages-like list.
 */
export function resolveLocale({ pathname = '', stored = null, browserLanguages = [] } = {}) {
  const fromPath = languageFromPath(pathname);
  if (fromPath) return fromPath;
  if (isSupported(stored)) return stored;
  for (const value of browserLanguages || []) {
    const prefix = String(value ?? '').toLowerCase().split('-')[0];
    if (isSupported(prefix)) return prefix;
  }
  return DEFAULT_LANG;
}

function currentPathname() {
  try {
    if (typeof window !== 'undefined' && window.location) return window.location.pathname || '';
  } catch {
    /* ignore */
  }
  try {
    if (typeof location !== 'undefined' && location) return location.pathname || '';
  } catch {
    /* ignore */
  }
  return '';
}

/**
 * Detect the active locale with the shared priority (path > stored >
 * browser > EN). A detected segment or a migrated legacy value is
 * persisted to the shared key, so later segment-less visits (root URL,
 * PWA launch) keep that choice. The query string is never consulted.
 */
export function detectLocale(pathname = currentPathname()) {
  const fromPath = languageFromPath(pathname);
  if (fromPath) {
    writeStoredLocale(fromPath);
    return fromPath;
  }
  const stored = readStoredLocale();
  if (stored) {
    // Rewrites a migrated legacy value under the shared key and drops
    // the legacy key; value-wise a no-op when already shared.
    writeStoredLocale(stored);
    return stored;
  }
  let prefs = [];
  try {
    prefs = navigator.languages?.length ? navigator.languages : [navigator.language];
  } catch {
    prefs = [];
  }
  return resolveLocale({ pathname, stored: null, browserLanguages: prefs });
}

let current = detectLocale();
const listeners = new Set();

/** Path for `id`: current app prefix with the locale segment set to id. */
function pathForLocale(id, pathname = currentPathname()) {
  const segments = String(pathname).split('/').filter(Boolean);
  const last = segments[segments.length - 1];
  if (isSupported(last)) segments.pop();
  segments.push(id);
  return `/${segments.join('/')}/`;
}

function syncLocaleUrl(next, previous) {
  try {
    if (typeof window === 'undefined' || !window.location || !window.history) return;
    const desired = pathForLocale(next, window.location.pathname);
    if (window.location.pathname === desired) {
      if (window.history.state?.locale !== next) {
        window.history.replaceState({ locale: next }, '', window.location.href);
      }
      return;
    }
    if (window.history.state?.locale !== previous) {
      window.history.replaceState({ locale: previous }, '', window.location.href);
    }
    window.history.pushState({ locale: next }, '', desired);
  } catch {
    /* history may be unavailable; the in-place switch still applies */
  }
}

function setMeta(selector, attr, value) {
  try {
    const el = document.querySelector(selector);
    if (el && value) el.setAttribute(attr, value);
  } catch {
    /* ignore */
  }
}

// Static root canonical/og:url captured once, before any in-place switch
// rewrites them. Back to the segment-less root restores these (x-default).
let rootCanonical = null;
let rootOgUrl = null;
try {
  if (typeof document !== 'undefined') {
    rootCanonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') || null;
    rootOgUrl = document.querySelector('meta[property="og:url"]')?.getAttribute('content') || null;
  }
} catch {
  /* ignore */
}

function absoluteLocaleUrl(id) {
  try {
    const link = document.querySelector('link[rel="canonical"]');
    if (link?.href) {
      const url = new URL(link.href);
      const segments = url.pathname.split('/').filter(Boolean);
      const last = segments[segments.length - 1];
      if (isSupported(last)) segments.pop();
      segments.push(id);
      url.pathname = `/${segments.join('/')}/`;
      url.search = '';
      url.hash = '';
      return url.href;
    }
  } catch {
    /* fall through to the current origin */
  }
  return new URL(pathForLocale(id), window.location.href).href;
}

function syncDocumentMeta() {
  try {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = current;
    const title = t('seo.title') !== 'seo.title' ? t('seo.title') : t('app.title');
    const description =
      t('seo.description') !== 'seo.description' ? t('seo.description') : t('app.metaDescription');
    document.title = title;
    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', description);
    setMeta('meta[property="og:locale"]', 'content', current === 'ru' ? 'ru_RU' : 'en_US');
    setMeta('meta[name="twitter:title"]', 'content', title);
    setMeta('meta[name="twitter:description"]', 'content', description);
    if (languageFromPath(currentPathname())) {
      const localeUrl = absoluteLocaleUrl(current);
      setMeta('link[rel="canonical"]', 'href', localeUrl);
      setMeta('meta[property="og:url"]', 'content', localeUrl);
    } else {
      if (rootCanonical) setMeta('link[rel="canonical"]', 'href', rootCanonical);
      if (rootOgUrl) setMeta('meta[property="og:url"]', 'content', rootOgUrl);
    }
    for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
      const el = document.querySelector(selector);
      const content = el?.getAttribute('content');
      if (content) {
        el.setAttribute(
          'content',
          content.replace(/og-image(?:-ru)?\.png/, current === 'ru' ? 'og-image-ru.png' : 'og-image.png'),
        );
      }
    }
  } catch {
    /* ignore */
  }
}

function syncSwitches() {
  try {
    if (typeof document === 'undefined') return;
    for (const btn of document.querySelectorAll('[data-lang]')) {
      const active = btn.dataset.lang === current;
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-selected', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  } catch {
    /* ignore */
  }
}

/**
 * Switch language instantly (no reload): persist to the shared key, move
 * the URL to `/<id>/` via the History API (unless `push: false`, used by
 * popstate where the address already names the target), and notify
 * listeners so the app re-renders the current screen.
 * Returns true when the language actually changed.
 */
export function setLocale(id, { persist = true, push = true } = {}) {
  const next = isSupported(id) ? id : DEFAULT_LANG;
  const previous = current;
  if (persist) writeStoredLocale(next);
  const changed = next !== current;
  current = next;
  if (push) syncLocaleUrl(next, previous);
  syncDocumentMeta();
  syncSwitches();
  for (const fn of listeners) {
    try {
      fn(current);
    } catch {
      /* a broken listener must not break the switch */
    }
  }
  return changed;
}

/** Back-compat wrappers for the existing screens. */
export function getLang() {
  return current;
}

export function getLocale() {
  return current;
}

export function setLang(lang) {
  if (!isSupported(lang)) return false;
  setLocale(lang);
  // setLocale already persisted; keep the legacy return contract.
  return current === lang;
}

export function isLang(lang) {
  return current === lang;
}

/** Subscribe to language changes. Returns an unsubscribe function. */
export function onLocaleChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Back/Forward: the address (or the locale tag stored on the entry when
// the entry is the segment-less root) names the language to show. No new
// history entry is created here.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('popstate', (event) => {
    const fromState = event.state?.locale;
    const target = isSupported(fromState) ? fromState : detectLocale();
    if (target !== current) setLocale(target, { persist: true, push: false });
    else writeStoredLocale(target);
  });
}

/**
 * Cosmic Games URL for the language active at the moment of the call,
 * as a path segment (`/cosmic-games/ru/` or `/cosmic-games/en/`). Any
 * `lang` query parameter from an old template is dropped, never generated.
 */
export function buildUniverseUrl(base = UNIVERSE_BASE) {
  const lang = isSupported(current) ? current : DEFAULT_LANG;
  try {
    const url = new URL(base, window.location.href);
    url.searchParams.delete('lang');
    url.hash = '';
    const segments = url.pathname.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    if (isSupported(last)) segments.pop();
    segments.push(lang);
    url.pathname = `/${segments.join('/')}/`;
    return url.href;
  } catch {
    return `${String(base).replace(/\?.*$/, '')}${lang}/`;
  }
}

/**
 * Bind a "back to Cosmic Games" link: keep its href rebuilt from the
 * current language at bind time, on every language change, and again in
 * the click handler. Navigation stays the link's plain default — no
 * preventDefault, no window.open.
 */
export function bindUniverseLink(el) {
  if (!el || el.dataset.universeBound) return;
  el.dataset.universeBound = 'true';
  const base = el.getAttribute('href') || UNIVERSE_BASE;
  const refresh = () => {
    writeStoredLocale(isSupported(current) ? current : DEFAULT_LANG);
    el.setAttribute('href', buildUniverseUrl(base));
  };
  refresh();
  onLocaleChange(refresh);
  el.addEventListener('click', refresh);
}

export function supportedLanguages() {
  return SUPPORTED.slice();
}

function interpolate(template, vars) {
  if (!vars) return template;
  return String(template).replace(/\{\w+\}/g, (match, name) => {
    const key = match.slice(1, -1);
    void name;
    return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : match;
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
