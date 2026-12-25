import './styles/tokens-base.css';
import './screens/landing/landing.css';
import './screens/workspace/workspace.css';
import './screens/editor/editor.css';
import './screens/templates/templates.css';
import './screens/settings/settings.css';
import './styles/overlays-responsive-motion-print.css';
import './screens/qr/qr.css';
import './styles/workflows-and-backup.css';

import './core/qr-lib.ts';
import './local-backup.ts';

import landingHtml from './screens/landing/landing.html?raw';
import workspaceHtml from './screens/workspace/workspace.html?raw';
import dashboardHtml from './screens/dashboard/dashboard.html?raw';
import invoicesHtml from './screens/invoices/invoices.html?raw';
import customersHtml from './screens/customers/customers.html?raw';
import productsHtml from './screens/products/products.html?raw';
import paymentsHtml from './screens/payments/payments.html?raw';
import templatesHtml from './screens/templates/templates.html?raw';
import reportsHtml from './screens/reports/reports.html?raw';
import settingsHtml from './screens/settings/settings.html?raw';
import backupHtml from './screens/backup/backup.html?raw';
import qrHtml from './screens/qr/qr.html?raw';
import helpHtml from './screens/help/help.html?raw';
import editorHtml from './screens/editor/editor.html?raw';
import overlaysHtml from './shared/overlays.html?raw';

import { state } from './core/state.js';
import { Storage, FX } from './core/storage.js';
import { UI } from './core/ui.js';
import { Router } from './core/router.js';
import { initWorkspaceEvents } from './screens/workspace/workspace.js';
import { initDashboardEvents } from './screens/dashboard/dashboard.js';
import { initInvoicesEvents } from './screens/invoices/invoices.js';
import { initEditorEvents } from './screens/editor/editor.js';
import { initCustomersEvents } from './screens/customers/customers.js';
import { initProductsEvents } from './screens/products/products.js';
import { initPaymentsEvents } from './screens/payments/payments.js';
import { initTemplatesEvents } from './screens/templates/templates.js';
import { initReportsEvents } from './screens/reports/reports.js';
import { initSettingsEvents } from './screens/settings/settings.js';
import { LocalBackup, initBackupEvents } from './screens/backup/backup.js';
import { initQrEvents } from './screens/qr/qr.js';
import { Help } from './screens/help/help.js';

function mountScreens(): void {
  const root = document.getElementById('app-root');
  if (!root) return;

  root.innerHTML = [landingHtml, workspaceHtml, editorHtml, overlaysHtml].join('\n');

  const viewsSlot = document.getElementById('workspace-views-slot');
  if (viewsSlot) {
    viewsSlot.outerHTML = [
      dashboardHtml,
      invoicesHtml,
      customersHtml,
      productsHtml,
      paymentsHtml,
      templatesHtml,
      reportsHtml,
      settingsHtml,
      qrHtml,
      helpHtml,
    ].join('\n');
  }

  const dataSlot = document.getElementById('settings-data-slot');
  if (dataSlot) {
    dataSlot.outerHTML = backupHtml;
  }
}

function bootApp(): void {
  mountScreens();
  state.data = Storage.load();

  UI.init();
  initWorkspaceEvents();
  initDashboardEvents();
  initInvoicesEvents();
  initEditorEvents();
  initCustomersEvents();
  initProductsEvents();
  initPaymentsEvents();
  initTemplatesEvents();
  initReportsEvents();
  initSettingsEvents();
  initBackupEvents();
  initQrEvents();
  Help.open();

  LocalBackup.init();
  Router.go('landing');

  if (state.pendingCurrencyNotice > 0) {
    UI.toast(state.pendingCurrencyNotice + ' legacy currency record(s) migrated to INR/USD.');
    state.pendingCurrencyNotice = 0;
  }
  FX.fetchLatest(false);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootApp, { once: true });
} else {
  bootApp();
}
