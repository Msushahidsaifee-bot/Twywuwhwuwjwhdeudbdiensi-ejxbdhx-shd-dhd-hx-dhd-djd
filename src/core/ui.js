import { Utils } from './utils.js';

export const UI = {
  _modalToken: 0,
  toast(msg) {
    const host = document.getElementById('toast-host');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML =
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#14A44A" stroke-width="2.5" stroke-linecap="round"><path d="M20 6 9 17l-5-5"/></svg>' +
      '<span>' + Utils.esc(msg) + '</span>';
    host.appendChild(el);
    setTimeout(() => {
      el.classList.add('is-leaving');
      setTimeout(() => el.remove(), 220);
    }, 2600);
  },
  openModal({ title, bodyHtml, footHtml, size }) {
    this._modalToken++;
    const root = document.getElementById('modal-root');
    const card = document.getElementById('modal-card');
    root.classList.remove('is-closing');
    card.className = 'modal' + (size ? ' ' + size : '');
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-foot').innerHTML = footHtml || '';
    root.hidden = false;
  },
  closeModal() {
    const root = document.getElementById('modal-root');
    if (root.hidden) return;
    const token = ++this._modalToken;
    root.classList.add('is-closing');
    setTimeout(() => {
      if (this._modalToken !== token) return;
      root.classList.remove('is-closing');
      root.hidden = true;
      document.getElementById('modal-body').innerHTML = '';
      document.getElementById('modal-foot').innerHTML = '';
    }, 170);
  },
  confirm(title, message, confirmLabel, onConfirm) {
    this.openModal({
      title,
      size: 'sm',
      bodyHtml: '<p style="font-size:13.5px;color:var(--dark-70);line-height:1.55">' + Utils.esc(message) + '</p>',
      footHtml:
        '<button type="button" class="btn btn-secondary btn-sm" id="m-cancel">Cancel</button>' +
        '<button type="button" class="btn btn-dark btn-sm" id="m-confirm">' + Utils.esc(confirmLabel || 'Confirm') + '</button>',
    });
    document.getElementById('m-cancel').onclick = () => this.closeModal();
    document.getElementById('m-confirm').onclick = () => {
      this.closeModal();
      onConfirm();
    };
  },
  confirmType(title, message, requiredWord, confirmLabel, onConfirm) {
    this.openModal({
      title,
      size: 'sm',
      bodyHtml:
        '<p style="font-size:13.5px;color:var(--dark-70);line-height:1.55">' + Utils.esc(message) + '</p>' +
        '<div class="field" style="margin-top:8px"><label class="field-label">Type <span class="mono">' + Utils.esc(requiredWord) + '</span> to confirm</label><input id="m-type-confirm" class="input mono" autocomplete="off" placeholder="' + Utils.esc(requiredWord) + '" /></div>',
      footHtml:
        '<button type="button" class="btn btn-secondary btn-sm" id="m-cancel">Cancel</button>' +
        '<button type="button" class="btn btn-dark btn-sm" id="m-confirm" disabled>' + Utils.esc(confirmLabel || 'Confirm') + '</button>',
    });
    const inp = document.getElementById('m-type-confirm');
    const ok = document.getElementById('m-confirm');
    inp.addEventListener('input', () => {
      ok.disabled = inp.value.trim().toUpperCase() !== requiredWord.toUpperCase();
    });
    document.getElementById('m-cancel').onclick = () => this.closeModal();
    ok.onclick = () => {
      if (ok.disabled) return;
      this.closeModal();
      onConfirm();
    };
    setTimeout(() => inp.focus(), 60);
  },
  init() {
    document.getElementById('modal-close').addEventListener('click', () => UI.closeModal());
    document.getElementById('modal-root').addEventListener('click', (e) => {
      if (e.target.id === 'modal-root') UI.closeModal();
    });
    document.addEventListener('keydown', (e) => {
      const modalRoot = document.getElementById('modal-root');
      if (modalRoot.hidden) return;
      if (e.key === 'Escape') {
        UI.closeModal();
        return;
      }
      if (document.getElementById('tpl-modal-stage')) {
        if (e.key === 'ArrowLeft') {
          const prevBtn = document.getElementById('tpl-prev-btn');
          if (prevBtn) prevBtn.click();
        } else if (e.key === 'ArrowRight') {
          const nextBtn = document.getElementById('tpl-next-btn');
          if (nextBtn) nextBtn.click();
        }
      }
    });
    window.addEventListener('unhandledrejection', (e) => {
      const name = e && e.reason && e.reason.name;
      if (name === 'AbortError' || name === 'NotAllowedError') e.preventDefault();
    });
  },
};

export function statCardHtml(label, value, sub, greenVal) {
  return (
    '<div class="stat-card">' +
      '<div class="stat-card-top"><span class="stat-label">' + Utils.esc(label) + '</span></div>' +
      '<div class="stat-value' + (greenVal ? ' accent' : '') + '">' + Utils.esc(value) + '</div>' +
      '<div class="stat-sub">' + Utils.esc(sub) + '</div>' +
    '</div>'
  );
}


export function initSlideableFab({ fab, btnEdit, btnPreview, ignoreSelector, onChange }) {
  const thumb = fab.querySelector('.studio-fab-thumb');
  const customThumbLayout = fab.classList.contains('studio-fab-has-color');
  let isPreview = false;

  const syncThumb = (pctOverride) => {
    if (!customThumbLayout) {
      thumb.style.transform = pctOverride == null ? '' : 'translateX(' + (pctOverride * 100) + '%)';
      return;
    }
    const editLeft = btnEdit.offsetLeft;
    const editW = btnEdit.offsetWidth;
    const prevLeft = btnPreview.offsetLeft;
    const prevW = btnPreview.offsetWidth;
    if (!editW || !prevW) return;
    const p = pctOverride == null ? (isPreview ? 1 : 0) : pctOverride;
    const curLeft = editLeft + (prevLeft - editLeft) * p;
    const curW = editW + (prevW - editW) * p;
    thumb.style.width = curW + 'px';
    thumb.style.transform = 'translateX(' + curLeft + 'px)';
  };

  const setMode = (preview) => {
    isPreview = Boolean(preview);
    fab.classList.toggle('is-preview', isPreview);
    btnEdit.classList.toggle('is-active', !isPreview);
    btnEdit.setAttribute('aria-selected', String(!isPreview));
    btnPreview.classList.toggle('is-active', isPreview);
    btnPreview.setAttribute('aria-selected', String(isPreview));
    syncThumb(null);
    if (typeof onChange === 'function') onChange(isPreview);
  };

  let dragActive = false;
  let dragged = false;
  let startX = 0;
  let startPct = 0;
  let maxSlide = 1;
  let downTarget = null;

  fab.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (ignoreSelector && e.target.closest(ignoreSelector)) return;
    dragActive = true;
    dragged = false;
    startX = e.clientX;
    startPct = isPreview ? 1 : 0;
    maxSlide = customThumbLayout
      ? Math.max(1, btnPreview.offsetLeft - btnEdit.offsetLeft)
      : Math.max(1, fab.clientWidth - 8 - thumb.offsetWidth);
    downTarget = btnPreview.contains(e.target) ? true : btnEdit.contains(e.target) ? false : null;
    fab.setPointerCapture(e.pointerId);
  });

  fab.addEventListener('pointermove', (e) => {
    if (!dragActive) return;
    const dx = e.clientX - startX;
    if (!dragged && Math.abs(dx) < 6) return;
    dragged = true;
    fab.classList.add('is-sliding');
    const pct = Math.min(1, Math.max(0, startPct + dx / maxSlide));
    syncThumb(pct);
    const overHalf = pct >= 0.5;
    btnEdit.classList.toggle('is-active', !overHalf);
    btnPreview.classList.toggle('is-active', overHalf);
  });

  const endDrag = (e) => {
    if (!dragActive) return;
    dragActive = false;
    fab.classList.remove('is-sliding');
    try { fab.releasePointerCapture(e.pointerId); } catch {}
    if (dragged) {
      const dx = e.clientX - startX;
      const pct = Math.min(1, Math.max(0, startPct + dx / maxSlide));
      setMode(pct >= 0.5);
    } else {
      setMode(downTarget !== null ? downTarget : !isPreview);
    }
    downTarget = null;
  };

  fab.addEventListener('pointerup', endDrag);
  fab.addEventListener('pointercancel', endDrag);

  btnEdit.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMode(false); }
  });
  btnPreview.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMode(true); }
  });

  if (customThumbLayout) {
    window.addEventListener('resize', () => syncThumb(null));
    requestAnimationFrame(() => syncThumb(null));
  }

  return { setMode, syncThumb };
}
