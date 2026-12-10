/**
 * Centralized soundtrack playlist from the shared cosmic-game-assets CDN
 * library. The game keeps no local copy of the track list: it imports the
 * library's own `CDN_TRACKS` export.
 *
 * The import is dynamic on purpose:
 *  - a static `import ... from 'https://…'` would break the offline/PWA
 *    build (Vite/Rollup must not try to resolve or bundle the remote URL),
 *  - the music player must start (silently, without music) when the CDN
 *    module cannot be fetched, e.g. fully offline on a first visit.
 *
 * Known issue in the current library release (v2.0.0): the exported list
 * omits track-01 and points track-08 at a `@v2.0.3` URL that returns 404
 * (there is no such tag). Per the task spec no local workaround list is
 * kept here — MusicPlayer already skips unavailable tracks, so playback
 * continues with the remaining tracks. Fix belongs upstream.
 */

export const CDN_TRACKS_URL =
  'https://cdn.jsdelivr.net/gh/Webpolka/cosmic-game-assets@v2.0.0/exports/cdn-tracks.js';

let cached = null;

/**
 * Load the centralized track list.
 * @param {(url: string) => Promise<object>} [importer] injection point for tests
 * @returns {Promise<string[]>} track URLs (empty array when unavailable)
 */
export async function loadCdnTracks(importer) {
  if (cached) return cached.slice();
  const load = importer || ((url) => import(/* @vite-ignore */ url));
  try {
    const mod = await load(CDN_TRACKS_URL);
    const tracks = mod && Array.isArray(mod.CDN_TRACKS) ? mod.CDN_TRACKS : [];
    cached = tracks.filter((url) => typeof url === 'string' && url.length > 0);
  } catch {
    // Do not cache failures: a later enable may retry the import (e.g. once
    // the network is back). The caller still gets an empty playlist now.
    cached = null;
    return [];
  }
  return cached.slice();
}

/** Test hook: forget the cached playlist so the next call re-imports. */
export function resetCdnTracksCache() {
  cached = null;
}
