import { KEYS, normalizeCurrency, extractStateCodeFromPosOrGstin, formatPosOption } from './constants.js';
import { state } from './state.js';
import { Utils } from './utils.js';
import { Calc } from './calc.js';
import { UI } from './ui.js';
import { Dashboard } from '../screens/dashboard/dashboard.js';
import { Reports } from '../screens/reports/reports.js';
import { Invoices } from '../screens/invoices/invoices.js';
import { LocalBackup } from '../screens/backup/backup.js';

export function defaultSettings() {
  return {
    companyName: 'Studio North',
    ownerName: 'Aarav Mehta',
    email: 'billing@studionorth.in',
    phone: '+91 98765 43210',
    address: '42 Indiranagar 100ft Rd\nBengaluru 560038',
    usEmail: 'billing@studionorth.com',
    usPhone: '+1 (512) 555-0148',
    usAddress: '248 Congress Ave, Suite 400\nAustin, TX 78701',
    gstin: '29ABCDE1234F1Z5',
    ein: '84-2910452',
    lutNumber: '',
    regInfo: '',
    logoDataUrl: '',
    signatureDataUrl: '',
    template: 'modern',
    logoPos: 'left',
    headingAlign: 'right',
    currency: 'INR',
    baseCurrency: 'INR',
    dateFormat: 'DD MMM YYYY',
    fxRate: 84.0,
    fxAuto: true,
    fxUpdatedAt: '',
    fxSource: 'fallback',
    prefix: 'INV-',
    termsDays: 14,
    defaultNotes: 'Thank you for your business. Payment due within 14 days.',
    upiId: 'studionorth@upi',
    payeeName: 'Studio North',
    bankName: '',
    bankHolder: '',
    bankAcct: '',
    bankIfsc: '',
    payInstructions: 'Scan the UPI QR code or transfer via NEFT/IMPS.',
    usdPayUrl: '',
    usdBankName: '',
    usdBankHolder: '',
    usdBankAcct: '',
    usdAchRouting: '',
    usdSwiftBic: '',
    usdZelle: '',
    usdPayInstructions: 'Pay via ACH, Wire, or Zelle using the US bank details below.',
    taxMode: 'cgst_sgst',
    taxRate: 18,
    taxLabel: '',
    showQrDefault: true,
    showSigDefault: true,
    showBankDefault: false,
  };
}

export function blankSettings() {
  return {
    companyName: '', ownerName: '', email: '', phone: '', address: '',
    usEmail: '', usPhone: '', usAddress: '',
    gstin: '', ein: '', lutNumber: '', regInfo: '', logoDataUrl: '', signatureDataUrl: '',
    template: 'modern', logoPos: 'left', headingAlign: 'right',
    currency: 'INR', baseCurrency: 'INR', dateFormat: 'DD MMM YYYY',
    fxRate: 84.0, fxAuto: true, fxUpdatedAt: '', fxSource: 'fallback',
    prefix: 'INV-', termsDays: 14, defaultNotes: '',
    upiId: '', payeeName: '', bankName: '', bankHolder: '', bankAcct: '',
    bankIfsc: '', payInstructions: '',
    usdPayUrl: '', usdBankName: '', usdBankHolder: '', usdBankAcct: '',
    usdAchRouting: '', usdSwiftBic: '', usdZelle: '', usdPayInstructions: '',
    taxMode: 'cgst_sgst', taxRate: 18, taxLabel: '',
    showQrDefault: true, showSigDefault: true, showBankDefault: false,
  };
}

export function createSeedData() {
  const c1 = Utils.uid();
  const c2 = Utils.uid();
  const c3 = Utils.uid();
  const inv1 = Utils.uid();
  const inv2 = Utils.uid();
  const inv3 = Utils.uid();
  const inv4 = Utils.uid();
  const s = defaultSettings();

  const m = (monthsAgo, day) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - monthsAgo);
    d.setDate(Math.min(day, 28));
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };

  return {
    settings: s,
    customers: [
      {
        id: c1, name: 'Kaveri Systems', businessName: 'Kaveri Systems Pvt. Ltd.',
        email: 'accounts@kaverisystems.in', phone: '+91 80 4123 8900',
        billingAddress: '18 MG Road\nBengaluru 560001', shippingAddress: '',
        gstin: '29AACCK8421B1Z2', notes: 'Preferred retainer client.',
      },
      {
        id: c2, name: 'Deccan Logistics', businessName: 'Deccan Logistics LLP',
        email: 'finance@deccanlogistics.in', phone: '+91 22 6120 4411',
        billingAddress: '702 Bandra Kurla Complex\nMumbai 400051', shippingAddress: 'Warehouse 4, Bhiwandi',
        gstin: '27AABCD4512Q1Z8', notes: 'Inter-state billing (IGST).',
      },
      {
        id: c3, name: 'Narmada Retail', businessName: 'Narmada Retail Co.',
        email: 'pay@narmadaretail.in', phone: '+91 79 4008 2219',
        billingAddress: '104 CG Road\nAhmedabad 380009', shippingAddress: '',
        gstin: '24AABCN9012M1Z6', notes: '',
      },
    ],
    products: [
      { id: Utils.uid(), name: 'Brand identity system', description: 'Logo suite, palette & type guidelines', sku: 'DES-01', unit: 'project', price: 45000, gstRate: 18, currency: 'INR' },
      { id: Utils.uid(), name: 'Web interface design', description: 'Responsive UI layouts in Figma', sku: 'DES-02', unit: 'project', price: 30000, gstRate: 18, currency: 'INR' },
      { id: Utils.uid(), name: 'Frontend engineering retainer', description: 'UI engineering & performance sprints', sku: 'ENG-01', unit: 'hrs', price: 1200, gstRate: 18, currency: 'INR' },
      { id: Utils.uid(), name: 'Quarterly UX audit', description: 'Usability review & conversion report', sku: 'CON-01', unit: 'audit', price: 18000, gstRate: 18, currency: 'INR' },
    ],
    invoices: [
      {
        id: inv1, invoiceNumber: 'INV-001', title: 'INVOICE',
        issueDate: m(2, 10), dueDate: m(2, 24), currency: 'INR',
        taxMode: 'cgst_sgst', taxRate: 18, discountMode: 'percent', discountValue: 0,
        manualStatus: 'auto',
        businessName: s.companyName, businessAddress: s.address, businessEmail: s.email,
        businessPhone: s.phone, businessGstin: s.gstin,
        logoDataUrl: '', signatureDataUrl: '',
        customerId: c1, clientName: 'Kaveri Systems', clientCompany: 'Kaveri Systems Pvt. Ltd.',
        clientEmail: 'accounts@kaverisystems.in', clientPhone: '+91 80 4123 8900',
        clientAddress: '18 MG Road\nBengaluru 560001', clientShipping: '', clientGstin: '29AACCK8421B1Z2',
        items: [
          { id: Utils.uid(), description: 'Brand identity system', quantity: 1, rate: 45000, discount: 0 },
          { id: Utils.uid(), description: 'Web interface design', quantity: 1, rate: 30000, discount: 0 },
        ],
        notes: s.defaultNotes, signatoryLabel: 'Authorized Signatory',
        payInstructions: s.payInstructions,
        bankName: '', bankHolder: '', bankAcct: '', bankIfsc: '',
        template: 'modern', headingAlign: 'right', logoPos: 'left',
        showSig: true, showShip: false, showBank: false, showNotes: true,
        qr: { enabled: true, upiId: s.upiId, payeeName: s.companyName, size: 112, caption: 'Scan to pay via UPI', zone: 'bottom-left', x: 52, y: 900 },
        updatedAt: m(2, 12) + 'T10:00:00.000Z',
      },
      {
        id: inv2, invoiceNumber: 'INV-002', title: 'INVOICE',
        issueDate: m(1, 14), dueDate: m(1, 28), currency: 'INR',
        taxMode: 'igst', taxRate: 18, discountMode: 'percent', discountValue: 5,
        manualStatus: 'auto',
        businessName: s.companyName, businessAddress: s.address, businessEmail: s.email,
        businessPhone: s.phone, businessGstin: s.gstin,
        logoDataUrl: '', signatureDataUrl: '',
        customerId: c2, clientName: 'Deccan Logistics', clientCompany: 'Deccan Logistics LLP',
        clientEmail: 'finance@deccanlogistics.in', clientPhone: '+91 22 6120 4411',
        clientAddress: '702 Bandra Kurla Complex\nMumbai 400051', clientShipping: 'Warehouse 4, Bhiwandi', clientGstin: '27AABCD4512Q1Z8',
        items: [
          { id: Utils.uid(), description: 'Frontend engineering retainer', quantity: 40, rate: 1200, discount: 0 },
        ],
        notes: 'Bank transfer or UPI accepted.', signatoryLabel: 'Authorized Signatory',
        payInstructions: s.payInstructions,
        bankName: '', bankHolder: '', bankAcct: '', bankIfsc: '',
        template: 'corporate', headingAlign: 'right', logoPos: 'left',
        showSig: true, showShip: true, showBank: false, showNotes: true,
        qr: { enabled: true, upiId: s.upiId, payeeName: s.companyName, size: 112, caption: 'Scan to pay via UPI', zone: 'bottom-left', x: 52, y: 900 },
        updatedAt: m(1, 18) + 'T12:30:00.000Z',
      },
      {
        id: inv3, invoiceNumber: 'INV-003', title: 'INVOICE',
        issueDate: m(0, 4), dueDate: Utils.today(10), currency: 'INR',
        taxMode: 'cgst_sgst', taxRate: 18, discountMode: 'percent', discountValue: 0,
        manualStatus: 'auto',
        businessName: s.companyName, businessAddress: s.address, businessEmail: s.email,
        businessPhone: s.phone, businessGstin: s.gstin,
        logoDataUrl: '', signatureDataUrl: '',
        customerId: c3, clientName: 'Narmada Retail', clientCompany: 'Narmada Retail Co.',
        clientEmail: 'pay@narmadaretail.in', clientPhone: '+91 79 4008 2219',
        clientAddress: '104 CG Road\nAhmedabad 380009', clientShipping: '', clientGstin: '24AABCN9012M1Z6',
        items: [
          { id: Utils.uid(), description: 'Quarterly UX audit', quantity: 2, rate: 18000, discount: 0 },
        ],
        notes: s.defaultNotes, signatoryLabel: 'Authorized Signatory',
        payInstructions: s.payInstructions,
        bankName: '', bankHolder: '', bankAcct: '', bankIfsc: '',
        template: 'modern', headingAlign: 'right', logoPos: 'left',
        showSig: true, showShip: false, showBank: false, showNotes: true,
        qr: { enabled: true, upiId: s.upiId, payeeName: s.companyName, size: 112, caption: 'Scan to pay via UPI', zone: 'bottom-left', x: 52, y: 900 },
        updatedAt: m(0, 5) + 'T09:15:00.000Z',
      },
      {
        id: inv4, invoiceNumber: 'INV-004', title: 'INVOICE',
        issueDate: m(0, 12), dueDate: Utils.today(14), currency: 'INR',
        taxMode: 'cgst_sgst', taxRate: 18, discountMode: 'percent', discountValue: 0,
        manualStatus: 'auto',
        businessName: s.companyName, businessAddress: s.address, businessEmail: s.email,
        businessPhone: s.phone, businessGstin: s.gstin,
        logoDataUrl: '', signatureDataUrl: '',
        customerId: c1, clientName: 'Kaveri Systems', clientCompany: 'Kaveri Systems Pvt. Ltd.',
        clientEmail: 'accounts@kaverisystems.in', clientPhone: '+91 80 4123 8900',
        clientAddress: '18 MG Road\nBengaluru 560001', clientShipping: '', clientGstin: '29AACCK8421B1Z2',
        items: [
          { id: Utils.uid(), description: 'Frontend engineering retainer', quantity: 20, rate: 1200, discount: 0 },
        ],
        notes: s.defaultNotes, signatoryLabel: 'Authorized Signatory',
        payInstructions: s.payInstructions,
        bankName: '', bankHolder: '', bankAcct: '', bankIfsc: '',
        template: 'classic', headingAlign: 'right', logoPos: 'left',
        showSig: true, showShip: false, showBank: false, showNotes: true,
        qr: { enabled: true, upiId: s.upiId, payeeName: s.companyName, size: 112, caption: 'Scan to pay via UPI', zone: 'bottom-left', x: 52, y: 900 },
        updatedAt: m(0, 12) + 'T14:20:00.000Z',
      },
    ],
    payments: [
      {
        id: Utils.uid(), invoiceId: inv1, date: m(2, 18), method: 'UPI',
        reference: 'UPI-6348902114', amount: 88500,
      },
      {
        id: Utils.uid(), invoiceId: inv2, date: m(1, 22), method: 'Bank Transfer',
        reference: 'NEFT-88291044', amount: 25000,
      },
    ],
    activity: [
      { id: Utils.uid(), type: 'payment', invoiceId: inv2, title: 'Partial payment received', meta: 'INV-002 · Deccan Logistics', amount: 25000, date: m(1, 22) },
      { id: Utils.uid(), type: 'invoice', invoiceId: inv4, title: 'Invoice created', meta: 'INV-004 · Kaveri Systems', amount: 28320, date: m(0, 12) },
      { id: Utils.uid(), type: 'invoice', invoiceId: inv3, title: 'Invoice created', meta: 'INV-003 · Narmada Retail', amount: 42480, date: m(0, 4) },
      { id: Utils.uid(), type: 'payment', invoiceId: inv1, title: 'Payment settled in full', meta: 'INV-001 · Kaveri Systems', amount: 88500, date: m(2, 18) },
    ],
  };
}

export function migrateFromLegacy() {
  try {
    const oldInv = JSON.parse(localStorage.getItem(KEYS.legacyInvoices) || 'null');
    const oldDef = JSON.parse(localStorage.getItem(KEYS.legacyDefaults) || 'null');
    if (!Array.isArray(oldInv) || oldInv.length === 0) return null;
    const base = createSeedData();
    if (oldDef && typeof oldDef === 'object') {
      base.settings.companyName = oldDef.businessName || base.settings.companyName;
      base.settings.address = oldDef.businessAddress || base.settings.address;
      base.settings.gstin = oldDef.gstin || base.settings.gstin;
      base.settings.upiId = oldDef.defaultUpiId || base.settings.upiId;
      base.settings.logoDataUrl = oldDef.logoDataUrl || '';
      base.settings.signatureDataUrl = oldDef.signatureDataUrl || '';
    }
    base.invoices = oldInv.map((x) => ({
      id: x.id || Utils.uid(),
      invoiceNumber: x.invoiceNumber || 'INV-001',
      title: x.title || 'INVOICE',
      issueDate: x.issueDate || Utils.today(),
      dueDate: x.dueDate || Utils.today(14),
      currency: x.currency || 'INR',
      taxMode: x.taxMode || 'cgst_sgst',
      taxRate: Number.isFinite(Number(x.taxRate)) ? Number(x.taxRate) : 18,
      discountMode: x.discountMode || 'percent',
      discountValue: Number(x.discountValue) || 0,
      manualStatus: x.status === 'paid' ? 'paid' : 'auto',
      businessName: x.businessName || base.settings.companyName,
      businessAddress: x.businessAddress || base.settings.address,
      businessEmail: base.settings.email,
      businessPhone: base.settings.phone,
      businessGstin: x.businessGstin || base.settings.gstin,
      logoDataUrl: x.logoDataUrl || base.settings.logoDataUrl,
      signatureDataUrl: x.signatureDataUrl || base.settings.signatureDataUrl,
      customerId: '',
      clientName: x.clientName || '',
      clientCompany: '',
      clientEmail: '',
      clientPhone: '',
      clientAddress: x.clientAddress || '',
      clientShipping: '',
      clientGstin: x.clientGstin || '',
      items: Array.isArray(x.items) && x.items.length
        ? x.items.map((it) => ({
            id: it.id || Utils.uid(),
            description: it.description || '',
            quantity: Number(it.quantity) || 0,
            rate: Number(it.rate) || 0,
            discount: 0,
          }))
        : [{ id: Utils.uid(), description: '', quantity: 1, rate: 0, discount: 0 }],
      notes: x.notes || '',
      signatoryLabel: x.signatoryLabel || 'Authorized Signatory',
      payInstructions: base.settings.payInstructions,
      bankName: '', bankHolder: '', bankAcct: '', bankIfsc: '',
      template: base.settings.template,
      headingAlign: base.settings.headingAlign,
      logoPos: base.settings.logoPos,
      showSig: true, showShip: false, showBank: false, showNotes: true,
      qr: x.qr || { enabled: true, upiId: base.settings.upiId, payeeName: base.settings.companyName, size: 112, caption: 'Scan to pay via UPI', zone: 'bottom-left', x: 52, y: 900 },
      updatedAt: x.updatedAt || new Date().toISOString(),
    }));
    base.payments = [];
    base.activity = base.invoices.slice(0, 6).map((inv) => ({
      id: Utils.uid(), type: 'invoice', invoiceId: inv.id,
      title: 'Invoice imported', meta: inv.invoiceNumber + ' · ' + (inv.clientName || 'Client'),
      amount: Calc.invoice(inv).grandTotal, date: inv.issueDate,
    }));
    return base;
  } catch {
    return null;
  }
}

export function migrateDataCurrencies(data) {
  let migratedCount = 0;
  const s = data.settings || {};
  const prevDef = String(s.currency || 'INR').toUpperCase();
  s.currency = normalizeCurrency(prevDef, 'INR');
  if (prevDef && prevDef !== s.currency) migratedCount++;
  s.baseCurrency = s.currency;
  if (!Number.isFinite(Number(s.fxRate)) || Number(s.fxRate) <= 0) s.fxRate = 84.0;
  if (typeof s.fxAuto !== 'boolean') s.fxAuto = true;
  const isDemoCompany = s.companyName === 'Studio North';
  if (s.usPhone === undefined || (s.usPhone === '' && isDemoCompany)) {
    s.usPhone = isDemoCompany ? '+1 (512) 555-0148' : (/^\s*\+1/.test(String(s.phone || '')) ? s.phone : '');
  }
  if (s.usAddress === undefined || (s.usAddress === '' && isDemoCompany)) {
    s.usAddress = isDemoCompany ? '248 Congress Ave, Suite 400\nAustin, TX 78701' : '';
  }
  if (s.usEmail === undefined || (s.usEmail === '' && isDemoCompany)) {
    s.usEmail = isDemoCompany ? 'billing@studionorth.com' : (s.email || '');
  }
  if (s.usdZelle === undefined) s.usdZelle = '';
  if (!s.ein && isDemoCompany) s.ein = '84-2910452';
  const defRate = Number(s.fxRate) || 84.0;
  (data.invoices || []).forEach((inv) => {
    const oldCur = String(inv.currency || s.currency).toUpperCase();
    const nextCur = normalizeCurrency(oldCur, s.currency);
    if (oldCur !== nextCur) {
      inv.currency = nextCur;
      migratedCount++;
    } else {
      inv.currency = nextCur;
    }
    if (!Number.isFinite(Number(inv.fxRate)) || Number(inv.fxRate) <= 0) {
      inv.fxRate = defRate;
    }
  });
  (data.customers || []).forEach((c) => {
    c.defaultCurrency = normalizeCurrency(c.defaultCurrency || s.currency, s.currency);
    if (!c.countryCode) c.countryCode = c.defaultCurrency === 'USD' ? '+1' : '+91';
  });
  (data.products || []).forEach((p) => {
    p.currency = normalizeCurrency(p.currency || s.currency, s.currency);
  });
  (data.payments || []).forEach((p) => {
    const inv = (data.invoices || []).find((x) => x.id === p.invoiceId);
    p.currency = normalizeCurrency(p.currency || (inv && inv.currency) || s.currency, s.currency);
  });
  (data.activity || []).forEach((a) => {
    const inv = (data.invoices || []).find((x) => x.id === a.invoiceId);
    a.currency = normalizeCurrency(a.currency || (inv && inv.currency) || s.currency, s.currency);
  });
  return migratedCount;
}

export const FX = {
  URL: 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR',
  loading: false,
  readCache() {
    try {
      const raw = localStorage.getItem(KEYS.fx);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (obj && Number.isFinite(Number(obj.rate)) && Number(obj.rate) > 0) return obj;
    } catch {}
    return null;
  },
  writeCache(rate, date, source) {
    try {
      localStorage.setItem(KEYS.fx, JSON.stringify({ rate: Number(rate), date: date || Utils.today(), source: source || 'frankfurter' }));
    } catch {}
  },
  rate() {
    const s = state.data && state.data.settings;
    if (s && Number.isFinite(Number(s.fxRate)) && Number(s.fxRate) > 0) return Number(s.fxRate);
    const cached = this.readCache();
    if (cached) return Number(cached.rate);
    return 84.0;
  },
  statusText() {
    return 'Estimated reference rate — please verify the current market rate before finalizing.';
  },
  convert(amount, fromCur, toCur, snapRate) {
    const val = Number.isFinite(Number(amount)) ? Number(amount) : 0;
    const from = normalizeCurrency(fromCur, 'INR');
    const to = normalizeCurrency(toCur, 'INR');
    if (from === to) return val;
    const r = (Number.isFinite(Number(snapRate)) && Number(snapRate) > 0) ? Number(snapRate) : this.rate();
    return from === 'USD' ? val * r : val / r;
  },
  async fetchLatest(manual) {
    if (this.loading) return null;
    const s = state.data && state.data.settings;
    if (!manual && s && s.fxAuto === false) return null;
    if (!manual && s && s.fxSource === 'frankfurter' && s.fxUpdatedAt === Utils.today()) return Number(s.fxRate);
    this.loading = true;
    try {
      const res = await fetch(this.URL, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      const inr = Number(json && json.rates && json.rates.INR);
      if (!Number.isFinite(inr) || inr <= 0) throw new Error('Invalid rate payload');
      const rounded = Math.round(inr * 100) / 100;
      const rateDate = String((json && json.date) || Utils.today());
      if (state.data && state.data.settings) {
        state.data.settings.fxRate = rounded;
        state.data.settings.fxUpdatedAt = rateDate;
        state.data.settings.fxSource = 'frankfurter';
        Storage.save();
      }
      if (state.settingsDraft) {
        state.settingsDraft.fxRate = rounded;
        state.settingsDraft.fxUpdatedAt = rateDate;
        state.settingsDraft.fxSource = 'frankfurter';
        const inp = document.getElementById('s-fx-rate');
        const st = document.getElementById('s-fx-status');
        if (inp) inp.value = rounded.toFixed(2);
        if (st) st.textContent = this.statusText(state.settingsDraft);
      }
      this.writeCache(rounded, rateDate, 'frankfurter');
      if (manual) UI.toast('Live rate updated: 1 USD = ₹' + rounded.toFixed(2));
      if (state.route === 'dashboard') Dashboard.render();
      else if (state.route === 'reports') Reports.render();
      else if (state.route === 'invoices') Invoices.render();
      return rounded;
    } catch {
      if (manual) UI.toast('Could not reach Frankfurter API. Using saved rate ₹' + this.rate().toFixed(2) + '.');
      return null;
    } finally {
      this.loading = false;
    }
  },
};

export const Storage = {
  load() {
    try {
      const raw = localStorage.getItem(KEYS.store);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && Array.isArray(parsed.invoices)) {
          const loaded = {
            settings: Object.assign(blankSettings(), parsed.settings || {}),
            customers: Array.isArray(parsed.customers) ? parsed.customers : [],
            products: Array.isArray(parsed.products) ? parsed.products : [],
            invoices: parsed.invoices,
            payments: Array.isArray(parsed.payments) ? parsed.payments : [],
            activity: Array.isArray(parsed.activity) ? parsed.activity : [],
          };
          const cached = FX.readCache();
          if (cached && (!loaded.settings.fxUpdatedAt || loaded.settings.fxSource === 'fallback')) {
            loaded.settings.fxRate = Number(cached.rate);
            loaded.settings.fxUpdatedAt = cached.date || '';
            loaded.settings.fxSource = cached.source || 'frankfurter';
          }
          const migrated = migrateDataCurrencies(loaded);
          if (migrated > 0) {
            state.pendingCurrencyNotice = migrated;
            this.save(loaded);
          }
          return loaded;
        }
      }
    } catch {}
    const migratedLegacy = migrateFromLegacy();
    const fresh = migratedLegacy || createSeedData();
    migrateDataCurrencies(fresh);
    this.save(fresh);
    return fresh;
  },
  save(data) {
    try {
      localStorage.setItem(KEYS.store, JSON.stringify(data || state.data));
      if (typeof LocalBackup !== 'undefined' && LocalBackup && typeof LocalBackup.markLocalChange === 'function') {
        LocalBackup.markLocalChange();
      }
      return true;
    } catch {
      UI.toast('Storage full or unavailable. Export a backup immediately.');
      return false;
    }
  },
  clearAll() {
    localStorage.removeItem(KEYS.store);
    localStorage.removeItem(KEYS.legacyInvoices);
    localStorage.removeItem(KEYS.legacyDefaults);
    state.data = {
      settings: blankSettings(),
      customers: [], products: [], invoices: [], payments: [], activity: [],
    };
    this.save(state.data);
  },
};
