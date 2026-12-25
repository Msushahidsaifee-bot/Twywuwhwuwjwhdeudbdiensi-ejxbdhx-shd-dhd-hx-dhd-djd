import { normalizeCurrency } from '../../core/constants.js';
import { state } from '../../core/state.js';
import { Utils } from '../../core/utils.js';
import { Storage, blankSettings, migrateDataCurrencies } from '../../core/storage.js';
import { UI } from '../../core/ui.js';
import { Router } from '../../core/router.js';
import { Invoices } from '../invoices/invoices.js';
import { Settings } from '../settings/settings.js';
import { QrStudio } from '../qr/qr.js';

// Screen 12: Backup & Restore (with full + INR/USD currency backups, local InvoiceMafia/ folder sync, daily reminder & atomic rollback)
export function getSavedCustomQr() {
  try {
    const rawQr = localStorage.getItem('mintbill_custom_qr_v1');
    if (rawQr) return JSON.parse(rawQr);
    if (typeof QrStudio !== 'undefined' && QrStudio && QrStudio.cfg) return QrStudio.cfg;
  } catch {}
  return null;
}

export function buildBackupPayload() {
  const customQr = getSavedCustomQr();
  return {
    app: 'InvoiceMafia Studio',
    version: 2,
    scope: 'all',
    exportedAt: new Date().toISOString(),
    data: state.data,
    customQr: customQr && typeof customQr === 'object' ? customQr : undefined,
  };
}

export function buildCurrencyBackupPayload(targetCurrency) {
  const cur = normalizeCurrency(targetCurrency, 'INR');
  const d = state.data || {};
  const s = d.settings || {};
  const defCur = normalizeCurrency(s.currency, 'INR');

  const invoices = (d.invoices || []).filter((inv) => normalizeCurrency(inv.currency, defCur) === cur);
  const invIds = new Set(invoices.map((inv) => inv.id));
  const invCustIds = new Set(invoices.map((inv) => inv.customerId).filter(Boolean));

  const payments = (d.payments || []).filter((p) => {
    if (p.invoiceId && invIds.has(p.invoiceId)) return true;
    return normalizeCurrency(p.currency, defCur) === cur;
  });
  const products = (d.products || []).filter((p) => normalizeCurrency(p.currency, defCur) === cur);
  const customers = (d.customers || []).filter(
    (c) => invCustIds.has(c.id) || normalizeCurrency(c.defaultCurrency, defCur) === cur
  );
  const activity = (d.activity || []).filter((a) => {
    if (a.invoiceId && invIds.has(a.invoiceId)) return true;
    return normalizeCurrency(a.currency, defCur) === cur;
  });

  const filteredSettings = Object.assign({}, s, {
    currency: cur,
    baseCurrency: cur,
  });

  const customQr = getSavedCustomQr();
  const scopedQr = customQr && typeof customQr === 'object' && normalizeCurrency(customQr.currency, cur) === cur
    ? customQr
    : undefined;

  return {
    app: 'InvoiceMafia Studio',
    version: 2,
    scope: cur,
    currency: cur,
    exportedAt: new Date().toISOString(),
    data: {
      settings: filteredSettings,
      customers,
      products,
      invoices,
      payments,
      activity,
    },
    customQr: scopedQr,
  };
}

export function buildAllBackupFiles() {
  return [
    {
      name: 'invoice-mafia-backup.json',
      content: JSON.stringify(buildBackupPayload(), null, 2),
    },
    {
      name: 'invoice-mafia-backup-inr.json',
      content: JSON.stringify(buildCurrencyBackupPayload('INR'), null, 2),
    },
    {
      name: 'invoice-mafia-backup-usd.json',
      content: JSON.stringify(buildCurrencyBackupPayload('USD'), null, 2),
    },
  ];
}

export function validateBackupPayload(parsed) {
  if (!parsed || typeof parsed !== 'object') return { error: 'Backup file must contain a JSON object.' };
  const d = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  if (!d || typeof d !== 'object') return { error: 'Missing backup data object.' };
  if (!Array.isArray(d.invoices)) return { error: 'Missing or invalid "invoices" list.' };
  if (!d.settings || typeof d.settings !== 'object' || Array.isArray(d.settings)) return { error: 'Missing or invalid "settings" object.' };
  const customers = d.customers === undefined ? [] : d.customers;
  const products = d.products === undefined ? [] : d.products;
  const payments = d.payments === undefined ? [] : d.payments;
  const activity = d.activity === undefined ? [] : d.activity;
  if (!Array.isArray(customers) || !Array.isArray(products) || !Array.isArray(payments) || !Array.isArray(activity)) {
    return { error: 'One or more collections (customers, products, payments) are corrupted.' };
  }
  const badInv = d.invoices.find((inv) => !inv || typeof inv !== 'object' || typeof inv.id !== 'string' || !Array.isArray(inv.items));
  if (badInv) return { error: 'One or more invoice records are missing required fields (id or items).' };
  const badCust = customers.find((c) => !c || typeof c !== 'object' || typeof c.name !== 'string');
  if (badCust) return { error: 'One or more customer records are invalid.' };
  const badProd = products.find((p) => !p || typeof p !== 'object' || typeof p.name !== 'string' || !Number.isFinite(Number(p.price)));
  if (badProd) return { error: 'One or more product records are invalid.' };
  const badPay = payments.find((p) => !p || typeof p !== 'object' || typeof p.invoiceId !== 'string' || !Number.isFinite(Number(p.amount)));
  if (badPay) return { error: 'One or more payment records are invalid.' };
  const normalized = {
    settings: Object.assign(blankSettings(), d.settings),
    customers,
    products,
    invoices: d.invoices,
    payments,
    activity,
  };
  const migrated = migrateDataCurrencies(normalized);
  const customQr = parsed.customQr && typeof parsed.customQr === 'object' && !Array.isArray(parsed.customQr)
    ? parsed.customQr
    : null;
  const rawScope = String(parsed.scope || parsed.currency || 'all').toUpperCase();
  const scope = rawScope === 'INR' || rawScope === 'USD' ? rawScope : 'all';
  return {
    version: parsed.version || 1,
    scope,
    exportedAt: parsed.exportedAt || null,
    migratedCurrencies: migrated,
    data: normalized,
    customQr,
  };
}

export function applyRestoredBackup(res) {
  const prev = state.data;
  state.data = res.data;
  if (!Storage.save(res.data)) {
    state.data = prev;
    UI.toast('Restore failed: previous data was preserved.');
    return false;
  }
  if (res.customQr && typeof QrStudio !== 'undefined' && QrStudio) {
    try {
      localStorage.setItem(QrStudio.KEY, JSON.stringify(res.customQr));
      QrStudio.loadCfg();
      if (QrStudio.inited) {
        QrStudio.syncInputs();
        QrStudio.render();
      }
    } catch {}
  }
  state.activeInvoiceId = null;
  state.invSelected = [];
  UI.closeModal();
  Settings.open();
  return true;
}

export function openRestorePreviewModal(res, sourceLabel, confirmLabel) {
  const d = res.data;
  const when = res.exportedAt ? Utils.fmtDate(String(res.exportedAt).slice(0, 10)) : 'Unknown date';
  const scopeLabel = res.scope === 'INR' ? 'INR Only' : (res.scope === 'USD' ? 'USD Only' : 'All Currencies');
  UI.openModal({
    title: 'Preview Backup Restore',
    size: 'sm',
    bodyHtml:
      '<p style="font-size:13px;color:var(--dark-70);line-height:1.5">This ' + Utils.esc(sourceLabel || 'backup') + ' passed validation (<strong>' + Utils.esc(scopeLabel) + '</strong> · format v' + Utils.esc(res.version) + ' · saved ' + Utils.esc(when) + '). Restoring will <strong>replace all current browser data</strong>.</p>' +
      '<div class="backup-preview-grid">' +
        '<div class="backup-stat"><span>Invoices</span><strong class="mono">' + d.invoices.length + '</strong></div>' +
        '<div class="backup-stat"><span>Customers</span><strong class="mono">' + d.customers.length + '</strong></div>' +
        '<div class="backup-stat"><span>Products</span><strong class="mono">' + d.products.length + '</strong></div>' +
        '<div class="backup-stat"><span>Payments</span><strong class="mono">' + d.payments.length + '</strong></div>' +
      '</div>' +
      '<div class="notice-box" style="margin-top:4px"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>Download your current data first if you want a safety copy before replacing it.</span></div>',
    footHtml:
      '<button type="button" class="btn btn-secondary btn-sm" id="br-safety">Backup Current First</button>' +
      '<button type="button" class="btn btn-primary btn-sm" id="br-confirm">' + Utils.esc(confirmLabel || 'Restore Now') + '</button>',
  });
  document.getElementById('br-safety').onclick = () => exportCurrentBackup('all');
  document.getElementById('br-confirm').onclick = () => {
    if (applyRestoredBackup(res)) {
      UI.toast('Backup restored successfully');
    }
  };
}

export function exportCurrentBackup(scope) {
  const mode = scope === 'INR' || scope === 'USD' ? scope : 'all';
  const payload = mode === 'all' ? buildBackupPayload() : buildCurrencyBackupPayload(mode);
  const fileName = mode === 'INR'
    ? 'invoice-mafia-backup-inr.json'
    : (mode === 'USD' ? 'invoice-mafia-backup-usd.json' : 'invoice-mafia-backup.json');
  Utils.downloadText(fileName, JSON.stringify(payload, null, 2), 'application/json');
  if (typeof LocalBackup !== 'undefined' && LocalBackup) {
    LocalBackup.recordBackupSuccess(mode === 'all' ? 'download' : ('download-' + mode.toLowerCase()));
  }
  UI.toast((mode === 'all' ? 'Full' : mode) + ' backup downloaded (' + fileName + ')');
}

export function downloadAllThreeBackups() {
  const files = buildAllBackupFiles();
  files.forEach((file, idx) => {
    setTimeout(() => {
      Utils.downloadText(file.name, file.content, 'application/json');
    }, idx * 180);
  });
  if (typeof LocalBackup !== 'undefined' && LocalBackup) {
    LocalBackup.recordBackupSuccess('download-all');
  }
  UI.toast('Downloaded all 3 backup JSON files (Full, INR, USD)');
}

export const LocalBackup = {
  META_KEY: 'mintbill_local_backup_meta_v1',
  DAY_MS: 24 * 60 * 60 * 1000,
  folderState: {
    supported: typeof window.showDirectoryPicker === 'function',
    linked: false,
    folderLabel: '',
    permission: 'prompt',
    syncing: false,
    lastError: '',
  },
  autoSyncTimer: null,
  attached: false,
  notice: '',
  readMeta() {
    const defaults = {
      dailyReminderEnabled: true,
      desktopNotifyEnabled: false,
      autoSyncEnabled: true,
      lastBackupAt: 0,
      lastLocalEditAt: 0,
      lastReminderDismissedAt: 0,
      lastDesktopNotifyDate: '',
      lastBackupMethod: '',
    };
    try {
      const raw = localStorage.getItem(this.META_KEY);
      if (!raw) return defaults;
      return Object.assign(defaults, JSON.parse(raw) || {});
    } catch {
      return defaults;
    }
  },
  writeMeta(patch) {
    try {
      const next = Object.assign(this.readMeta(), patch || {});
      localStorage.setItem(this.META_KEY, JSON.stringify(next));
    } catch {}
  },
  formatDateTime(ms) {
    if (!ms) return 'Never';
    try {
      const dt = new Date(ms);
      if (isNaN(dt.getTime())) return 'Never';
      return dt.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    } catch {
      return 'Never';
    }
  },
  recordBackupSuccess(method) {
    this.writeMeta({
      lastBackupAt: Date.now(),
      lastBackupMethod: method || 'manual',
    });
    this.notice = '';
    this.render();
  },
  isDailyDue() {
    const m = this.readMeta();
    if (!m.dailyReminderEnabled) return false;
    const now = Date.now();
    if (m.lastReminderDismissedAt && (now - Number(m.lastReminderDismissedAt)) < this.DAY_MS) {
      return false;
    }
    if (!m.lastBackupAt) {
      return true;
    }
    if ((now - Number(m.lastBackupAt)) >= this.DAY_MS) {
      return true;
    }
    if (this.folderState.linked && this.folderState.permission !== 'granted' && Number(m.lastLocalEditAt || 0) > Number(m.lastBackupAt || 0)) {
      return true;
    }
    return false;
  },
  markLocalChange() {
    this.writeMeta({ lastLocalEditAt: Date.now() });
    const m = this.readMeta();
    if (m.autoSyncEnabled && this.folderState.linked && this.folderState.permission === 'granted' && window.__MintLocalBackup) {
      this.scheduleAutoSync();
    } else {
      this.renderStatusPills();
      this.renderReminderBanners();
    }
  },
  scheduleAutoSync() {
    if (this.autoSyncTimer) clearTimeout(this.autoSyncTimer);
    this.autoSyncTimer = setTimeout(() => {
      this.autoSyncTimer = null;
      void this.syncFolder(false, true);
    }, 1400);
  },
  async pickFolder() {
    if (!window.__MintLocalBackup) {
      this.notice = 'Local folder module is still loading. Please try again in a moment.';
      this.render();
      return;
    }
    this.notice = '';
    try {
      const files = buildAllBackupFiles();
      const st = await window.__MintLocalBackup.pickFolder(files);
      this.folderState = st;
      this.recordBackupSuccess('folder');
      UI.toast('Linked ' + (st.folderLabel || 'InvoiceMafia/') + ' and saved all 3 backup files');
    } catch (err) {
      const msg = (err && err.message) || 'Could not link backup folder.';
      if (!/cancelled/i.test(msg)) {
        this.notice = msg;
      }
      this.render();
    }
  },
  async syncFolder(requestPerm, silent) {
    if (!window.__MintLocalBackup || !this.folderState.linked) return false;
    this.notice = '';
    try {
      const files = buildAllBackupFiles();
      const res = await window.__MintLocalBackup.syncFolder(files, { requestPermission: Boolean(requestPerm) });
      this.folderState = window.__MintLocalBackup.getState();
      if (res.synced) {
        this.recordBackupSuccess('folder');
        if (!silent) {
          UI.toast('Overwrote all 3 JSON backups in ' + (this.folderState.folderLabel || 'InvoiceMafia/'));
        }
        return true;
      }
      this.render();
      return false;
    } catch (err) {
      this.notice = (err && err.message) || 'Could not write to InvoiceMafia folder.';
      this.render();
      return false;
    }
  },
  async unlinkFolder() {
    if (!window.__MintLocalBackup) return;
    if (this.autoSyncTimer) {
      clearTimeout(this.autoSyncTimer);
      this.autoSyncTimer = null;
    }
    this.folderState = await window.__MintLocalBackup.unlinkFolder();
    this.notice = '';
    this.render();
    UI.toast('Backup folder unlinked');
  },
  async handleReminderPrimaryAction() {
    if (this.folderState.linked) {
      const ok = await this.syncFolder(true, false);
      if (!ok) {
        downloadAllThreeBackups();
      }
      return;
    }
    if (this.folderState.supported) {
      await this.pickFolder();
    } else {
      downloadAllThreeBackups();
    }
  },
  dismissToday() {
    this.writeMeta({ lastReminderDismissedAt: Date.now() });
    this.render();
    UI.toast('Backup reminder snoozed for 24 hours');
  },
  async toggleDesktopNotify(wantEnable) {
    const toggleEl = document.getElementById('lb-desktop-toggle');
    if (!wantEnable) {
      this.writeMeta({ desktopNotifyEnabled: false });
      this.render();
      UI.toast('Desktop backup notifications turned off');
      return;
    }
    if (!window.__MintLocalBackup) {
      if (toggleEl) toggleEl.checked = false;
      return;
    }
    const perm = await window.__MintLocalBackup.requestNotificationPermission();
    if (perm !== 'granted') {
      if (toggleEl) toggleEl.checked = false;
      this.writeMeta({ desktopNotifyEnabled: false });
      this.notice = perm === 'unsupported'
        ? 'Desktop notifications are not supported in this browser. The in-app daily reminder banner will still work.'
        : 'Desktop notification permission was blocked. Allow notifications in your browser site settings if you want OS alerts.';
      this.render();
      return;
    }
    this.writeMeta({ desktopNotifyEnabled: true });
    this.notice = '';
    this.render();
    UI.toast('Desktop daily backup alert enabled');
  },
  sendTestDesktopAlert() {
    if (!window.__MintLocalBackup) return;
    const sent = window.__MintLocalBackup.sendNotification(
      'InvoiceMafia Daily Backup Reminder',
      'Back up your INR, USD & full workspace data to InvoiceMafia/ so you never lose records.',
      () => {
        state.settingsTab = 'data';
        Router.go('settings');
        Settings.selectTab('data');
      }
    );
    if (sent) {
      UI.toast('Test desktop alert sent');
    } else {
      UI.toast('Enable desktop notification permission first');
    }
  },
  maybeFireDailyDesktopAlert() {
    const m = this.readMeta();
    if (!m.dailyReminderEnabled || !m.desktopNotifyEnabled) return;
    if (!this.isDailyDue()) return;
    const today = Utils.today();
    if (m.lastDesktopNotifyDate === today) return;
    if (!window.__MintLocalBackup) return;
    const sent = window.__MintLocalBackup.sendNotification(
      'InvoiceMafia Daily Backup Reminder',
      'Export or sync your InvoiceMafia/ folder today so your invoices and payments are protected.',
      () => {
        state.settingsTab = 'data';
        Router.go('settings');
        Settings.selectTab('data');
      }
    );
    if (sent) {
      this.writeMeta({ lastDesktopNotifyDate: today });
    }
  },
  attachModule() {
    if (this.attached || !window.__MintLocalBackup) return;
    this.attached = true;
    void window.__MintLocalBackup.init((st) => {
      this.folderState = st;
      this.render();
    }).then((st) => {
      this.folderState = st;
      this.render();
      this.maybeFireDailyDesktopAlert();
    });
  },
  init() {
    this.attachModule();
    window.addEventListener('mint:local-backup-ready', () => this.attachModule());

    const sideBtn = document.getElementById('side-backup-btn');
    if (sideBtn) {
      sideBtn.addEventListener('click', () => {
        state.settingsTab = 'data';
        Router.go('settings');
        Settings.selectTab('data');
      });
    }

    const pickBtn = document.getElementById('btn-lb-pick-folder');
    if (pickBtn) pickBtn.addEventListener('click', () => this.pickFolder());
    const syncBtn = document.getElementById('btn-lb-sync-now');
    if (syncBtn) syncBtn.addEventListener('click', () => this.syncFolder(true, false));
    const dlAllBtn = document.getElementById('btn-lb-download-all');
    if (dlAllBtn) dlAllBtn.addEventListener('click', () => downloadAllThreeBackups());
    const unlinkBtn = document.getElementById('btn-lb-unlink');
    if (unlinkBtn) unlinkBtn.addEventListener('click', () => this.unlinkFolder());

    const autoToggle = document.getElementById('lb-autosync-toggle');
    if (autoToggle) {
      autoToggle.addEventListener('change', (e) => {
        this.writeMeta({ autoSyncEnabled: Boolean(e.target.checked) });
        this.render();
        UI.toast(e.target.checked ? 'Auto-overwrite enabled for InvoiceMafia/' : 'Auto-overwrite paused');
      });
    }
    const dailyToggle = document.getElementById('lb-daily-toggle');
    if (dailyToggle) {
      dailyToggle.addEventListener('change', (e) => {
        this.writeMeta({ dailyReminderEnabled: Boolean(e.target.checked) });
        this.render();
        UI.toast(e.target.checked ? 'Daily backup reminder enabled' : 'Daily backup reminder turned off');
      });
    }
    const desktopToggle = document.getElementById('lb-desktop-toggle');
    if (desktopToggle) {
      desktopToggle.addEventListener('change', (e) => {
        void this.toggleDesktopNotify(Boolean(e.target.checked));
      });
    }
    const testBtn = document.getElementById('btn-lb-test-notify');
    if (testBtn) testBtn.addEventListener('click', () => this.sendTestDesktopAlert());

    const bannerSync = document.getElementById('btn-daily-banner-sync');
    if (bannerSync) bannerSync.addEventListener('click', () => this.handleReminderPrimaryAction());
    const bannerSettings = document.getElementById('btn-daily-banner-settings');
    if (bannerSettings) {
      bannerSettings.addEventListener('click', () => {
        state.settingsTab = 'data';
        Router.go('settings');
        Settings.selectTab('data');
      });
    }
    const bannerDismiss = document.getElementById('btn-daily-banner-dismiss');
    if (bannerDismiss) bannerDismiss.addEventListener('click', () => this.dismissToday());

    const landSync = document.getElementById('btn-landing-backup-now');
    if (landSync) landSync.addEventListener('click', () => this.handleReminderPrimaryAction());
    const landSettings = document.getElementById('btn-landing-backup-settings');
    if (landSettings) {
      landSettings.addEventListener('click', () => {
        state.settingsTab = 'data';
        Router.go('settings');
        Settings.selectTab('data');
      });
    }
    const landDismiss = document.getElementById('btn-landing-backup-dismiss');
    if (landDismiss) landDismiss.addEventListener('click', () => this.dismissToday());

    setInterval(() => {
      this.renderReminderBanners();
      this.maybeFireDailyDesktopAlert();
    }, 60 * 60 * 1000);

    this.render();
    this.maybeFireDailyDesktopAlert();
  },
  renderStatusPills() {
    const m = this.readMeta();
    const due = this.isDailyDue();
    const sideStatus = document.getElementById('side-backup-status');
    if (sideStatus) {
      sideStatus.classList.remove('is-ok', 'is-due');
      if (this.folderState.syncing) {
        sideStatus.textContent = 'Syncing';
        sideStatus.classList.add('is-ok');
      } else if (this.folderState.linked && this.folderState.permission === 'granted' && m.autoSyncEnabled) {
        sideStatus.textContent = 'Auto';
        sideStatus.classList.add('is-ok');
      } else if (due) {
        sideStatus.textContent = 'Due';
        sideStatus.classList.add('is-due');
      } else if (m.lastBackupAt) {
        sideStatus.textContent = 'Synced';
        sideStatus.classList.add('is-ok');
      } else {
        sideStatus.textContent = 'Off';
      }
    }
  },
  renderReminderBanners() {
    const m = this.readMeta();
    const due = this.isDailyDue();
    const needsRegrant = this.folderState.linked && this.folderState.permission !== 'granted';
    const lastLabel = m.lastBackupAt ? ('Last backup: ' + this.formatDateTime(m.lastBackupAt) + '.') : 'No backup saved yet.';
    const primaryText = this.folderState.linked
      ? (needsRegrant ? 'Re-authorize & Sync Folder' : 'Sync InvoiceMafia/ Now')
      : (this.folderState.supported ? 'Link & Export to Folder' : 'Download All 3 JSONs');

    let descText = '';
    if (needsRegrant) {
      descText = 'Click once to re-grant write access so ' + (this.folderState.folderLabel || 'InvoiceMafia/') + ' overwrites your 3 backup files. ' + lastLabel;
    } else {
      descText = 'Export your data daily to InvoiceMafia/ so invoices and payments are never lost if your browser crashes or clears storage. ' + lastLabel;
    }

    const wsBanner = document.getElementById('daily-backup-banner');
    if (wsBanner) {
      wsBanner.hidden = !due;
      const t = document.getElementById('daily-banner-title');
      const d = document.getElementById('daily-banner-desc');
      const b = document.getElementById('btn-daily-banner-sync');
      if (t) t.textContent = needsRegrant ? 'Daily Backup · Re-authorize InvoiceMafia/ Folder' : 'Daily Backup Reminder';
      if (d) d.textContent = descText;
      if (b) b.textContent = primaryText;
    }

    const landBanner = document.getElementById('landing-backup-reminder');
    if (landBanner) {
      landBanner.hidden = !due;
      const lt = document.getElementById('landing-backup-title');
      const ld = document.getElementById('landing-backup-desc');
      const lb = document.getElementById('btn-landing-backup-now');
      if (lt) lt.textContent = needsRegrant ? 'Daily Backup · Re-authorize InvoiceMafia/ Folder' : 'Daily Backup Reminder';
      if (ld) ld.textContent = descText;
      if (lb) lb.textContent = primaryText;
    }
  },
  render() {
    const m = this.readMeta();
    const fs = this.folderState;

    // Update live item counts in Data Management
    const allData = state.data || {};
    const inrPayload = buildCurrencyBackupPayload('INR');
    const usdPayload = buildCurrencyBackupPayload('USD');
    const cAll = document.getElementById('lb-count-all');
    const cInr = document.getElementById('lb-count-inr');
    const cUsd = document.getElementById('lb-count-usd');
    if (cAll) cAll.textContent = (allData.invoices || []).length + ' invoices · ' + (allData.payments || []).length + ' payments (All)';
    if (cInr) cInr.textContent = inrPayload.data.invoices.length + ' invoices · ' + inrPayload.data.payments.length + ' payments (INR)';
    if (cUsd) cUsd.textContent = usdPayload.data.invoices.length + ' invoices · ' + usdPayload.data.payments.length + ' payments (USD)';

    const badge = document.getElementById('lb-folder-badge');
    const badgeText = document.getElementById('lb-folder-badge-text');
    if (badge && badgeText) {
      badge.classList.remove('is-ok', 'is-warn');
      if (!fs.supported) {
        badgeText.textContent = 'Download Mode';
      } else if (fs.syncing) {
        badge.classList.add('is-ok');
        badgeText.textContent = 'Syncing...';
      } else if (fs.linked && fs.permission === 'granted') {
        badge.classList.add('is-ok');
        badgeText.textContent = 'Linked: ' + (fs.folderLabel || 'InvoiceMafia/');
      } else if (fs.linked) {
        badge.classList.add('is-warn');
        badgeText.textContent = 'Permission Needed';
      } else {
        badgeText.textContent = 'Not linked';
      }
    }

    const noticeBox = document.getElementById('lb-notice');
    const errText = this.notice || fs.lastError || '';
    if (noticeBox) {
      noticeBox.hidden = !errText;
      noticeBox.textContent = errText;
    }

    const pickBtn = document.getElementById('btn-lb-pick-folder');
    const syncBtn = document.getElementById('btn-lb-sync-now');
    const unlinkBtn = document.getElementById('btn-lb-unlink');
    if (pickBtn) {
      pickBtn.disabled = fs.syncing;
      pickBtn.hidden = !fs.supported;
      pickBtn.textContent = fs.linked ? 'Change Backup Folder' : 'Choose Backup Folder';
    }
    if (syncBtn) {
      syncBtn.hidden = !fs.linked;
      syncBtn.disabled = fs.syncing;
      syncBtn.textContent = fs.permission === 'granted' ? 'Sync Folder Now' : 'Re-authorize & Sync Folder';
    }
    if (unlinkBtn) {
      unlinkBtn.hidden = !fs.linked;
      unlinkBtn.disabled = fs.syncing;
    }

    const folderDesc = document.getElementById('lb-folder-desc');
    if (folderDesc && !fs.supported) {
      folderDesc.textContent = 'Your current browser does not support direct folder writing. Use "Download All 3 JSONs" below (or open in Chrome/Edge) to back up your full, INR, and USD files.';
    }

    const autoToggle = document.getElementById('lb-autosync-toggle');
    if (autoToggle) {
      autoToggle.checked = Boolean(m.autoSyncEnabled);
      autoToggle.disabled = !fs.supported;
    }

    const lastPill = document.getElementById('lb-last-sync-pill');
    if (lastPill) {
      lastPill.classList.toggle('is-ok', Boolean(m.lastBackupAt));
      lastPill.textContent = m.lastBackupAt ? ('Last backup: ' + this.formatDateTime(m.lastBackupAt)) : 'Never backed up';
    }

    const remBadge = document.getElementById('lb-reminder-badge');
    const remBadgeText = document.getElementById('lb-reminder-badge-text');
    if (remBadge && remBadgeText) {
      remBadge.classList.toggle('is-ok', Boolean(m.dailyReminderEnabled));
      remBadgeText.textContent = m.dailyReminderEnabled ? 'Daily On' : 'Paused';
    }

    const dailyToggle = document.getElementById('lb-daily-toggle');
    if (dailyToggle) dailyToggle.checked = Boolean(m.dailyReminderEnabled);

    const desktopToggle = document.getElementById('lb-desktop-toggle');
    const desktopStatus = document.getElementById('lb-desktop-status');
    const testBtn = document.getElementById('btn-lb-test-notify');
    const notifPerm = window.__MintLocalBackup ? window.__MintLocalBackup.getNotificationPermission() : 'unsupported';
    if (desktopToggle) {
      desktopToggle.checked = Boolean(m.desktopNotifyEnabled && notifPerm === 'granted');
      desktopToggle.disabled = notifPerm === 'unsupported';
    }
    if (desktopStatus) {
      if (notifPerm === 'unsupported') {
        desktopStatus.textContent = 'Desktop notifications are unavailable in this browser; the in-app daily banner remains active.';
      } else if (notifPerm === 'denied') {
        desktopStatus.textContent = 'Desktop alerts are blocked by browser settings. Re-enable notifications in site settings to use OS alerts.';
      } else if (m.desktopNotifyEnabled && notifPerm === 'granted') {
        desktopStatus.textContent = 'Desktop alert permission granted. You will receive at most one reminder per day when a backup is due.';
      } else {
        desktopStatus.textContent = 'Enable to receive a browser desktop alert once a day when a backup is due.';
      }
    }
    if (testBtn) {
      testBtn.hidden = !(m.desktopNotifyEnabled && notifPerm === 'granted');
    }

    const summary = document.getElementById('lb-last-summary');
    if (summary) {
      const lastB = m.lastBackupAt ? this.formatDateTime(m.lastBackupAt) : 'Never';
      const lastE = m.lastLocalEditAt ? this.formatDateTime(m.lastLocalEditAt) : 'No edits recorded yet';
      summary.textContent = 'Last backup: ' + lastB + ' · Last edit: ' + lastE + '.';
    }

    this.renderStatusPills();
    this.renderReminderBanners();
  },
};

export function initBackupEvents() {
  document.getElementById('btn-backup-export').addEventListener('click', () => exportCurrentBackup('all'));
  document.getElementById('btn-backup-export-inr').addEventListener('click', () => exportCurrentBackup('INR'));
  document.getElementById('btn-backup-export-usd').addEventListener('click', () => exportCurrentBackup('USD'));
  document.getElementById('btn-backup-import').addEventListener('click', () => document.getElementById('backup-import-file').click());
  document.getElementById('backup-import-file').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const res = validateBackupPayload(parsed);
        if (res.error) {
          UI.toast('Restore blocked: ' + res.error);
          return;
        }
        openRestorePreviewModal(res, 'backup file', 'Restore Now');
      } catch {
        UI.toast('Could not parse JSON backup file.');
      }
    };
    reader.readAsText(f);
  });
  document.getElementById('btn-backup-csv').addEventListener('click', () => Invoices.exportCsv());
  document.getElementById('btn-clear-all-data').addEventListener('click', () => {
    UI.confirmType(
      'Clear All Local Data',
      'This will permanently delete all invoices, customers, products, payments, and business settings stored in this browser. Download a JSON backup first if you need these records.',
      'CLEAR',
      'Delete Everything',
      () => {
        Storage.clearAll();
        state.activeInvoiceId = null;
        state.invSelected = [];
        Settings.open();
        UI.toast('All local data cleared');
      }
    );
  });
}
