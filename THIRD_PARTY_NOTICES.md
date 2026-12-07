# Third-party components

Cosmic Draughts is built with a small, permissively licensed toolchain. The
game itself (rules engine, AI, rendering, interface, audio manager and storage)
is original code released under the MIT license in `LICENSE`.

| Component | Version | License | Purpose | Source |
| --- | --- | --- | --- | --- |
| Vite | 6.x | MIT | Development server and production bundling | https://github.com/vitejs/vite |
| vite-plugin-pwa | 0.21.x | MIT | Web App Manifest and Service Worker generation | https://github.com/vite-pwa/vite-plugin-pwa |
| Workbox (generated into `dist/sw.js`) | 7.x | MIT | Precaching and offline support in the built app | https://github.com/GoogleChrome/workbox |

Each project's full MIT license text is distributed with the package in
`node_modules/<package>/LICENSE` and is available at the URLs above. Workbox
code is embedded only in the generated service worker files of the production
build; it is MIT licensed and compatible with public distribution.

No GPL, AGPL or LGPL components are used. No external CDN, API, font or image
is required at runtime. Music files and the logo were supplied with the
project; the application icon and logo artwork were generated for this project
and carry the same MIT license as the rest of the repository.
