import './styles/main.css';
import { App } from './ui/app.js';
import { t } from './i18n/index.js';
import { registerServiceWorker } from './pwa/register.js';

const app = new App(document.getElementById('app'), document.getElementById('starfield'));
window.cosmicDraughts = app;

registerServiceWorker({
  onOfflineReady() {
    app.toast(t('pwa.offlineReady'));
  },
  onNeedRefresh(update) {
    app.toast(t('pwa.update'), 0, {
      label: t('pwa.reload'),
      onClick: () => update(true),
    });
  },
});
