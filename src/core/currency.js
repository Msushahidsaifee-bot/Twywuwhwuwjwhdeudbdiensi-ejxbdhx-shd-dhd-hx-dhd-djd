import { normalizeCurrency, getSheetDims, syncPrintPageSize, TEMPLATE_CATEGORIES, getTemplateMeta } from './constants.js';
import { state } from './state.js';
import { Utils } from './utils.js';
import { FX, Storage } from './storage.js';
import { UI } from './ui.js';
import { applyInvoiceCurrencyMode, Editor } from '../screens/editor/editor.js';
import { buildBackupPayload, LocalBackup } from '../screens/backup/backup.js';
import { Landing } from '../screens/landing/landing.js';
import { Dashboard } from '../screens/dashboard/dashboard.js';
import { Invoices } from '../screens/invoices/invoices.js';
import { Customers } from '../screens/customers/customers.js';
import { Products } from '../screens/products/products.js';
import { Payments } from '../screens/payments/payments.js';
import { Templates } from '../screens/templates/templates.js';
import { Reports } from '../screens/reports/reports.js';
import { Settings } from '../screens/settings/settings.js';
import { QrStudio } from '../screens/qr/qr.js';

export function getWorkspaceCurrency() {
  return normalizeCurrency(state && state.data && state.data.settings && state.data.settings.currency, 'INR');
}
export function isUsdWorkspace() {
  return getWorkspaceCurrency() === 'USD';
}
export function exportWorkspaceBackup() {
  const payload = typeof buildBackupPayload === 'function'
    ? buildBackupPayload()
    : { version: 2, exportedAt: new Date().toISOString(), app: 'InvoiceMafia Studio', data: state.data };
  Utils.downloadText('invoice-mafia-backup.json', JSON.stringify(payload, null, 2), 'application/json');
  if (typeof LocalBackup !== 'undefined' && LocalBackup && typeof LocalBackup.recordBackupSuccess === 'function') {
    LocalBackup.recordBackupSuccess('download');
  }
}
export function requestWorkspaceCurrencySwitch(nextCur) {
  const cur = normalizeCurrency(nextCur, 'INR');
  const prevCur = getWorkspaceCurrency();
  if (cur === prevCur) return;
  const invCount = (state.data && state.data.invoices ? state.data.invoices.length : 0);
  const prodCount = (state.data && state.data.products ? state.data.products.length : 0);
  const targetName = cur === 'USD' ? 'United States ($ USD · US Letter)' : 'India (₹ INR · A4)';
  if (invCount === 0 && prodCount === 0) {
    setWorkspaceCurrency(cur);
    return;
  }
  const rate = FX.rate().toFixed(2);
  UI.openModal({
    title: 'Switch Workspace Region?',
    size: 'sm',
    bodyHtml:
      '<p style="font-size:13.5px;color:var(--dark-70);line-height:1.55">' +
      'Switching to <strong>' + Utils.esc(targetName) + '</strong> will convert monetary figures across ' +
      '<strong>' + invCount + '</strong> invoice(s) and <strong>' + prodCount + '</strong> product(s) using ' +
      '<span class="mono">1 USD = ₹' + Utils.esc(rate) + '</span>, and update tax rules, bank fields, and paper size.' +
      '</p>' +
      '<p style="font-size:12px;color:var(--dark-50);margin-top:8px">Tip: Download a local JSON backup first if you want a snapshot in ' + Utils.esc(prevCur) + '.</p>',
    footHtml:
      '<button type="button" class="btn btn-secondary btn-sm" id="cw-cancel">Cancel</button>' +
      '<button type="button" class="btn btn-secondary btn-sm" id="cw-backup">Backup JSON &amp; Switch</button>' +
      '<button type="button" class="btn btn-primary btn-sm" id="cw-switch">Switch Now</button>',
  });
  document.getElementById('cw-cancel').onclick = () => UI.closeModal();
  document.getElementById('cw-backup').onclick = () => {
    exportWorkspaceBackup();
    UI.closeModal();
    setWorkspaceCurrency(cur);
  };
  document.getElementById('cw-switch').onclick = () => {
    UI.closeModal();
    setWorkspaceCurrency(cur);
  };
}
export function setWorkspaceCurrency(nextCur) {
  const cur = normalizeCurrency(nextCur, 'INR');
  const prevCur = getWorkspaceCurrency();
  const s = state.data.settings;
  const snapRate = FX.rate();

  if (state.route === 'settings' && state.settingsDraft) {
    const emailInp = document.getElementById('s-email');
    const phoneInp = document.getElementById('s-phone');
    const addrInp = document.getElementById('s-address');
    const fxRateInp = document.getElementById('s-fx-rate');
    if (fxRateInp) {
      const fxVal = Number(fxRateInp.value);
      if (Number.isFinite(fxVal) && fxVal > 0) {
        s.fxRate = Math.round(fxVal * 100) / 100;
        state.settingsDraft.fxRate = s.fxRate;
      }
    }
    if (prevCur === 'USD') {
      if (emailInp) { s.usEmail = emailInp.value.trim(); state.settingsDraft.usEmail = s.usEmail; }
      if (phoneInp) { s.usPhone = phoneInp.value.trim(); state.settingsDraft.usPhone = s.usPhone; }
      if (addrInp) { s.usAddress = addrInp.value.trim(); state.settingsDraft.usAddress = s.usAddress; }
    } else {
      if (emailInp) { s.email = emailInp.value.trim(); state.settingsDraft.email = s.email; }
      if (phoneInp) { s.phone = phoneInp.value.trim(); state.settingsDraft.phone = s.phone; }
      if (addrInp) { s.address = addrInp.value.trim(); state.settingsDraft.address = s.address; }
    }
  }

  s.currency = cur;
  s.baseCurrency = cur;
  if (cur === 'USD') {
    if (!s.dateFormat || s.dateFormat === 'DD MMM YYYY' || s.dateFormat === 'DD/MM/YYYY') s.dateFormat = 'MM/DD/YYYY';
    if (s.taxMode !== 'none') {
      s.taxMode = 'sales_tax';
      if (!Number.isFinite(Number(s.taxRate)) || Number(s.taxRate) === 18 || Number(s.taxRate) === 0) s.taxRate = 8.25;
    }
  } else {
    if (!s.dateFormat || s.dateFormat === 'MM/DD/YYYY') s.dateFormat = 'DD MMM YYYY';
    if (s.taxMode !== 'none') {
      s.taxMode = 'cgst_sgst';
      if (!Number.isFinite(Number(s.taxRate)) || Number(s.taxRate) === 8.25 || Number(s.taxRate) === 0) s.taxRate = 18;
    }
  }

  let convertedRecords = 0;
  const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  const invCurrencyBefore = new Map();
  (state.data.invoices || []).forEach((inv) => {
    const fromCur = normalizeCurrency(inv.currency, prevCur);
    invCurrencyBefore.set(inv.id, fromCur);
    if (fromCur !== cur) {
      const useRate = (Number.isFinite(Number(inv.fxRate)) && Number(inv.fxRate) > 0) ? Number(inv.fxRate) : snapRate;
      (inv.items || []).forEach((it) => {
        it.rate = round2(FX.convert(Number(it.rate) || 0, fromCur, cur, useRate));
        if (it.taxRate !== '' && it.taxRate != null && Number.isFinite(Number(it.taxRate))) {
          if (cur === 'INR' && Number(it.taxRate) === 8.25) it.taxRate = 18;
          else if (cur === 'USD' && Number(it.taxRate) === 18) it.taxRate = 8.25;
        }
      });
      if (inv.discountMode === 'amount' && Number(inv.discountValue) > 0) {
        inv.discountValue = round2(FX.convert(Number(inv.discountValue), fromCur, cur, useRate));
      }
      if (Number(inv.shippingCharge) > 0) {
        inv.shippingCharge = round2(FX.convert(Number(inv.shippingCharge), fromCur, cur, useRate));
      }
      applyInvoiceCurrencyMode(inv, cur);
      inv.updatedAt = new Date().toISOString();
      convertedRecords++;
    }
  });

  (state.data.payments || []).forEach((p) => {
    const origInvCur = invCurrencyBefore.get(p.invoiceId);
    const fromCur = normalizeCurrency(p.currency || origInvCur || prevCur, prevCur);
    if (fromCur !== cur) {
      const inv = (state.data.invoices || []).find((x) => x.id === p.invoiceId);
      const useRate = (inv && Number.isFinite(Number(inv.fxRate)) && Number(inv.fxRate) > 0) ? Number(inv.fxRate) : snapRate;
      p.amount = round2(FX.convert(Number(p.amount) || 0, fromCur, cur, useRate));
      if (cur === 'INR' && (p.method === 'ACH Transfer' || p.method === 'Wire Transfer' || p.method === 'Zelle' || p.method === 'Check')) {
        p.method = 'Bank Transfer';
      } else if (cur === 'USD' && p.method === 'UPI') {
        p.method = 'ACH Transfer';
      } else if (cur === 'USD' && p.method === 'Bank Transfer') {
        p.method = 'Wire Transfer';
      }
      convertedRecords++;
    }
    p.currency = cur;
  });

  (state.data.products || []).forEach((p) => {
    const pCur = normalizeCurrency(p.currency || prevCur, prevCur);
    if (pCur !== cur) {
      p.price = round2(FX.convert(Number(p.price) || 0, pCur, cur, snapRate));
      if (cur === 'INR' && Number(p.gstRate) === 8.25) p.gstRate = 18;
      else if (cur === 'USD' && Number(p.gstRate) === 18) p.gstRate = 8.25;
      convertedRecords++;
    }
    p.currency = cur;
  });

  (state.data.customers || []).forEach((c) => {
    const cCur = normalizeCurrency(c.defaultCurrency || prevCur, prevCur);
    if (cCur !== cur || c.countryCode !== (cur === 'USD' ? '+1' : '+91')) {
      c.defaultCurrency = cur;
      c.countryCode = cur === 'USD' ? '+1' : '+91';
      convertedRecords++;
    }
  });

  (state.data.activity || []).forEach((a) => {
    const aCur = normalizeCurrency(a.currency || prevCur, prevCur);
    if (aCur !== cur) {
      if (Number(a.amount) > 0) {
        a.amount = round2(FX.convert(Number(a.amount), aCur, cur, snapRate));
      }
    }
    a.currency = cur;
  });

  if (prevCur === cur && convertedRecords === 0) {
    applyCurrencyModeUi();
    return;
  }

  Storage.save();
  applyCurrencyModeUi();
  syncBaseCurrencyToggles();
  if (state.route === 'qr') {
    if (typeof QrStudio !== 'undefined' && QrStudio && typeof QrStudio.syncWorkspaceCurrency === 'function') {
      QrStudio.syncWorkspaceCurrency(cur);
    }
  } else if (state.route === 'landing') {
    Landing.render();
  } else if (state.route === 'dashboard') {
    Dashboard.render();
  } else if (state.route === 'invoices') {
    Invoices.render();
  } else if (state.route === 'customers') {
    Customers.render();
  } else if (state.route === 'products') {
    Products.render();
  } else if (state.route === 'payments') {
    Payments.render();
  } else if (state.route === 'templates') {
    Templates.render();
  } else if (state.route === 'reports') {
    Reports.render();
  } else if (state.route === 'editor') {
    Editor.open();
  } else if (state.route === 'settings') {
    if (state.settingsDraft) {
      const d = state.settingsDraft;
      d.currency = s.currency;
      d.baseCurrency = s.baseCurrency;
      d.dateFormat = s.dateFormat;
      d.taxMode = s.taxMode;
      d.taxRate = s.taxRate;
      const isUsd = cur === 'USD';
      const dfSel = document.getElementById('s-date-format');
      const emailEl = document.getElementById('s-email');
      const phoneEl = document.getElementById('s-phone');
      const addrEl = document.getElementById('s-address');
      if (dfSel) dfSel.value = d.dateFormat;
      if (emailEl) emailEl.value = isUsd ? (d.usEmail || '') : (d.email || '');
      if (phoneEl) phoneEl.value = isUsd ? (d.usPhone || '') : (d.phone || '');
      if (addrEl) addrEl.value = isUsd ? (d.usAddress || '') : (d.address || '');
      Settings.renderCurrencyMode(cur);
      const modeSel = document.getElementById('s-tax-mode');
      const rateInp = document.getElementById('s-tax-rate');
      if (modeSel) modeSel.value = d.taxMode;
      if (rateInp) rateInp.value = d.taxRate;
      Settings._draftProfileCur = cur;
    } else {
      Settings.open();
    }
  }
  const modeLabel = cur === 'USD' ? 'United States ($ USD · US Letter)' : 'India (₹ INR · A4)';
  UI.toast(convertedRecords > 0
    ? 'Switched to ' + modeLabel + ' · ' + convertedRecords + ' record(s) auto-converted'
    : 'Switched workspace to ' + modeLabel);
}
export function applyCurrencyModeUi() {
  const cur = getWorkspaceCurrency();
  const usd = cur === 'USD';
  const dims = getSheetDims({ currency: cur });
  syncPrintPageSize(usd);
  const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
  const setHidden = (id, hide) => { const el = document.getElementById(id); if (el) el.hidden = Boolean(hide); };

  document.querySelectorAll('#settings-currency-switcher [data-settings-cur]').forEach((b) => {
    b.classList.toggle('is-active', b.getAttribute('data-settings-cur') === cur);
  });
  setText('s-mode-summary', usd ? '$ USD · United States · US Letter (8.5×11 in)' : '₹ INR · India · A4 (210×297 mm)');
  setText('ed-currency-badge', usd ? 'USD ($) · US Letter' : 'INR (₹) · A4');
  setText('tpl-page-subtitle', 'Choose a professional ' + dims.shortLabel + ' layout and default display preferences while keeping your five-color palette.');

  setHidden('landing-qr-nav', false);
  setHidden('side-qr-btn', false);
  setHidden('qr-floating-toggle', state.route !== 'qr');
  setHidden('btn-report-gstr1', usd);
  setHidden('btn-report-usd-csv', !usd);
  setHidden('rep-hsn-card', usd);
  setHidden('help-faq-gst', usd);
  setHidden('help-faq-qr', false);

  setHidden('pay-flt-upi', usd);
  setHidden('pay-flt-bank', usd);
  setHidden('pay-flt-ach', !usd);
  setHidden('pay-flt-wire', !usd);
  setHidden('pay-flt-zelle', !usd);
  setHidden('pay-flt-check', !usd);
  if (typeof state !== 'undefined' && state.payFilter) {
    const invalidUsd = usd && (state.payFilter.method === 'UPI' || state.payFilter.method === 'Bank Transfer');
    const invalidInr = !usd && (state.payFilter.method === 'ACH Transfer' || state.payFilter.method === 'Wire Transfer' || state.payFilter.method === 'Zelle' || state.payFilter.method === 'Check');
    if (invalidUsd || invalidInr) {
      state.payFilter.method = 'all';
      document.querySelectorAll('#pay-method-filter .seg-btn').forEach((b) => {
        b.classList.toggle('is-active', b.getAttribute('data-method') === 'all');
      });
    }
  }

  ['s-tpl-biz-group', 'ed-tpl-biz-group'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.label = usd ? 'Business & Corporate' : 'Business & GST';
  });
  setText('s-tpl-compact-opt', usd ? 'Compact Business Invoice' : 'Compact GST Invoice');
  setText('ed-tpl-compact-opt', usd ? 'Compact Business Invoice' : 'Compact GST Invoice');
  const edShareBtn = document.getElementById('ed-share-btn');
  if (edShareBtn) edShareBtn.title = usd ? 'Share via Email or PDF' : 'Share via WhatsApp, Email, or PDF';

  setText('inv-doc-invoice-opt', usd ? 'Invoices' : 'Tax Invoices');
  setText('inv-cat-business-opt', usd ? 'Business & Corporate' : 'Business & GST');
  setText('ed-cat-business-opt', usd ? 'Business & Corporate' : 'Business & GST');
  setText('ed-doc-invoice-opt', usd ? 'Invoice' : 'Tax Invoice');
  setText('prod-subtitle', usd
    ? 'Reusable catalog items with unit pricing and US Sales Tax rates for rapid invoicing.'
    : 'Reusable catalog items with unit pricing and GST rates for rapid invoicing.');
  setText('prod-th-sku', usd ? 'SKU' : 'SKU / HSN');
  setText('prod-th-tax', usd ? 'Sales Tax' : 'GST');
  setText('pay-notice-text', usd
    ? 'Record received ACH, Wire, Zelle, Card, or Check payments manually below after confirming settlement in your US bank account.'
    : 'Generating a dynamic UPI QR code does not automatically verify or confirm a bank transaction. Please record received payments manually below after confirming settlement in your bank or UPI app.');
  setText('help-step-1', usd
    ? 'Configure your US business profile, EIN / Federal Tax ID, and US bank (ACH / SWIFT / Zelle) details under Brand Settings.'
    : 'Configure your business profile, GSTIN, and UPI ID under Brand Settings.');
  setText('help-step-2', usd
    ? 'Add or CSV-import customers and products, then create a US Letter invoice with Sales Tax, Shipping, or Tax Exemption.'
    : 'Add or CSV-import customers and products, pick a GST template, and generate the dynamic UPI QR code.');
  setText('help-step-3', usd
    ? 'Export a clean US Letter PDF directly or share payment instructions with your US clients via Email or Share PDF.'
    : 'Export a clean A4 PDF directly or record payments once received.');
  setText('help-faq-verify-sum', usd ? 'Does InvoiceMafia automatically detect ACH or Wire transfers?' : 'Does InvoiceMafia automatically detect UPI payments?');
  setText('help-faq-verify-desc', usd
    ? 'No. InvoiceMafia runs 100% client-side with no login, no server database, and no bank API connections. Once funds clear in your bank, record the payment manually under Payment Records.'
    : 'No. Generating a UPI QR code does not connect to your bank — InvoiceMafia runs 100% locally with no login or database. Once money arrives, log it under Payment Records.');
  setText('s-csv-hint', usd
    ? 'Spreadsheet-ready export of invoice numbers, PO numbers, dates, customers, US Sales Tax, shipping, and balances.'
    : 'Spreadsheet-ready export of invoice numbers, PO numbers, dates, customers, GST amounts, totals, and balances.');
}

export function getCategoryLabel(catId) {
  if (catId === 'business') return isUsdWorkspace() ? 'Business & Corporate' : 'Business & GST';
  const c = TEMPLATE_CATEGORIES.find((x) => x.id === catId);
  return c ? c.label : (isUsdWorkspace() ? 'Business & Corporate' : 'Business & GST');
}
export function getInvoiceCategory(inv) {
  if (inv && inv.category && TEMPLATE_CATEGORIES.some((c) => c.id === inv.category && c.id !== 'all')) {
    return inv.category;
  }
  return getTemplateMeta(inv && inv.template).category || 'business';
}

export function getBaseCurrency() {
  return getWorkspaceCurrency();
}

export function syncBaseCurrencyToggles() {
  const cur = getWorkspaceCurrency();
  document.querySelectorAll('#settings-currency-switcher [data-settings-cur]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.getAttribute('data-settings-cur') === cur);
  });
}
