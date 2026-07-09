/**
 * Modal Component
 * Centralized helper to create, open, and close accessible modal dialogs.
 */
const Modal = (() => {
  let activeModal = null;

  /**
   * Opens a modal dialog.
   * @param {Object} config
   * @param {string} config.title - Modal heading.
   * @param {string} config.body - HTML string for the modal body.
   * @param {Array<{label:string, class:string, id:string, onClick:Function}>} [config.actions=[]] - Footer action buttons.
   * @param {string} [config.size=''] - Optional size class ('modal-lg', 'modal-sm').
   * @returns {{el: HTMLElement, close: Function}} The overlay element and close method.
   */
  function open({ title, body, actions = [], size = '' }) {
    close(); // Close any existing modal first

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.id = 'active-modal-overlay';

    const actionsHtml = actions.map(a => 
      `<button class="btn ${a.class || 'btn-outline'}" id="${a.id || ''}">${a.label}</button>`
    ).join('');

    overlay.innerHTML = `
      <div class="modal-card ${size}" role="dialog" aria-modal="true" aria-labelledby="modal-title-el">
        <div class="modal-header">
          <h3 class="modal-title" id="modal-title-el">${title}</h3>
          <button class="modal-close" id="modal-close-btn" aria-label="Close modal">×</button>
        </div>
        <div class="modal-body">${body}</div>
        ${actions.length > 0 ? `<div class="modal-footer">${actionsHtml}</div>` : ''}
      </div>
    `;

    document.body.appendChild(overlay);
    activeModal = overlay;

    // Trigger CSS animation
    requestAnimationFrame(() => overlay.classList.add('active'));

    // Close button handler
    document.getElementById('modal-close-btn')?.addEventListener('click', close);

    // Close on backdrop click
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });

    // Bind action button handlers
    actions.forEach(a => {
      if (a.id && a.onClick) {
        document.getElementById(a.id)?.addEventListener('click', a.onClick);
      }
    });

    // Keyboard escape listener
    const keyHandler = (e) => {
      if (e.key === 'Escape') {
        close();
        document.removeEventListener('keydown', keyHandler);
      }
    };
    document.addEventListener('keydown', keyHandler);

    return { el: overlay, close };
  }

  /**
   * Closes the currently active modal dialog.
   */
  function close() {
    if (activeModal) {
      activeModal.classList.remove('active');
      setTimeout(() => {
        activeModal?.remove();
        activeModal = null;
      }, 300);
    }
  }

  /**
   * Shows a confirmation dialog. Returns Promise<boolean>.
   * @param {string} title - Confirm heading.
   * @param {string} message - Confirmation body text.
   * @param {string} [confirmLabel='Confirm'] - Label for confirm action.
   * @param {string} [confirmClass='btn-danger'] - Button class.
   * @returns {Promise<boolean>} Resolves true if confirmed, false if cancelled.
   */
  function confirm(title, message, confirmLabel = 'Confirm', confirmClass = 'btn-danger') {
    return new Promise((resolve) => {
      open({
        title,
        body: `<p style="font-size:14px; color:var(--text-secondary); line-height:1.6;">${message}</p>`,
        actions: [
          { label: 'Cancel', class: 'btn-outline', id: 'confirm-cancel-btn', onClick: () => { close(); resolve(false); } },
          { label: confirmLabel, class: confirmClass, id: 'confirm-ok-btn', onClick: () => { close(); resolve(true); } }
        ]
      });
    });
  }

  return { open, close, confirm };
})();

window.Modal = Modal;
