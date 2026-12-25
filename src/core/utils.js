import { CURRENCIES, normalizeCurrency } from './constants.js';
import { getWorkspaceCurrency } from './currency.js';
import { state } from './state.js';

export const Utils = {
  uid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return Date.now() + '-' + Math.random().toString(36).slice(2, 9);
  },
  esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },
  today(offset = 0) {
    const d = new Date();
    if (offset) d.setDate(d.getDate() + offset);
    return (
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0')
    );
  },
  fmtDate(iso) {
    if (!iso) return '—';
    const p = String(iso).split('-');
    if (p.length !== 3) return iso;
    const y = p[0], m = p[1], day = p[2];
    const fmt = (typeof state !== 'undefined' && state.data && state.data.settings && state.data.settings.dateFormat) || 'DD MMM YYYY';
    if (fmt === 'MM/DD/YYYY') return m + '/' + day + '/' + y;
    if (fmt === 'DD/MM/YYYY') return day + '/' + m + '/' + y;
    if (fmt === 'YYYY-MM-DD') return y + '-' + m + '-' + day;
    const d = new Date(Number(y), Number(m) - 1, Number(day));
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  },
  money(amount, currency) {
    const safe = Number.isFinite(Number(amount)) ? Number(amount) : 0;
    const cur = currency || (state.data.settings && state.data.settings.currency) || 'INR';
    const meta = CURRENCIES[cur] || CURRENCIES.INR;
    try {
      return new Intl.NumberFormat(meta.locale, {
        style: 'currency',
        currency: cur,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(safe);
    } catch {
      return meta.symbol + safe.toFixed(2);
    }
  },
  downloadText(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  csvCell(v) {
    const s = String(v == null ? '' : v);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  },
  parseCsv(text) {
    const rows = [];
    let row = [];
    let val = '';
    let inQuotes = false;
    const clean = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"' && clean[i + 1] === '"') {
          val += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          val += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(val.trim());
        val = '';
      } else if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && clean[i + 1] === '\n') i++;
        row.push(val.trim());
        if (row.some((c) => c !== '')) rows.push(row);
        row = [];
        val = '';
      } else {
        val += ch;
      }
    }
    if (val !== '' || row.length > 0) {
      row.push(val.trim());
      if (row.some((c) => c !== '')) rows.push(row);
    }
    if (rows.length < 2) return [];
    const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    return rows.slice(1).map((cols) => {
      const obj = {};
      headers.forEach((h, idx) => {
        if (h) obj[h] = cols[idx] != null ? cols[idx] : '';
      });
      return obj;
    });
  },
  compressImage(file, maxDim, cb) {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = typeof reader.result === 'string' ? reader.result : '';
      if (!raw) return;
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        const ctx = c.getContext('2d');
        if (!ctx) { cb(raw); return; }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        cb(c.toDataURL('image/png'));
      };
      img.onerror = () => cb(raw);
      img.src = raw;
    };
    reader.readAsDataURL(file);
  },
  debounce(fn, wait) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  },
  safeFilename(name) {
    return String(name || 'document').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'document';
  },
  addDays(isoDate, days) {
    const base = isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : this.today(0);
    const [y, m, d] = base.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + (Number(days) || 0));
    return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
  },
  addFrequency(isoDate, freq) {
    const base = isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : this.today(0);
    const [y, m, d] = base.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (freq === 'weekly') dt.setDate(dt.getDate() + 7);
    else if (freq === 'quarterly') dt.setMonth(dt.getMonth() + 3);
    else if (freq === 'yearly') dt.setFullYear(dt.getFullYear() + 1);
    else dt.setMonth(dt.getMonth() + 1);
    return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
  },
  amountInWords(amount, currency) {
    const cur = currency || (state.data && state.data.settings && state.data.settings.currency) || 'INR';
    const val = Math.max(0, Number(amount) || 0);
    const whole = Math.floor(val + 1e-6);
    const frac = Math.round((val - whole) * 100);
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    const two = (n) => n < 20 ? ones[n] : tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
    const three = (n) => {
      const h = Math.floor(n / 100), r = n % 100;
      return (h ? ones[h] + ' Hundred' + (r ? ' ' : '') : '') + (r ? two(r) : '');
    };
    const toWords = (n) => {
      if (n === 0) return 'Zero';
      if (cur === 'INR') {
        const cr = Math.floor(n / 10000000); n %= 10000000;
        const lk = Math.floor(n / 100000); n %= 100000;
        const th = Math.floor(n / 1000); n %= 1000;
        return [
          cr ? toWords(cr) + ' Crore' : '',
          lk ? two(lk) + ' Lakh' : '',
          th ? two(th) + ' Thousand' : '',
          n ? three(n) : '',
        ].filter(Boolean).join(' ');
      }
      const bi = Math.floor(n / 1000000000); n %= 1000000000;
      const mi = Math.floor(n / 1000000); n %= 1000000;
      const th = Math.floor(n / 1000); n %= 1000;
      return [
        bi ? three(bi) + ' Billion' : '',
        mi ? three(mi) + ' Million' : '',
        th ? three(th) + ' Thousand' : '',
        n ? three(n) : '',
      ].filter(Boolean).join(' ');
    };
    const major = { INR: 'Rupees', USD: 'Dollars' }[cur] || 'Rupees';
    const minor = { INR: 'Paise', USD: 'Cents' }[cur] || 'Paise';
    return major + ' ' + toWords(whole) + (frac > 0 ? ' and ' + two(frac) + ' ' + minor : '') + ' Only';
  },
  isValidEmail(v) {
    const s = String(v || '').trim();
    return !s || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
  },
  isValidPhone(v) {
    const s = String(v || '').trim();
    if (!s) return true;
    const digits = s.replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15;
  },
  isValidGstin(v) {
    const s = String(v || '').trim().toUpperCase();
    return !s || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(s);
  },
  isValidEin(v) {
    const s = String(v || '').trim();
    return !s || /^\d{2}-?\d{7}$/.test(s);
  },
  isValidTaxId(v) {
    const s = String(v || '').trim().toUpperCase();
    return !s || this.isValidGstin(s) || this.isValidEin(s) || /^[A-Z0-9\-]{5,20}$/.test(s);
  },
  isValidAch(v) {
    const s = String(v || '').trim();
    return !s || /^\d{9}$/.test(s);
  },
  isValidSwift(v) {
    const s = String(v || '').trim().toUpperCase();
    return !s || /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(s);
  },
  isValidPayUrl(v) {
    const s = String(v || '').trim();
    if (!s) return true;
    try {
      const u = new URL(s);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  },
  isValidUpi(v) {
    const s = String(v || '').trim();
    return /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(s);
  },
  isValidPan(v) {
    const s = String(v || '').trim().toUpperCase();
    return !s || /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(s) || /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(s);
  },
  isValidIfsc(v) {
    const s = String(v || '').trim().toUpperCase();
    return !s || /^[A-Z]{4}0[A-Z0-9]{6}$/.test(s);
  },
  isValidEway(v) {
    const s = String(v || '').trim();
    return !s || /^\d{12}$/.test(s);
  },
  setFieldErr(inputId, errId, msg) {
    const inp = inputId ? document.getElementById(inputId) : null;
    const err = errId ? document.getElementById(errId) : null;
    if (inp) inp.classList.toggle('is-invalid', Boolean(msg));
    if (err) {
      err.textContent = msg || '';
      err.hidden = !msg;
    }
    return !msg;
  },
  dateInRange(dStr, range, from, to) {
    if (!range || range === 'all') return true;
    if (!dStr) return false;
    const now = new Date();
    const todayIso = this.today();
    if (range === 'month') return dStr.slice(0, 7) === todayIso.slice(0, 7);
    if (range === 'last_month') {
      const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lmKey = lm.getFullYear() + '-' + String(lm.getMonth() + 1).padStart(2, '0');
      return dStr.slice(0, 7) === lmKey;
    }
    if (range === 'year') return dStr.slice(0, 4) === String(now.getFullYear());
    if (range === 'quarter') {
      const q = Math.floor(now.getMonth() / 3);
      const parts = String(dStr).split('-');
      const y = Number(parts[0]), m = Number(parts[1]) - 1;
      return y === now.getFullYear() && Math.floor(m / 3) === q;
    }
    if (range === 'custom') {
      if (from && dStr < from) return false;
      if (to && dStr > to) return false;
      return true;
    }
    return true;
  },
  rangeLabel(range, from, to) {
    if (range === 'month') return 'This Month';
    if (range === 'last_month') return 'Last Month';
    if (range === 'quarter') return 'This Quarter';
    if (range === 'year') return 'This Year';
    if (range === 'custom') return (from || 'Start') + ' to ' + (to || 'Today');
    return 'All Time';
  },
};


export const replayAnim = (el) => {
  if (!el) return;
  el.classList.remove('route-enter');
  void el.offsetWidth;
  el.classList.add('route-enter');
  const token = (el._animToken || 0) + 1;
  el._animToken = token;
  const isWsView = el.classList.contains('ws-content');
  if (isWsView) {
    setTimeout(() => {
      if (el._animToken === token) el.classList.remove('route-enter');
    }, 700);
    return;
  }
  const clear = (ev) => {
    if (ev && ev.target !== el) return;
    el.removeEventListener('animationend', clear);
    if (el._animToken === token) el.classList.remove('route-enter');
  };
  el.addEventListener('animationend', clear);
  setTimeout(() => {
    el.removeEventListener('animationend', clear);
    if (el._animToken === token) el.classList.remove('route-enter');
  }, 460);
};


export function iconSvg(name) {
  const map = {
    edit: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    copy: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
    download: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>',
    trash: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    eye: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>',
    share: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>',
  };
  return map[name] || '';
}
