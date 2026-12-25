import { normalizeCurrency } from '../../core/constants.js';
import { getWorkspaceCurrency, applyCurrencyModeUi, syncBaseCurrencyToggles, requestWorkspaceCurrencySwitch } from '../../core/currency.js';
import { state } from '../../core/state.js';
import { Utils } from '../../core/utils.js';
import { Storage, FX } from '../../core/storage.js';
import { UI } from '../../core/ui.js';
import { LocalBackup } from '../backup/backup.js';

export const Settings = {
  open() {
    state.settingsDraft = Object.assign({}, state.data.settings);
    this.setDirty(false);
    this.syncInputs();
    applyCurrencyModeUi();
    this.selectTab(state.settingsTab);
  },
  setDirty(flag) {
    state.settingsDirty = Boolean(flag);
    const badge = document.getElementById('settings-dirty-badge');
    if (badge) badge.hidden = !state.settingsDirty;
  },
  selectTab(tab) {
    state.settingsTab = tab;
    document.querySelectorAll('.settings-tab').forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute('data-stab') === tab);
    });
    const isData = tab === 'data';
    document.getElementById('settings-form').hidden = isData;
    document.getElementById('stab-data').hidden = !isData;
    document.querySelectorAll('.stab-pane').forEach((p) => {
      p.hidden = p.getAttribute('data-pane') !== tab;
    });
    if (isData && typeof LocalBackup !== 'undefined' && LocalBackup) {
      LocalBackup.render();
    }
  },
  renderCurrencyMode(cur) {
    const norm = normalizeCurrency(cur, 'INR');
    const usd = norm === 'USD';
    const setText = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    const setHidden = (id, h) => { const el = document.getElementById(id); if (el) el.hidden = Boolean(h); };
    document.querySelectorAll('#settings-currency-switcher [data-settings-cur]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-settings-cur') === norm);
    });

    setText('s-phone-lbl', usd ? 'Phone Number (US)' : 'Phone Number (India)');
    const phoneInp = document.getElementById('s-phone');
    if (phoneInp) phoneInp.placeholder = usd ? '+1 (512) 555-0148' : '+91 98765 43210';
    setText('s-address-lbl', usd ? 'US Business Address' : 'Business Address');
    const addrInp = document.getElementById('s-address');
    if (addrInp) addrInp.placeholder = usd ? 'Street, City, State, ZIP' : 'Street, City, State, PIN';

    setHidden('s-biz-india-ids', usd);
    setHidden('s-biz-us-ids', !usd);
    setHidden('s-pay-india-block', usd);
    setHidden('s-pay-usd-block', !usd);
    setText('s-pay-heading', usd ? 'Payment Settings (US · ACH, Wire & Zelle)' : 'Payment Settings (India · UPI & Bank)');

    const modeSel = document.getElementById('s-tax-mode');
    const rateInp = document.getElementById('s-tax-rate');
    if (modeSel) {
      const curVal = modeSel.value;
      const opts = usd
        ? [['sales_tax', 'Sales Tax (US)'], ['none', 'No Tax']]
        : [['cgst_sgst', 'CGST + SGST (India Intra-state)'], ['igst', 'IGST (India Inter-state)'], ['export_lut', 'Export under LUT / Bond (0% IGST)'], ['none', 'No Tax']];
      modeSel.innerHTML = opts.map(([v, lbl]) => '<option value="' + v + '">' + lbl + '</option>').join('');
      modeSel.value = opts.some(([v]) => v === curVal) ? curVal : (usd ? 'sales_tax' : 'cgst_sgst');
    }
    setHidden('s-tax-label-wrap', !usd);
    setText('s-tax-mode-lbl', usd ? 'Default Tax Mode (US)' : 'Default GST Mode (India)');
    setText('s-tax-rate-lbl', usd ? 'Default Sales Tax Rate (%)' : 'Default GST Rate (%)');
    if (rateInp) rateInp.placeholder = usd ? '8.25' : '18';
    const hint = document.getElementById('s-tax-hint');
    if (hint) {
      hint.innerHTML = usd
        ? '<strong>USD mode</strong> uses US Letter (8.5×11 in) PDFs, US Sales Tax, Shipping &amp; Tax Exemption, EIN / Federal Tax ID, +1 phone formatting, and ACH / Wire / Zelle banking.'
        : '<strong>INR mode</strong> uses A4 (210×297 mm) PDFs, Indian GST (CGST + SGST, IGST, or Export LUT), E-Way Bill / RCM, GSTIN, +91 phone formatting, and Dynamic UPI QR codes.';
    }
  },
  syncInputs() {
    const d = state.settingsDraft;
    const cur = normalizeCurrency(d.currency, 'INR');
    const isUsd = cur === 'USD';
    this._draftProfileCur = cur;
    const map = {
      's-company': 'companyName', 's-owner': 'ownerName',
      's-gstin': 'gstin', 's-ein': 'ein', 's-reg': 'regInfo', 's-lut': 'lutNumber',
      's-template': 'template', 's-logo-pos': 'logoPos', 's-heading-align': 'headingAlign',
      's-date-format': 'dateFormat',
      's-prefix': 'prefix', 's-terms': 'termsDays', 's-notes': 'defaultNotes',
      's-upi': 'upiId', 's-payee': 'payeeName', 's-bank-name': 'bankName',
      's-bank-holder': 'bankHolder', 's-bank-acct': 'bankAcct', 's-bank-ifsc': 'bankIfsc',
      's-pay-note': 'payInstructions',
      's-usd-bank-name': 'usdBankName', 's-usd-bank-holder': 'usdBankHolder',
      's-usd-bank-acct': 'usdBankAcct', 's-usd-ach': 'usdAchRouting', 's-usd-swift': 'usdSwiftBic',
      's-usd-zelle': 'usdZelle', 's-usd-pay-url': 'usdPayUrl', 's-usd-pay-note': 'usdPayInstructions',
      's-tax-mode': 'taxMode', 's-tax-rate': 'taxRate', 's-tax-label': 'taxLabel',
    };
    Object.keys(map).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = d[map[id]] == null ? '' : d[map[id]];
    });
    document.getElementById('s-email').value = isUsd ? (d.usEmail || '') : (d.email || '');
    document.getElementById('s-phone').value = isUsd ? (d.usPhone || '') : (d.phone || '');
    document.getElementById('s-address').value = isUsd ? (d.usAddress || '') : (d.address || '');
    this.renderCurrencyMode(cur);
    const fxRateEl = document.getElementById('s-fx-rate');
    const fxAutoEl = document.getElementById('s-fx-auto');
    const fxStatusEl = document.getElementById('s-fx-status');
    if (fxRateEl) fxRateEl.value = (Number(d.fxRate) || FX.rate()).toFixed(2);
    if (fxAutoEl) fxAutoEl.checked = d.fxAuto !== false;
    if (fxStatusEl) fxStatusEl.textContent = FX.statusText(d);
    Utils.setFieldErr('s-tax-rate', 's-tax-err', '');
    this.syncImages();
  },
  syncImages() {
    const d = state.settingsDraft;
    const lp = document.getElementById('s-logo-prev'), lb = document.getElementById('s-logo-btn'), li = document.getElementById('s-logo-img');
    if (d.logoDataUrl) { li.src = d.logoDataUrl; lp.hidden = false; lb.hidden = true; } else { lp.hidden = true; lb.hidden = false; }
    const sp = document.getElementById('s-sig-prev'), sb = document.getElementById('s-sig-btn'), si = document.getElementById('s-sig-img');
    if (d.signatureDataUrl) { si.src = d.signatureDataUrl; sp.hidden = false; sb.hidden = true; } else { sp.hidden = true; sb.hidden = false; }
  },
  collectForm() {
    const cur = getWorkspaceCurrency();
    const isUsd = cur === 'USD';
    const email = document.getElementById('s-email').value.trim();
    const phone = document.getElementById('s-phone').value.trim();
    const address = document.getElementById('s-address').value.trim();
    const gstin = document.getElementById('s-gstin').value.trim().toUpperCase();
    const ein = document.getElementById('s-ein').value.trim();
    const upi = document.getElementById('s-upi').value.trim();
    const usdAch = document.getElementById('s-usd-ach').value.trim();
    const usdSwift = document.getElementById('s-usd-swift').value.trim().toUpperCase();
    const usdPayUrlEl = document.getElementById('s-usd-pay-url');
    const usdPayUrl = usdPayUrlEl ? usdPayUrlEl.value.trim() : '';
    const fxRateVal = Number(document.getElementById('s-fx-rate').value);
    const rawRate = document.getElementById('s-tax-rate').value;
    const taxRate = Number(rawRate);
    if (!Utils.isValidEmail(email)) {
      this.selectTab('business');
      UI.toast('Please enter a valid business email address.');
      document.getElementById('s-email').focus();
      return;
    }
    if (!Utils.isValidPhone(phone)) {
      this.selectTab('business');
      UI.toast('Enter a valid phone number (7–15 digits).');
      document.getElementById('s-phone').focus();
      return;
    }
    if (!isUsd && !Utils.isValidGstin(gstin)) {
      this.selectTab('business');
      UI.toast('GSTIN must be 15 alphanumeric characters.');
      document.getElementById('s-gstin').focus();
      return;
    }
    if (isUsd && !Utils.isValidEin(ein)) {
      this.selectTab('business');
      UI.toast('Enter a valid US EIN (format: XX-XXXXXXX).');
      document.getElementById('s-ein').focus();
      return;
    }
    if (!isUsd && upi && !Utils.isValidUpi(upi)) {
      this.selectTab('payment');
      UI.toast('Enter a valid UPI ID (e.g. name@okaxis).');
      document.getElementById('s-upi').focus();
      return;
    }
    if (isUsd && !Utils.isValidAch(usdAch)) {
      this.selectTab('payment');
      UI.toast('ACH Routing Number must be exactly 9 digits.');
      document.getElementById('s-usd-ach').focus();
      return;
    }
    if (isUsd && !Utils.isValidSwift(usdSwift)) {
      this.selectTab('payment');
      UI.toast('SWIFT / BIC code must be 8 or 11 alphanumeric characters.');
      document.getElementById('s-usd-swift').focus();
      return;
    }
    if (isUsd && usdPayUrl && !Utils.isValidPayUrl(usdPayUrl)) {
      this.selectTab('payment');
      UI.toast('Online payment link must start with http:// or https://.');
      if (usdPayUrlEl) usdPayUrlEl.focus();
      return;
    }
    if (!Number.isFinite(fxRateVal) || fxRateVal <= 0) {
      this.selectTab('defaults');
      UI.toast('Enter a valid USD → INR exchange rate greater than 0.');
      document.getElementById('s-fx-rate').focus();
      return;
    }
    if (rawRate === '' || !Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
      this.selectTab('tax');
      Utils.setFieldErr('s-tax-rate', 's-tax-err', 'Tax rate must be between 0% and 100%.');
      return;
    }
    Utils.setFieldErr('s-tax-rate', 's-tax-err', '');

    const d = state.settingsDraft;
    const prevFx = Number(d.fxRate) || 0;
    d.companyName = document.getElementById('s-company').value.trim();
    d.ownerName = document.getElementById('s-owner').value.trim();
    if (isUsd) {
      d.usEmail = email;
      d.usPhone = phone;
      d.usAddress = address;
    } else {
      d.email = email;
      d.phone = phone;
      d.address = address;
    }
    d.gstin = gstin;
    d.ein = ein;
    const lutEl = document.getElementById('s-lut');
    d.lutNumber = lutEl ? lutEl.value.trim().toUpperCase() : '';
    d.regInfo = document.getElementById('s-reg').value.trim().toUpperCase();
    d.template = document.getElementById('s-template').value;
    d.logoPos = document.getElementById('s-logo-pos').value;
    d.headingAlign = document.getElementById('s-heading-align').value;
    d.currency = cur;
    d.baseCurrency = cur;
    d.dateFormat = document.getElementById('s-date-format').value || (isUsd ? 'MM/DD/YYYY' : 'DD MMM YYYY');
    d.fxRate = Math.round(fxRateVal * 100) / 100;
    d.fxAuto = document.getElementById('s-fx-auto').checked;
    if (Math.abs(d.fxRate - prevFx) > 0.001) {
      d.fxSource = 'manual';
      d.fxUpdatedAt = Utils.today();
      FX.writeCache(d.fxRate, d.fxUpdatedAt, 'manual');
    }
    d.prefix = document.getElementById('s-prefix').value.trim() || 'INV-';
    d.termsDays = Math.max(0, Number(document.getElementById('s-terms').value) || 0);
    d.defaultNotes = document.getElementById('s-notes').value.trim();
    d.upiId = upi;
    d.payeeName = document.getElementById('s-payee').value.trim();
    d.bankName = document.getElementById('s-bank-name').value.trim();
    d.bankHolder = document.getElementById('s-bank-holder').value.trim();
    d.bankAcct = document.getElementById('s-bank-acct').value.trim();
    d.bankIfsc = document.getElementById('s-bank-ifsc').value.trim().toUpperCase();
    d.payInstructions = document.getElementById('s-pay-note').value.trim();
    d.usdPayUrl = usdPayUrl;
    d.usdBankName = document.getElementById('s-usd-bank-name').value.trim();
    d.usdBankHolder = document.getElementById('s-usd-bank-holder').value.trim();
    d.usdBankAcct = document.getElementById('s-usd-bank-acct').value.trim();
    d.usdAchRouting = usdAch;
    d.usdSwiftBic = usdSwift;
    d.usdZelle = document.getElementById('s-usd-zelle').value.trim();
    d.usdPayInstructions = document.getElementById('s-usd-pay-note').value.trim();
    d.taxMode = document.getElementById('s-tax-mode').value;
    d.taxRate = taxRate;
    const taxLblEl = document.getElementById('s-tax-label');
    d.taxLabel = taxLblEl ? taxLblEl.value.trim() : '';
    const prev = state.data.settings;
    state.data.settings = Object.assign({}, d);
    if (!Storage.save()) {
      state.data.settings = prev;
      return;
    }
    const fxStatusEl = document.getElementById('s-fx-status');
    if (fxStatusEl) fxStatusEl.textContent = FX.statusText(d);
    applyCurrencyModeUi();
    syncBaseCurrencyToggles();
    this.setDirty(false);
    UI.toast('Settings saved (' + cur + ' mode)');
  },
};

export function initSettingsEvents() {
  // Settings & Data Management events
  const sFxRefreshBtn = document.getElementById('s-fx-refresh');
  if (sFxRefreshBtn) sFxRefreshBtn.addEventListener('click', () => FX.fetchLatest(true));
  const settingsCurSwitcher = document.getElementById('settings-currency-switcher');
  if (settingsCurSwitcher) settingsCurSwitcher.addEventListener('click', (e) => {
    const b = e.target.closest('[data-settings-cur]');
    if (!b) return;
    requestWorkspaceCurrencySwitch(b.getAttribute('data-settings-cur'));
  });
  document.querySelectorAll('.settings-tab').forEach((b) => {
    b.addEventListener('click', () => Settings.selectTab(b.getAttribute('data-stab')));
  });
  document.getElementById('settings-form').addEventListener('input', () => Settings.setDirty(true));
  document.getElementById('settings-form').addEventListener('change', () => {
    Settings.setDirty(true);
  });
  document.getElementById('settings-form').addEventListener('submit', (e) => {
    e.preventDefault();
    Settings.collectForm();
  });
  window.addEventListener('beforeunload', (e) => {
    if (state.settingsDirty) { e.preventDefault(); e.returnValue = ''; }
  });

  const handleSettingsImage = (file, fieldKey) => {
    if (!file) return;
    if (!String(file.type || '').startsWith('image/')) {
      UI.toast('Please select a valid image file (PNG, JPG, or WebP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      UI.toast('Image is too large (max 5 MB). Choose a smaller file.');
      return;
    }
    Utils.compressImage(file, 480, (url) => {
      state.settingsDraft[fieldKey] = url;
      Settings.syncImages();
      Settings.setDirty(true);
    });
  };
  document.getElementById('s-logo-btn').addEventListener('click', () => document.getElementById('s-logo-file').click());
  document.getElementById('s-sig-btn').addEventListener('click', () => document.getElementById('s-sig-file').click());
  document.getElementById('s-logo-file').addEventListener('change', (e) => {
    handleSettingsImage(e.target.files && e.target.files[0], 'logoDataUrl');
    e.target.value = '';
  });
  document.getElementById('s-sig-file').addEventListener('change', (e) => {
    handleSettingsImage(e.target.files && e.target.files[0], 'signatureDataUrl');
    e.target.value = '';
  });
  document.getElementById('s-logo-rm').addEventListener('click', () => { state.settingsDraft.logoDataUrl = ''; Settings.syncImages(); Settings.setDirty(true); });
  document.getElementById('s-sig-rm').addEventListener('click', () => { state.settingsDraft.signatureDataUrl = ''; Settings.syncImages(); Settings.setDirty(true); });
}
