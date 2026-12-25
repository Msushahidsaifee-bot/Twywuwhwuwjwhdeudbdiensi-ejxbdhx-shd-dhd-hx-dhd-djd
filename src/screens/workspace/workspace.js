import { state } from '../../core/state.js';
import { Router, createNewInvoice } from '../../core/router.js';
import { Payments } from '../payments/payments.js';

export function initWorkspaceEvents() {
  // Global delegated routing & quick actions
  document.addEventListener('click', (e) => {
    const routeBtn = e.target.closest('[data-route]');
    if (routeBtn) {
      const targetRoute = routeBtn.getAttribute('data-route');
      if (routeBtn.id === 'hero-btn-dashboard') {
        if (routeBtn.classList.contains('is-pressing')) return;
        routeBtn.classList.add('is-pressing');
        setTimeout(() => {
          routeBtn.classList.remove('is-pressing');
          Router.go(targetRoute);
        }, 180);
        return;
      }
      Router.go(targetRoute);
      return;
    }

    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      const a = actionBtn.getAttribute('data-action');
      if (a === 'create-invoice') createNewInvoice();
      else if (a === 'open-record-payment') Payments.openRecordModal();
      return;
    }

    const payInvBtn = e.target.closest('[data-pay-inv]');
    if (payInvBtn) { e.stopPropagation(); Payments.openRecordModal(payInvBtn.getAttribute('data-pay-inv')); return; }

    const openInv = e.target.closest('[data-open-inv]');
    if (openInv) {
      const id = openInv.getAttribute('data-open-inv');
      if (id && state.data.invoices.some((x) => x.id === id)) {
        state.activeInvoiceId = id;
        Router.go('editor');
      }
      return;
    }
  });

  // Sidebar drawer open/close (closes drawer cleanly without shifting inner elements)
  document.getElementById('btn-sidebar-collapse').addEventListener('click', () => {
    const sb = document.getElementById('sidebar');
    const bd = document.getElementById('sidebar-backdrop');
    if (window.innerWidth < 1024) {
      sb.classList.remove('is-mobile-open');
      bd.hidden = true;
    } else {
      sb.classList.add('is-closed');
    }
  });
  document.getElementById('btn-mobile-menu').addEventListener('click', () => {
    const sb = document.getElementById('sidebar');
    const bd = document.getElementById('sidebar-backdrop');
    if (window.innerWidth < 1024) {
      const open = sb.classList.toggle('is-mobile-open');
      bd.hidden = !open;
    } else {
      sb.classList.toggle('is-closed');
    }
  });
  document.getElementById('sidebar-backdrop').addEventListener('click', () => {
    document.getElementById('sidebar').classList.remove('is-mobile-open');
    document.getElementById('sidebar-backdrop').hidden = true;
  });

  // Prevent native long-press copy/cut/delete callout on buttons and non-editable UI controls
  document.addEventListener('contextmenu', (e) => {
    const editable = e.target.closest('input, textarea, select, [contenteditable="true"], [contenteditable="plaintext-only"], .a4-edit');
    if (!editable) e.preventDefault();
  });
}
