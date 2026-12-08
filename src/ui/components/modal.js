import { t } from '../../i18n/index.js';

let activeModal = null;

/**
 * Show a modal. Returns { close, element }.
 */
export function openModal({ title, subtitle = '', body = '', actions = [], dismissible = true }) {
  if (activeModal) activeModal.close();

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-label="${escapeAttr(title)}">
      <div class="modal-glow" aria-hidden="true"></div>
      <h2 class="modal-title">${title}</h2>
      ${subtitle ? `<p class="modal-subtitle">${subtitle}</p>` : ''}
      ${body ? `<div class="modal-body">${body}</div>` : ''}
      <div class="modal-actions"></div>
    </div>`;

  const actionBar = backdrop.querySelector('.modal-actions');
  const close = () => {
    if (!backdrop.isConnected) return;
    document.removeEventListener('keydown', onKey);
    backdrop.classList.add('is-closing');
    setTimeout(() => backdrop.remove(), 140);
    if (activeModal?.element === backdrop) activeModal = null;
  };

  const onKey = (event) => {
    if (event.key === 'Escape' && dismissible) close();
  };
  document.addEventListener('keydown', onKey);

  for (const action of actions) {
    const button = document.createElement('button');
    button.className = `btn ${action.kind === 'primary' ? 'btn-primary' : 'btn-ghost'} ${
      action.danger ? 'btn-danger' : ''
    }`;
    button.textContent = action.label;
    button.addEventListener('click', () => {
      if (action.onClick) action.onClick(close);
      else close();
    });
    actionBar.appendChild(button);
  }

  if (!actions.length) {
    const button = document.createElement('button');
    button.className = 'btn btn-primary';
    button.textContent = t('modal.close');
    button.addEventListener('click', close);
    actionBar.appendChild(button);
  }

  if (dismissible) {
    backdrop.addEventListener('pointerdown', (event) => {
      if (event.target === backdrop) close();
    });
  }

  document.body.appendChild(backdrop);
  requestAnimationFrame(() => backdrop.classList.add('is-open'));

  activeModal = { close, element: backdrop };
  return activeModal;
}

export function confirmDialog({
  title,
  message,
  confirmLabel = t('common.confirm'),
  cancelLabel = t('common.cancel'),
  danger = false,
}) {
  return new Promise((resolve) => {
    let settled = false;
    const modal = openModal({
      title,
      body: `<p class="modal-message">${message}</p>`,
      dismissible: true,
      actions: [
        {
          label: cancelLabel,
          kind: 'ghost',
          onClick: (close) => {
            settled = true;
            close();
            resolve(false);
          },
        },
        {
          label: confirmLabel,
          kind: 'primary',
          danger,
          onClick: (close) => {
            settled = true;
            close();
            resolve(true);
          },
        },
      ],
    });
    const observer = new MutationObserver(() => {
      if (!modal.element.isConnected) {
        observer.disconnect();
        if (!settled) resolve(false);
      }
    });
    observer.observe(document.body, { childList: true });
  });
}

function escapeAttr(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

export function closeActiveModal() {
  if (activeModal) activeModal.close();
}
