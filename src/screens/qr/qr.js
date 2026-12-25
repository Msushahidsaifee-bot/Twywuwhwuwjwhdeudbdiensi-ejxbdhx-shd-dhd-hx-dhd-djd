import { getWorkspaceCurrency } from '../../core/currency.js';
import { state } from '../../core/state.js';
import { Utils } from '../../core/utils.js';
import { Storage } from '../../core/storage.js';
import { UI, initSlideableFab } from '../../core/ui.js';
import { Editor } from '../editor/editor.js';
import { LocalBackup } from '../backup/backup.js';

// ================= SCREEN: CUSTOM PAYMENT QR STUDIO (US USD & INDIA INR) =================
export const QrStudio = {
  KEY: 'mintbill_custom_qr_v1',
  DEFAULT_LINK_FOOTER: 'Scan with your camera or payment app to pay securely',
  DEFAULT_UPI_FOOTER: 'Scan using any UPI app to pay securely',
  seq: 0,
  cfg: {
    mode: 'link',
    currency: 'USD',
    upiId: '',
    payTarget: '',
    payeeName: '',
    amount: '',
    note: '',
    headline: 'Scan & Pay',
    footer: 'Scan with your camera or payment app to pay securely',
    style: 'mint',
    showLogo: true,
    showUpi: true,
    showBadge: true,
  },
  inited: false,
  isUrlTarget(val) {
    const s = String(val || '').trim();
    if (!s || /\s/.test(s)) return false;
    if (/^https?:\/\//i.test(s)) return true;
    if (s.includes('@')) return false;
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+([/:?#].*)?$/i.test(s);
  },
  formatTargetDisplay(val) {
    const s = String(val || '').trim();
    if (!s) return '';
    return s.replace(/^https?:\/\//i, '').replace(/\/$/, '');
  },
  loadCfg() {
    const s = state.data.settings || {};
    const wsCur = getWorkspaceCurrency();
    let saved = {};
    try {
      const raw = localStorage.getItem(this.KEY);
      if (raw) saved = JSON.parse(raw) || {};
    } catch {}
    const defCurrency = (saved.currency === 'USD' || saved.currency === 'INR') ? saved.currency : wsCur;
    const defMode = (saved.mode === 'link' || saved.mode === 'upi')
      ? saved.mode
      : (defCurrency === 'INR' ? 'upi' : 'link');
    const finalCur = defMode === 'upi' ? 'INR' : defCurrency;
    const defaultTarget = s.usdZelle || s.website || '';
    this.cfg = {
      mode: defMode,
      currency: finalCur,
      upiId: saved.upiId !== undefined ? saved.upiId : (s.upiId || ''),
      payTarget: saved.payTarget !== undefined ? saved.payTarget : defaultTarget,
      payeeName: saved.payeeName !== undefined ? saved.payeeName : (s.payeeName || s.companyName || ''),
      amount: saved.amount !== undefined ? saved.amount : '',
      note: saved.note || '',
      headline: 'Scan & Pay',
      footer: defMode === 'upi' ? this.DEFAULT_UPI_FOOTER : this.DEFAULT_LINK_FOOTER,
      style: 'mint',
      showLogo: true,
      showUpi: true,
      showBadge: true,
    };
  },
  saveCfg() {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(this.cfg));
      if (typeof LocalBackup !== 'undefined' && LocalBackup && typeof LocalBackup.markLocalChange === 'function') {
        LocalBackup.markLocalChange();
      }
    } catch {}
  },
  syncWorkspaceCurrency(cur) {
    const nextCur = cur === 'USD' ? 'USD' : 'INR';
    const s = state.data.settings || {};
    this.cfg.currency = nextCur;
    if (nextCur === 'USD') {
      if (this.cfg.mode === 'upi') {
        this.cfg.mode = 'link';
        if (this.cfg.footer === this.DEFAULT_UPI_FOOTER) this.cfg.footer = this.DEFAULT_LINK_FOOTER;
      }
      if (!this.cfg.payTarget && (s.usdZelle || s.website)) {
        this.cfg.payTarget = s.usdZelle || s.website || '';
      }
    } else {
      if (!this.cfg.payTarget && s.upiId) {
        this.cfg.mode = 'upi';
        if (this.cfg.footer === this.DEFAULT_LINK_FOOTER) this.cfg.footer = this.DEFAULT_UPI_FOOTER;
      }
    }
    this.saveCfg();
    if (this.inited) {
      this.syncInputs();
      this.render();
    }
  },
  open() {
    if (!this.inited) {
      this.loadCfg();
      this.bind();
      this.inited = true;
    } else {
      const s = state.data.settings || {};
      if (!this.cfg.upiId && s.upiId) this.cfg.upiId = s.upiId;
      if (!this.cfg.payTarget && (s.usdZelle || s.website)) this.cfg.payTarget = s.usdZelle || s.website || '';
      if (!this.cfg.payeeName && (s.payeeName || s.companyName)) this.cfg.payeeName = s.payeeName || s.companyName;
    }
    this.syncInputs();
    this.render();
  },
  activeTarget() {
    return this.cfg.mode === 'upi' ? String(this.cfg.upiId || '').trim() : String(this.cfg.payTarget || '').trim();
  },
  renderPresetChips() {
    const wrap = document.getElementById('qr-presets');
    if (!wrap) return;
    const isUsd = this.cfg.currency === 'USD';
    const amounts = isUsd ? ['', '25', '50', '100', '250', '500'] : ['', '100', '500', '1000', '2500', '5000'];
    wrap.innerHTML = amounts.map((amt) => {
      const label = amt === '' ? 'Open' : (isUsd ? ('$' + Number(amt).toLocaleString('en-US')) : ('₹' + Number(amt).toLocaleString('en-IN')));
      return '<button type="button" class="qr-preset-chip" data-qr-amt="' + amt + '">' + label + '</button>';
    }).join('');
    this.syncPresetChips();
  },
  syncModeUi() {
    const isUpi = this.cfg.mode === 'upi';
    const isUsd = this.cfg.currency === 'USD';
    document.querySelectorAll('#qr-mode-seg [data-qr-mode]').forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute('data-qr-mode') === this.cfg.mode);
    });
    document.querySelectorAll('#qr-cur-seg [data-qr-cur]').forEach((b) => {
      b.classList.toggle('is-active', b.getAttribute('data-qr-cur') === this.cfg.currency);
    });
    const lbl = document.getElementById('qr-target-label');
    const inp = document.getElementById('qr-upi-id');
    const hint = document.getElementById('qr-target-hint');
    const amtLbl = document.getElementById('qr-amount-lbl');
    const copyBtn = document.getElementById('qr-btn-copy-link');
    if (lbl) lbl.textContent = isUpi ? 'UPI ID *' : 'Payment Link or Handle *';
    if (inp) inp.placeholder = isUpi ? 'yourname@upi' : 'https://paypal.me/you or pay@biz.com';
    if (hint) hint.textContent = isUpi
      ? 'Indian VPA / UPI ID (e.g. yourname@okaxis).'
      : 'Stripe, PayPal, Venmo, Cash App URL, or Zelle email/phone.';
    if (amtLbl) amtLbl.textContent = isUsd ? 'Amount (USD $)' : 'Amount (INR ₹)';
    if (copyBtn) copyBtn.textContent = isUpi ? 'Copy UPI Link' : (this.isUrlTarget(this.activeTarget()) || !this.activeTarget() ? 'Copy Payment Link' : 'Copy Payment Details');
    this.renderPresetChips();
  },
  syncInputs() {
    this.syncModeUi();
    document.getElementById('qr-upi-id').value = this.cfg.mode === 'upi' ? (this.cfg.upiId || '') : (this.cfg.payTarget || '');
    document.getElementById('qr-payee').value = this.cfg.payeeName;
    document.getElementById('qr-amount').value = this.cfg.amount;
    document.getElementById('qr-note').value = this.cfg.note;
    this.syncPresetChips();
  },
  syncPresetChips() {
    const val = String(this.cfg.amount || '').trim();
    document.querySelectorAll('#qr-presets .qr-preset-chip').forEach((c) => {
      const target = c.getAttribute('data-qr-amt');
      c.classList.toggle('is-active', target === '' ? (!val || Number(val) === 0) : Number(val) === Number(target));
    });
  },
  buildUri() {
    const rawAmt = String(this.cfg.amount || '').trim();
    if (rawAmt !== '') {
      const checkAmt = parseFloat(rawAmt);
      if (!Number.isFinite(checkAmt) || checkAmt < 0) return '';
    }
    const num = parseFloat(rawAmt);
    const hasAmt = Number.isFinite(num) && num > 0;
    const pn = String(this.cfg.payeeName || state.data.settings.companyName || '').trim();
    const tn = String(this.cfg.note || '').trim();

    if (this.cfg.mode === 'upi') {
      const pa = String(this.cfg.upiId || '').trim();
      if (!pa || !Utils.isValidUpi(pa)) return '';
      const parts = ['pa=' + encodeURIComponent(pa), 'pn=' + encodeURIComponent(pn || pa)];
      if (hasAmt) parts.push('am=' + num.toFixed(2));
      parts.push('cu=INR');
      if (tn) parts.push('tn=' + encodeURIComponent(tn));
      return 'upi://pay?' + parts.join('&');
    }

    const target = String(this.cfg.payTarget || '').trim();
    if (!target) return '';
    if (this.isUrlTarget(target)) {
      return /^https?:\/\//i.test(target) ? target : ('https://' + target);
    }
    const lines = [];
    if (pn) lines.push('Pay: ' + pn);
    lines.push('To: ' + target);
    if (hasAmt) lines.push('Amount: ' + Utils.money(num, this.cfg.currency));
    if (tn) lines.push('Note: ' + tn);
    return lines.join('\n');
  },
  uploadedLogoSrc() {
    const s = state.data && state.data.settings;
    return (s && s.logoDataUrl) ? String(s.logoDataUrl) : '';
  },
  logoSrc() {
    return this.cfg.showLogo ? this.uploadedLogoSrc() : '';
  },
  defaultBrandIconSvg(size) {
    const sz = size || 34;
    return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 100 100" fill="none" aria-hidden="true">' +
      '<path d="M50 10 86 34 73 79 27 79 14 34Z" fill="#14A44A" />' +
      '<path d="M50 10 50 50 14 34Z" fill="#CDEBDD" />' +
      '<path d="M50 50 86 34 73 79Z" fill="#222222" />' +
    '</svg>';
  },
  syncLogoControl() {
    const uploaded = this.uploadedLogoSrc();
    const mini = document.getElementById('qr-logo-mini');
    const btn = document.getElementById('qr-logo-btn');
    const rm = document.getElementById('qr-logo-rm');
    if (mini) {
      mini.innerHTML = uploaded
        ? '<img src="' + Utils.esc(uploaded) + '" alt="Company Logo" />'
        : '';
    }
    if (btn) btn.textContent = uploaded ? 'Change Logo' : 'Upload Logo';
    if (rm) rm.hidden = !uploaded;
  },
  renderPosterAppsRow() {
    const row = document.getElementById('qr-apps-row');
    if (!row) return;
    if (this.cfg.mode === 'upi') {
      row.innerHTML =
        '<span class="qr-app-chip"><span class="qr-app-text">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
            '<path d="M21.6 12.2c0-.7-.1-1.3-.2-2H12v3.8h5.4c-.2 1.2-.9 2.3-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3Z" fill="#4285F4"/>' +
            '<path d="M12 22c2.7 0 5-.9 6.6-2.5l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6C4.7 19.7 8.1 22 12 22Z" fill="#34A853"/>' +
            '<path d="M6.4 13.9c-.2-.6-.3-1.2-.3-1.9s.1-1.3.3-1.9V7.5H3.1C2.4 8.9 2 10.4 2 12s.4 3.1 1.1 4.5l3.3-2.6Z" fill="#FBBC05"/>' +
            '<path d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9C17 3 14.7 2 12 2 8.1 2 4.7 4.3 3.1 7.5l3.3 2.6C7.2 7.8 9.4 6 12 6Z" fill="#EA4335"/>' +
          '</svg>' +
          '<span style="color:#3C4043">GPay</span>' +
        '</span></span>' +
        '<span class="qr-app-chip"><span class="qr-app-text">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
            '<circle cx="12" cy="12" r="10.5" fill="#5F259F"/>' +
            '<path d="M9.5 7.5h4.2c1.8 0 3 1 3 2.6 0 1.7-1.2 2.7-3 2.7h-2v3.7H9.5V7.5Zm2.2 1.8v1.8h1.8c.7 0 1.1-.3 1.1-.9s-.4-.9-1.1-.9h-1.8Z" fill="#FFFFFF"/>' +
          '</svg>' +
          '<span style="color:#5F259F">PhonePe</span>' +
        '</span></span>' +
        '<span class="qr-app-chip"><span class="qr-app-text">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
            '<rect x="1.5" y="1.5" width="21" height="21" rx="5.5" fill="#002970"/>' +
            '<path d="M6.5 14.5h11v2.5h-11v-2.5Z" fill="#00BAF2"/>' +
            '<path d="M7.5 7h5.2c1.8 0 3 .9 3 2.4 0 1.6-1.2 2.5-3 2.5H9.8V14H7.5V7Zm2.3 1.6v1.7h2.5c.6 0 1-.3 1-.85s-.4-.85-1-.85H9.8Z" fill="#FFFFFF"/>' +
          '</svg>' +
          '<span><span style="color:#002970">Pay</span><span style="color:#00BAF2">tm</span></span>' +
        '</span></span>' +
        '<span class="qr-app-chip"><span class="qr-app-text">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
            '<path d="M6 4.5 14 12 6 19.5V4.5Z" fill="#F37021"/>' +
            '<path d="M11 4.5 19 12l-8 7.5V4.5Z" fill="#008C45" opacity="0.92"/>' +
          '</svg>' +
          '<span style="color:#1E293B">BHIM</span>' +
        '</span></span>';
    } else {
      row.innerHTML =
        '<span class="qr-app-chip"><span class="qr-app-text">' +
          '<svg width="14" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
            '<path d="M7.5 3h6.8c3.1 0 5 1.6 4.5 4.5-.6 3.5-3 5.2-6.4 5.2H10l-1.1 6.3H5.2L7.5 3Z" fill="#003087"/>' +
            '<path d="M10.4 7.5h5.8c2.6 0 4.2 1.3 3.7 3.8-.5 3-2.5 4.4-5.4 4.4h-2.1l-.9 5.3H8.3l2.1-13.5Z" fill="#0079C1" opacity="0.92"/>' +
          '</svg>' +
          '<span><span style="color:#003087">Pay</span><span style="color:#0079C1">Pal</span></span>' +
        '</span></span>' +
        '<span class="qr-app-chip"><span class="qr-app-text">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
            '<rect x="1.5" y="1.5" width="21" height="21" rx="5.5" fill="#635BFF"/>' +
            '<path d="M11.6 9.2c0-.8.7-1.1 1.7-1.1 1.4 0 2.9.4 4.1 1.1V6.1c-1.3-.5-2.7-.8-4.1-.8-3.3 0-5.5 1.7-5.5 4.5 0 4.4 6 3.7 6 5.6 0 .9-.8 1.2-1.9 1.2-1.6 0-3.3-.6-4.7-1.4v3.2c1.5.6 3.1.9 4.7.9 3.4 0 5.7-1.7 5.7-4.5-.1-4.8-6-3.9-6-5.6Z" fill="#FFFFFF"/>' +
          '</svg>' +
          '<span style="color:#0A2540">Stripe</span>' +
        '</span></span>' +
        '<span class="qr-app-chip"><span class="qr-app-text">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
            '<rect x="1.5" y="1.5" width="21" height="21" rx="5.5" fill="#6D1ED4"/>' +
            '<path d="M7.5 8h9l-8.8 8h9.1" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<path d="M12 5.2v2.4M12 16.4v2.4" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>' +
          '</svg>' +
          '<span style="color:#6D1ED4">Zelle</span>' +
        '</span></span>' +
        '<span class="qr-app-chip"><span class="qr-app-text">' +
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
            '<rect x="1.5" y="1.5" width="21" height="21" rx="5.5" fill="#008CFF"/>' +
            '<path d="M16.6 6.5c.4.8.6 1.6.6 2.6 0 3.2-2.7 7.4-4.9 10.2H7.6L5.8 7l3.9-.4 1 7.9c1-1.6 2.2-4.1 2.2-5.8 0-.9-.2-1.6-.4-2.1l4.1-.1Z" fill="#FFFFFF"/>' +
          '</svg>' +
          '<span style="color:#008CFF">Venmo</span>' +
        '</span></span>';
    }
  },
  render() {
    const poster = document.getElementById('qr-poster');
    poster.className = 'qr-poster style-mint';
    const isUpi = this.cfg.mode === 'upi';
    const cur = isUpi ? 'INR' : (this.cfg.currency === 'USD' ? 'USD' : 'INR');

    const target = this.activeTarget();
    const rawAmt = String(this.cfg.amount || '').trim();
    const targetOk = isUpi ? (!target || Utils.isValidUpi(target)) : true;
    const amtNum = parseFloat(rawAmt);
    const amtOk = rawAmt === '' || (Number.isFinite(amtNum) && amtNum >= 0);
    Utils.setFieldErr('qr-upi-id', 'qr-upi-error', targetOk ? '' : 'Enter a valid UPI ID (e.g. yourname@okaxis).');
    Utils.setFieldErr('qr-amount', 'qr-amt-error', amtOk ? '' : 'Amount must be 0 or a positive number.');

    const copyBtn = document.getElementById('qr-btn-copy-link');
    if (copyBtn) copyBtn.textContent = isUpi ? 'Copy UPI Link' : (this.isUrlTarget(target) || !target ? 'Copy Payment Link' : 'Copy Payment Details');

    this.syncLogoControl();
    const brandBox = document.getElementById('qr-poster-brand');
    const logo = this.logoSrc();
    brandBox.hidden = !this.cfg.showLogo;
    brandBox.classList.toggle('has-company-logo', Boolean(logo));
    if (this.cfg.showLogo) {
      if (logo) {
        brandBox.innerHTML = '<img src="' + Utils.esc(logo) + '" alt="Company Logo" />';
      } else {
        brandBox.innerHTML = this.defaultBrandIconSvg(34);
      }
    }

    const num = parseFloat(this.cfg.amount);
    const hasAmt = amtOk && Number.isFinite(num) && num > 0;
    const badge = document.getElementById('qr-poster-badge');
    badge.hidden = !this.cfg.showBadge;
    if (isUpi) {
      badge.textContent = hasAmt ? 'FIXED AMOUNT · UPI' : 'UPI PAYMENT';
    } else {
      badge.textContent = hasAmt ? ('FIXED AMOUNT · ' + cur) : ('PAYMENT QR · ' + cur);
    }

    document.getElementById('qr-poster-title').textContent = (this.cfg.headline || 'Scan & Pay').trim();
    document.getElementById('qr-poster-payee').textContent = (this.cfg.payeeName || this.formatTargetDisplay(target) || 'Your Business Name').trim();

    const amtLbl = document.getElementById('qr-poster-amt-lbl');
    const amtEl = document.getElementById('qr-poster-amount');
    if (hasAmt) {
      amtLbl.textContent = 'AMOUNT TO PAY';
      amtEl.textContent = Utils.money(num, cur);
      amtEl.classList.remove('is-open');
    } else {
      amtLbl.textContent = 'OPEN AMOUNT';
      amtEl.textContent = 'Enter any amount';
      amtEl.classList.add('is-open');
    }

    const upiPill = document.getElementById('qr-poster-upi-pill');
    const displayTarget = isUpi ? target : this.formatTargetDisplay(target);
    upiPill.hidden = !this.cfg.showUpi || !displayTarget;
    upiPill.textContent = displayTarget;

    const noteEl = document.getElementById('qr-poster-note');
    const note = String(this.cfg.note || '').trim();
    noteEl.hidden = !note;
    noteEl.textContent = note ? 'Note: ' + note : '';

    const fallbackFoot = isUpi ? this.DEFAULT_UPI_FOOTER : this.DEFAULT_LINK_FOOTER;
    document.getElementById('qr-poster-footer').textContent = (this.cfg.footer || fallbackFoot).trim();
    this.renderPosterAppsRow();

    const uri = this.buildUri();
    const uriPrev = document.getElementById('qr-uri-preview');
    uriPrev.hidden = !uri;
    uriPrev.textContent = uri;

    const box = document.getElementById('qr-live-box');
    const seq = ++this.seq;
    if (!target) {
      box.innerHTML = isUpi
        ? '<div class="qr-empty-box"><strong style="color:var(--dark)">Enter your UPI ID</strong><span>e.g. name@okaxis</span></div>'
        : '<div class="qr-empty-box"><strong style="color:var(--dark)">Enter Payment Link or ID</strong><span>PayPal, Stripe, Zelle, Venmo...</span></div>';
      return;
    }
    if (!targetOk || !amtOk || !uri || !window.__MintQR) {
      box.innerHTML = '<div class="qr-empty-box"><strong style="color:var(--dark)">Check Payment Details</strong><span>' + (!targetOk ? 'Invalid UPI ID format' : 'Enter a positive amount') + '</span></div>';
      return;
    }
    window.__MintQR.toString(uri, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#222222', light: '#FFFFFF' } }, (err, svg) => {
      if (seq !== this.seq || !box) return;
      box.innerHTML = err || !svg
        ? '<div class="qr-empty-box"><strong style="color:var(--dark)">Could not render QR</strong><span>Check your payment details</span></div>'
        : svg;
    });
  },
  drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  },
  async capturePosterCanvas() {
    const isUpi = this.cfg.mode === 'upi';
    const uri = this.buildUri();
    if (!uri || !window.__MintQR) {
      UI.toast(isUpi ? 'Enter a valid UPI ID first.' : 'Enter a payment link or handle first.');
      return null;
    }
    const poster = document.getElementById('qr-poster');
    if (!poster) return this.buildPosterCanvas();

    // Ensure live DOM poster reflects latest cfg before cloning
    this.render();

    try {
      if (!window.html2canvas && typeof Editor !== 'undefined' && Editor._loadScript) {
        await Editor._loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
      }
      if (window.html2canvas) {
        const host = document.createElement('div');
        host.id = 'qr-poster-export-host';
        host.style.cssText = 'position:absolute;left:-10000px;top:0;width:458px;padding:24px;background:#FFFFFF;box-sizing:border-box;z-index:-1;pointer-events:none;overflow:visible;';
        const clone = poster.cloneNode(true);
        clone.id = 'qr-poster-export-clone';
        clone.style.width = '410px';
        clone.style.maxWidth = '410px';
        clone.style.margin = '0 auto';
        clone.style.boxShadow = 'none';
        clone.style.transform = 'none';
        clone.style.transition = 'none';
        clone.style.animation = 'none';

        // Make every inline SVG carry explicit pixel dimensions for html2canvas
        clone.querySelectorAll('svg').forEach((svg) => {
          const w = svg.getAttribute('width');
          const h = svg.getAttribute('height');
          if (w && !svg.style.width) svg.style.width = w + 'px';
          if (h && !svg.style.height) svg.style.height = h + 'px';
        });

        // Render razor-sharp QR canvas inside the clone
        const liveBox = clone.querySelector('#qr-live-box');
        if (liveBox) {
          liveBox.innerHTML = '';
          const qrCanvas = document.createElement('canvas');
          await new Promise((resolve, reject) => {
            window.__MintQR.toCanvas(qrCanvas, uri, {
              width: 440,
              margin: 1,
              errorCorrectionLevel: 'M',
              color: { dark: '#222222', light: '#FFFFFF' },
            }, (err) => (err ? reject(err) : resolve()));
          });
          qrCanvas.style.cssText = 'width:100%;height:100%;display:block;';
          liveBox.appendChild(qrCanvas);
        }

        host.appendChild(clone);
        document.body.appendChild(host);
        try {
          if (document.fonts && document.fonts.ready) {
            await document.fonts.ready;
          }
          const imgs = Array.from(clone.querySelectorAll('img'));
          await Promise.all(imgs.map((img) => img.complete ? Promise.resolve() : new Promise((res) => {
            img.addEventListener('load', res, { once: true });
            img.addEventListener('error', res, { once: true });
          })));
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const captured = await window.html2canvas(host, {
            scale: 2,
            useCORS: true,
            backgroundColor: '#FFFFFF',
            width: 458,
            windowWidth: 458,
            windowHeight: 2000,
            scrollX: 0,
            scrollY: 0,
            onclone: (clonedDoc) => {
              clonedDoc.documentElement.scrollTop = 0;
              clonedDoc.body.scrollTop = 0;
              clonedDoc.documentElement.style.overflow = 'visible';
              clonedDoc.body.style.overflow = 'visible';
              clonedDoc.body.style.height = 'auto';
              const ch = clonedDoc.getElementById('qr-poster-export-host');
              if (ch) {
                ch.style.position = 'absolute';
                ch.style.left = '0px';
                ch.style.top = '0px';
                ch.style.margin = '0';
                ch.style.zIndex = '99999';
              }
            },
          });
          // Verify canvas isn't tainted before returning
          captured.toDataURL('image/png');
          return captured;
        } finally {
          host.remove();
        }
      }
    } catch {}
    return this.buildPosterCanvas();
  },
  async buildPosterCanvas() {
    const isUpi = this.cfg.mode === 'upi';
    const cur = isUpi ? 'INR' : (this.cfg.currency === 'USD' ? 'USD' : 'INR');
    const uri = this.buildUri();
    if (!uri || !window.__MintQR) {
      UI.toast(isUpi ? 'Enter a valid UPI ID first.' : 'Enter a payment link or handle first.');
      return null;
    }
    const W = 1080, H = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Outer background canvas (pure white with crisp subtle card border)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);

    const cx = 64, cy = 54, cw = W - 128, ch = H - 108, cr = 46;
    ctx.save();
    this.drawRoundRect(ctx, cx, cy, cw, ch, cr);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#E5E5E5';
    ctx.stroke();
    ctx.clip();

    // Permanent Mint header band
    const hh = 342;
    ctx.fillStyle = '#CDEBDD';
    ctx.fillRect(cx, cy, cw, hh);
    ctx.fillStyle = 'rgba(255,255,255,0.36)';
    ctx.beginPath(); ctx.arc(cx + cw - 40, cy + 40, 145, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 55, cy + hh - 10, 110, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#E5E5E5';
    ctx.fillRect(cx, cy + hh - 2, cw, 2);

    // Brand / Logo box
    if (this.cfg.showLogo) {
      const bx = W / 2 - 52, by = cy + 48, bs = 104;
      ctx.save();
      this.drawRoundRect(ctx, bx, by, bs, bs, 26);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(34,34,34,0.08)';
      ctx.stroke();
      ctx.clip();
      const logo = this.logoSrc();
      let drewLogo = false;
      if (logo) {
        try {
          const img = await new Promise((resolve, reject) => {
            const im = new Image();
            im.onload = () => resolve(im);
            im.onerror = reject;
            im.src = logo;
          });
          const iw = img.naturalWidth || img.width || bs;
          const ih = img.naturalHeight || img.height || bs;
          const pad = 10;
          const scale = Math.min((bs - pad * 2) / iw, (bs - pad * 2) / ih);
          const dw = iw * scale, dh = ih * scale;
          ctx.drawImage(img, bx + (bs - dw) / 2, by + (bs - dh) / 2, dw, dh);
          drewLogo = true;
        } catch {}
      }
      if (!drewLogo) {
        // Draw crisp InvoiceMafia faceted pentagon mark
        const s = 0.78;
        const ox = bx + (bs - 100 * s) / 2;
        const oy = by + (bs - 100 * s) / 2;
        const pt = (x, y) => [ox + x * s, oy + y * s];
        ctx.fillStyle = '#14A44A';
        ctx.beginPath();
        ctx.moveTo(...pt(50, 10));
        ctx.lineTo(...pt(86, 34));
        ctx.lineTo(...pt(73, 79));
        ctx.lineTo(...pt(27, 79));
        ctx.lineTo(...pt(14, 34));
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#CDEBDD';
        ctx.beginPath();
        ctx.moveTo(...pt(50, 10));
        ctx.lineTo(...pt(50, 50));
        ctx.lineTo(...pt(14, 34));
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#222222';
        ctx.beginPath();
        ctx.moveTo(...pt(50, 50));
        ctx.lineTo(...pt(86, 34));
        ctx.lineTo(...pt(73, 79));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    const num = parseFloat(this.cfg.amount);
    const hasAmt = Number.isFinite(num) && num > 0;
    const sans = '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const mono = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
    const target = this.activeTarget();
    const displayTarget = isUpi ? target : this.formatTargetDisplay(target);

    // Status pill
    if (this.cfg.showBadge) {
      const badgeText = isUpi
        ? (hasAmt ? 'FIXED AMOUNT · UPI' : 'UPI PAYMENT')
        : (hasAmt ? ('FIXED AMOUNT · ' + cur) : ('PAYMENT QR · ' + cur));
      ctx.font = '600 21px ' + sans;
      const bw = ctx.measureText(badgeText).width + 44;
      this.drawRoundRect(ctx, W / 2 - bw / 2, cy + 174, bw, 42, 21);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = 'rgba(20,164,74,0.28)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#14A44A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, W / 2, cy + 195);
    }

    // Headline & Payee
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#222222';
    ctx.font = '600 50px ' + sans;
    ctx.fillText((this.cfg.headline || 'Scan & Pay').trim().slice(0, 28), W / 2, cy + 272);

    ctx.fillStyle = 'rgba(34,34,34,0.72)';
    ctx.font = '500 29px ' + sans;
    ctx.fillText((this.cfg.payeeName || displayTarget || 'Your Business').trim().slice(0, 36), W / 2, cy + 314);

    // Amount section
    ctx.fillStyle = 'rgba(34,34,34,0.50)';
    ctx.font = '600 21px ' + sans;
    ctx.fillText(hasAmt ? 'AMOUNT TO PAY' : 'OPEN AMOUNT', W / 2, cy + 402);

    if (hasAmt) {
      ctx.fillStyle = '#14A44A';
      ctx.font = '600 64px ' + mono;
      ctx.fillText(Utils.money(num, cur), W / 2, cy + 468);
    } else {
      ctx.fillStyle = '#222222';
      ctx.font = '600 42px ' + sans;
      ctx.fillText('Enter any amount', W / 2, cy + 458);
    }

    // Framed QR code
    const qBox = 446;
    const qx = W / 2 - qBox / 2;
    const qy = cy + 494;
    this.drawRoundRect(ctx, qx, qy, qBox, qBox, 34);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#E5E5E5';
    ctx.stroke();

    // Corner brackets in #14A44A
    const cornerLen = 44, cornerR = 32;
    ctx.strokeStyle = '#14A44A';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    // TL
    ctx.beginPath(); ctx.moveTo(qx, qy + cornerLen); ctx.arcTo(qx, qy, qx + cornerLen, qy, cornerR); ctx.lineTo(qx + cornerLen, qy); ctx.stroke();
    // TR
    ctx.beginPath(); ctx.moveTo(qx + qBox - cornerLen, qy); ctx.arcTo(qx + qBox, qy, qx + qBox, qy + cornerLen, cornerR); ctx.lineTo(qx + qBox, qy + cornerLen); ctx.stroke();
    // BL
    ctx.beginPath(); ctx.moveTo(qx, qy + qBox - cornerLen); ctx.arcTo(qx, qy + qBox, qx + cornerLen, qy + qBox, cornerR); ctx.lineTo(qx + cornerLen, qy + qBox); ctx.stroke();
    // BR
    ctx.beginPath(); ctx.moveTo(qx + qBox - cornerLen, qy + qBox); ctx.arcTo(qx + qBox, qy + qBox, qx + qBox, qy + qBox - cornerLen, cornerR); ctx.lineTo(qx + qBox, qy + qBox - cornerLen); ctx.stroke();

    // Render crisp QR onto temp canvas
    const qrCanvas = document.createElement('canvas');
    await new Promise((resolve, reject) => {
      window.__MintQR.toCanvas(qrCanvas, uri, {
        width: 384,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#222222', light: '#FFFFFF' },
      }, (err) => (err ? reject(err) : resolve()));
    });
    ctx.drawImage(qrCanvas, qx + (qBox - 384) / 2, qy + (qBox - 384) / 2, 384, 384);

    // Target ID pill & Note
    let metaY = qy + qBox + 48;
    if (this.cfg.showUpi && displayTarget) {
      ctx.font = '500 25px ' + mono;
      const shown = displayTarget.slice(0, 38);
      const pw = Math.min(cw - 80, ctx.measureText(shown).width + 64);
      this.drawRoundRect(ctx, W / 2 - pw / 2, metaY - 30, pw, 54, 27);
      ctx.fillStyle = 'rgba(205,235,221,0.45)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#CDEBDD';
      ctx.stroke();
      ctx.fillStyle = '#222222';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(shown, W / 2, metaY - 3);
      metaY += 56;
    }

    const note = String(this.cfg.note || '').trim();
    if (note) {
      ctx.fillStyle = 'rgba(34,34,34,0.62)';
      ctx.font = '500 23px ' + sans;
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(('Note: ' + note).slice(0, 48), W / 2, metaY + 6);
    }

    // Footer strip
    const fy = cy + ch - 156;
    ctx.fillStyle = 'rgba(34,34,34,0.035)';
    ctx.fillRect(cx, fy, cw, 156);
    ctx.fillStyle = '#E5E5E5';
    ctx.fillRect(cx, fy, cw, 2);

    const fallbackFoot = isUpi ? this.DEFAULT_UPI_FOOTER : this.DEFAULT_LINK_FOOTER;
    ctx.fillStyle = 'rgba(34,34,34,0.66)';
    ctx.font = '500 22px ' + sans;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText((this.cfg.footer || fallbackFoot).trim().slice(0, 56), W / 2, fy + 40);

    if (isUpi) {
      const appLogos = [
        { name: 'Google Pay', url: 'https://upload.wikimedia.org/wikipedia/commons/f/f2/Google_Pay_Logo.svg', maxW: 112, maxH: 30 },
        { name: 'PhonePe', url: 'https://upload.wikimedia.org/wikipedia/commons/7/71/PhonePe_Logo.svg', maxW: 124, maxH: 32 },
        { name: 'Paytm', url: 'https://upload.wikimedia.org/wikipedia/commons/2/24/Paytm_Logo_%28standalone%29.svg', maxW: 102, maxH: 26 },
        { name: 'BHIM', url: 'https://upload.wikimedia.org/wikipedia/commons/6/65/BHIM_logo.svg', maxW: 108, maxH: 30 },
      ];
      const loadedApps = await Promise.all(appLogos.map((app) => new Promise((resolve) => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.referrerPolicy = 'no-referrer';
        const timer = setTimeout(() => resolve({ app, img: null }), 4000);
        im.onload = () => { clearTimeout(timer); resolve({ app, img: im }); };
        im.onerror = () => { clearTimeout(timer); resolve({ app, img: null }); };
        im.src = app.url;
      })));

      const chipH = 54, chipW = 156, chipGap = 16;
      const totalChipsW = chipW * loadedApps.length + chipGap * (loadedApps.length - 1);
      let ax = W / 2 - totalChipsW / 2;
      const ay = fy + 58;
      loadedApps.forEach(({ app, img }) => {
        this.drawRoundRect(ctx, ax, ay, chipW, chipH, 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#E5E5E5';
        ctx.stroke();
        if (img && img.naturalWidth && img.naturalHeight) {
          const scale = Math.min(app.maxW / img.naturalWidth, app.maxH / img.naturalHeight);
          const dw = img.naturalWidth * scale;
          const dh = img.naturalHeight * scale;
          ctx.drawImage(img, ax + (chipW - dw) / 2, ay + (chipH - dh) / 2, dw, dh);
        } else {
          ctx.fillStyle = 'rgba(34,34,34,0.72)';
          ctx.font = '500 18px ' + sans;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(app.name, ax + chipW / 2, ay + chipH / 2);
        }
        ax += chipW + chipGap;
      });
    } else {
      const usChips = [
        { key: 'paypal', label: 'PayPal', bg: '#003087', accent: '#0079C1', glyph: 'P' },
        { key: 'stripe', label: 'Stripe', bg: '#635BFF', text: '#0A2540', glyph: 'S' },
        { key: 'zelle', label: 'Zelle', bg: '#6D1ED4', text: '#6D1ED4', glyph: 'Z' },
        { key: 'venmo', label: 'Venmo', bg: '#008CFF', text: '#008CFF', glyph: 'V' },
      ];
      const chipH = 54, chipW = 176, chipGap = 16;
      const totalChipsW = chipW * usChips.length + chipGap * (usChips.length - 1);
      let ax = W / 2 - totalChipsW / 2;
      const ay = fy + 58;
      usChips.forEach((chip) => {
        this.drawRoundRect(ctx, ax, ay, chipW, chipH, 14);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#E5E5E5';
        ctx.stroke();

        // Brand badge icon
        const ix = ax + 20, iy = ay + 12, isize = 30;
        if (chip.key === 'paypal') {
          this.drawRoundRect(ctx, ix, iy, 22, 24, 5);
          ctx.fillStyle = '#003087';
          ctx.fill();
          this.drawRoundRect(ctx, ix + 7, iy + 6, 22, 24, 5);
          ctx.fillStyle = '#0079C1';
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 17px ' + sans;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('P', ix + 18, iy + 18);
        } else {
          this.drawRoundRect(ctx, ix, iy, isize, isize, 8);
          ctx.fillStyle = chip.bg;
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 18px ' + sans;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(chip.glyph, ix + isize / 2, iy + isize / 2 + 1);
        }

        // Brand wordmark
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.font = '700 20px ' + sans;
        if (chip.key === 'paypal') {
          const tx = ix + 38;
          ctx.fillStyle = '#003087';
          ctx.fillText('Pay', tx, ay + chipH / 2 + 1);
          const pw = ctx.measureText('Pay').width;
          ctx.fillStyle = '#0079C1';
          ctx.fillText('Pal', tx + pw, ay + chipH / 2 + 1);
        } else {
          ctx.fillStyle = chip.text;
          ctx.fillText(chip.label, ix + 40, ay + chipH / 2 + 1);
        }
        ax += chipW + chipGap;
      });
    }

    ctx.fillStyle = 'rgba(34,34,34,0.38)';
    ctx.font = '500 18px ' + sans;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(isUpi ? 'InvoiceMafia · Instant UPI' : 'InvoiceMafia · Payment QR', W / 2, fy + 140);

    ctx.restore();
    return canvas;
  },
  filename() {
    const target = this.activeTarget();
    const slug = (this.cfg.payeeName || this.formatTargetDisplay(target) || 'payment').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'qr';
    const num = parseFloat(this.cfg.amount);
    const amt = Number.isFinite(num) && num > 0 ? '-' + Math.round(num) : '';
    return 'invoicemafia-payment-qr-' + slug + amt + '.png';
  },
  async downloadPng() {
    const btns = [
      document.getElementById('qr-btn-download-png'),
      document.getElementById('qr-btn-download-png-top'),
      document.getElementById('qr-btn-download-png-prev'),
    ];
    btns.forEach((b) => { if (b) b.disabled = true; });
    try {
      const canvas = await this.capturePosterCanvas();
      if (!canvas) return;
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = this.filename();
      document.body.appendChild(a);
      a.click();
      a.remove();
      UI.toast('Payment QR poster image downloaded');
    } finally {
      btns.forEach((b) => { if (b) b.disabled = false; });
    }
  },
  async printPdf() {
    const isUpi = this.cfg.mode === 'upi';
    if (!this.buildUri()) {
      UI.toast(isUpi ? 'Enter a valid UPI ID first.' : 'Enter a payment link or handle first.');
      return;
    }
    const pdfBtns = [
      document.getElementById('qr-btn-download-pdf'),
      document.getElementById('qr-btn-download-pdf-prev'),
    ];
    pdfBtns.forEach((b) => { if (b) b.disabled = true; });
    try {
      const canvas = await this.capturePosterCanvas();
      if (canvas) {
        if ((!window.jspdf || !window.jspdf.jsPDF) && typeof Editor !== 'undefined' && Editor._loadScript) {
          await Editor._loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
        }
        if (window.jspdf && window.jspdf.jsPDF) {
          const { jsPDF } = window.jspdf;
          const isUsd = (this.cfg.currency === 'USD');
          const format = isUsd ? 'letter' : 'a4';
          const pageW = isUsd ? 215.9 : 210;
          const pageH = isUsd ? 279.4 : 297;
          const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format });
          const maxW = pageW - 36;
          const maxH = pageH - 36;
          const ratio = canvas.width / canvas.height;
          let drawW = maxW;
          let drawH = drawW / ratio;
          if (drawH > maxH) {
            drawH = maxH;
            drawW = drawH * ratio;
          }
          const x = (pageW - drawW) / 2;
          const y = (pageH - drawH) / 2;
          const imgData = canvas.toDataURL('image/png');
          pdf.addImage(imgData, 'PNG', x, y, drawW, drawH, undefined, 'FAST');
          pdf.save(this.filename().replace(/\.png$/, '.pdf'));
          UI.toast('Payment QR poster PDF downloaded');
          return;
        }
      }
    } catch {} finally {
      pdfBtns.forEach((b) => { if (b) b.disabled = false; });
    }
    const prevTitle = document.title;
    document.title = this.filename().replace(/\.png$/, '');
    document.body.classList.add('printing-qr');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('printing-qr');
      document.title = prevTitle;
    }, 300);
  },
  async sharePoster() {
    const isUpi = this.cfg.mode === 'upi';
    const cur = isUpi ? 'INR' : (this.cfg.currency === 'USD' ? 'USD' : 'INR');
    const uri = this.buildUri();
    if (!uri) {
      UI.toast(isUpi ? 'Enter a valid UPI ID first.' : 'Enter a payment link or handle first.');
      return;
    }
    const canvas = await this.capturePosterCanvas();
    if (!canvas) return;
    const num = parseFloat(this.cfg.amount);
    const amtTxt = Number.isFinite(num) && num > 0 ? Utils.money(num, cur) : 'any amount';
    const target = this.activeTarget();
    const payee = this.cfg.payeeName || this.formatTargetDisplay(target);
    const title = 'Pay ' + payee;
    const text = 'Scan the QR poster or pay ' + amtTxt + ' via ' + this.formatTargetDisplay(target) + (this.cfg.note ? ' (' + this.cfg.note + ')' : '') + '.';

    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    const file = blob && typeof File === 'function' ? new File([blob], this.filename(), { type: 'image/png' }) : null;

    try {
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title, text });
        UI.toast('Payment poster shared');
        return;
      }
      if (navigator.share) {
        const sharePayload = this.isUrlTarget(target) || isUpi ? { title, text, url: uri } : { title, text };
        await navigator.share(sharePayload);
        UI.toast('Payment details shared');
        return;
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
    // Graceful fallback on desktop browsers without Web Share file support
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = this.filename();
    document.body.appendChild(a);
    a.click();
    a.remove();
    this.copyLink(true);
    UI.toast('Poster saved & payment details copied to share');
  },
  copyLink(silent) {
    const isUpi = this.cfg.mode === 'upi';
    const uri = this.buildUri();
    if (!uri) {
      if (!silent) UI.toast(isUpi ? 'Enter a valid UPI ID first.' : 'Enter a payment link or handle first.');
      return;
    }
    const successMsg = isUpi ? 'UPI payment link copied' : (this.isUrlTarget(this.activeTarget()) ? 'Payment link copied' : 'Payment details copied');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(uri).then(() => {
        if (!silent) UI.toast(successMsg);
      }).catch(() => {
        if (!silent) UI.toast('Payment details ready to copy');
      });
    } else {
      const ta = document.createElement('textarea');
      ta.value = uri;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch {}
      ta.remove();
      if (!silent) UI.toast(successMsg);
    }
  },
  bind() {
    const modeSeg = document.getElementById('qr-mode-seg');
    if (modeSeg) {
      modeSeg.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-qr-mode]');
        if (!btn) return;
        const nextMode = btn.getAttribute('data-qr-mode');
        if (nextMode === this.cfg.mode) return;
        this.cfg.mode = nextMode;
        if (nextMode === 'upi') {
          this.cfg.currency = 'INR';
          if (this.cfg.footer === this.DEFAULT_LINK_FOOTER) this.cfg.footer = this.DEFAULT_UPI_FOOTER;
        } else {
          if (this.cfg.footer === this.DEFAULT_UPI_FOOTER) this.cfg.footer = this.DEFAULT_LINK_FOOTER;
        }
        this.saveCfg();
        this.syncInputs();
        this.render();
      });
    }

    const curSeg = document.getElementById('qr-cur-seg');
    if (curSeg) {
      curSeg.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-qr-cur]');
        if (!btn) return;
        const nextCur = btn.getAttribute('data-qr-cur') === 'USD' ? 'USD' : 'INR';
        if (nextCur === this.cfg.currency) return;
        this.cfg.currency = nextCur;
        if (nextCur === 'USD' && this.cfg.mode === 'upi') {
          this.cfg.mode = 'link';
          if (this.cfg.footer === this.DEFAULT_UPI_FOOTER) this.cfg.footer = this.DEFAULT_LINK_FOOTER;
        }
        this.saveCfg();
        this.syncInputs();
        this.render();
      });
    }

    document.getElementById('qr-upi-id').addEventListener('input', (e) => {
      if (this.cfg.mode === 'upi') this.cfg.upiId = e.target.value;
      else this.cfg.payTarget = e.target.value;
      this.saveCfg();
      this.render();
    });

    const map = [
      ['qr-payee', 'payeeName'],
      ['qr-amount', 'amount'],
      ['qr-note', 'note'],
    ];
    map.forEach(([id, key]) => {
      document.getElementById(id).addEventListener('input', (e) => {
        this.cfg[key] = e.target.value;
        if (key === 'amount') this.syncPresetChips();
        this.saveCfg();
        this.render();
      });
    });

    document.getElementById('qr-presets').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-qr-amt]');
      if (!btn) return;
      this.cfg.amount = btn.getAttribute('data-qr-amt');
      document.getElementById('qr-amount').value = this.cfg.amount;
      this.syncPresetChips();
      this.saveCfg();
      this.render();
    });

    const logoBtn = document.getElementById('qr-logo-btn');
    const logoFile = document.getElementById('qr-logo-file');
    const logoRm = document.getElementById('qr-logo-rm');
    if (logoBtn && logoFile) {
      logoBtn.addEventListener('click', () => logoFile.click());
      logoFile.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        if (!file) return;
        if (!/^image\//.test(file.type || '')) {
          UI.toast('Please choose a valid image file (PNG, JPG, or SVG).');
          return;
        }
        if (file.size > 5 * 1024 * 1024) {
          UI.toast('Image is too large (max 5 MB). Choose a smaller file.');
          return;
        }
        Utils.compressImage(file, 480, (url) => {
          state.data.settings.logoDataUrl = url;
          Storage.save();
          this.cfg.showLogo = true;
          this.saveCfg();
          this.render();
          UI.toast('Company logo updated on QR poster');
        });
      });
    }
    if (logoRm) {
      logoRm.addEventListener('click', () => {
        state.data.settings.logoDataUrl = '';
        Storage.save();
        this.render();
        UI.toast('Company logo removed');
      });
    }

    document.getElementById('qr-btn-download-png').addEventListener('click', () => this.downloadPng());
    document.getElementById('qr-btn-download-png-top').addEventListener('click', () => this.downloadPng());
    document.getElementById('qr-btn-download-png-prev').addEventListener('click', () => this.downloadPng());
    document.getElementById('qr-btn-download-pdf').addEventListener('click', () => this.printPdf());
    document.getElementById('qr-btn-download-pdf-prev').addEventListener('click', () => this.printPdf());
    document.getElementById('qr-btn-share').addEventListener('click', () => this.sharePoster());
    document.getElementById('qr-btn-share-prev').addEventListener('click', () => this.sharePoster());
    document.getElementById('qr-btn-copy-link').addEventListener('click', () => this.copyLink(false));
  },
};

export function initQrEvents() {
  initSlideableFab({
    fab: document.getElementById('qr-floating-toggle'),
    btnEdit: document.getElementById('qr-fab-edit'),
    btnPreview: document.getElementById('qr-fab-preview'),
    onChange: (isPreview) => {
      document.getElementById('view-qr').classList.toggle('is-preview-only', isPreview);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
  });
}
