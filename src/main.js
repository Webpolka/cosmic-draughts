import './styles/main.css';
import { App } from './ui/app.js';
import { t } from './i18n/index.js';
import { registerSW } from 'virtual:pwa-register';

const app = new App(document.getElementById('app'), document.getElementById('starfield'));
window.cosmicDraughts = app;

registerSW({
  immediate: true,
  onOfflineReady() {
    app.toast(t('storage.offlineReady'));
  },
  onNeedRefresh() {
    app.toast(t('storage.updateAvailable'), 6000);
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    // Poll for a new deployment while the app stays open.
    setInterval(() => registration.update().catch(() => {}), 30 * 60 * 1000);
  },
});
