import { getSheetDims, normalizeCurrency } from './constants.js';
import { isUsdWorkspace, getWorkspaceCurrency, getBaseCurrency } from './currency.js';
import { state } from './state.js';
import { Utils } from './utils.js';
import { FX } from './storage.js';

export function getDocType(inv) {
  const t = inv && inv.docType;
  return t === 'quote' || t === 'credit_note' ? t : 'invoice';
}
export function getDocTypeLabel(t, cur) {
  const usd = cur ? normalizeCurrency(cur, 'INR') === 'USD' : isUsdWorkspace();
  return { invoice: usd ? 'Invoice' : 'Tax Invoice', quote: 'Quotation', credit_note: 'Credit Note' }[t] || (usd ? 'Invoice' : 'Tax Invoice');
}

export const Calc = {
  lineTotal(item) {
    const q = Math.max(0, Number(item.quantity) || 0);
    const r = Math.max(0, Number(item.rate) || 0);
    const d = Math.max(0, Math.min(100, Number(item.discount) || 0));
    return q * r * (1 - d / 100);
  },
  paidForInvoice(invId) {
    return state.data.payments
      .filter((p) => p.invoiceId === invId)
      .reduce((s, p) => s + (Math.max(0, Number(p.amount) || 0)), 0);
  },
  creditNotesForInvoice(invId) {
    return state.data.invoices.filter((x) => getDocType(x) === 'credit_note' && x.refInvoiceId === invId);
  },
  convert(amount, fromCur, toCur, snapRate) {
    return FX.convert(amount, fromCur, toCur, snapRate);
  },
  rawInvoiceTotal(inv) {
    const items = inv.items || [];
    const subtotal = items.reduce((s, it) => s + this.lineTotal(it), 0);
    const rawDisc = Math.max(0, Number(inv.discountValue) || 0);
    const discountAmount = inv.discountMode === 'percent'
      ? Math.min(subtotal, (subtotal * Math.min(100, rawDisc)) / 100)
      : Math.min(subtotal, rawDisc);
    const taxable = Math.max(0, subtotal - discountAmount);
    const mode = inv.taxMode || 'cgst_sgst';
    const noTaxMode = mode === 'none' || mode === 'export_lut';
    const defaultRate = Math.max(0, Math.min(100, Number(inv.taxRate) || 0));
    let cgst = 0, sgst = 0, igst = 0, salesTax = 0;
    const rateSet = new Set();
    const hsnMap = new Map();
    items.forEach((it) => {
      const lt = this.lineTotal(it);
      const lineTaxable = subtotal > 0 ? Math.max(0, lt - discountAmount * (lt / subtotal)) : 0;
      const hasCustomRate = it.taxRate !== '' && it.taxRate != null && Number.isFinite(Number(it.taxRate));
      const itemRate = noTaxMode ? 0 : (hasCustomRate ? Math.max(0, Math.min(100, Number(it.taxRate))) : defaultRate);
      if (!noTaxMode) rateSet.add(itemRate);
      let lCgst = 0, lSgst = 0, lIgst = 0, lSales = 0;
      if (mode === 'cgst_sgst') {
        lCgst = (lineTaxable * (itemRate / 2)) / 100;
        lSgst = lCgst;
      } else if (mode === 'igst') {
        lIgst = (lineTaxable * itemRate) / 100;
      } else if (mode === 'sales_tax') {
        lSales = (lineTaxable * itemRate) / 100;
      }
      cgst += lCgst;
      sgst += lSgst;
      igst += lIgst;
      salesTax += lSales;
      const hsn = String(it.hsn || '').trim() || '—';
      const key = hsn + '|' + itemRate;
      if (!hsnMap.has(key)) hsnMap.set(key, { hsn, rate: itemRate, taxable: 0, cgst: 0, sgst: 0, igst: 0, salesTax: 0, totalTax: 0 });
      const bucket = hsnMap.get(key);
      bucket.taxable += lineTaxable;
      bucket.cgst += lCgst;
      bucket.sgst += lSgst;
      bucket.igst += lIgst;
      bucket.salesTax += lSales;
      bucket.totalTax += lCgst + lSgst + lIgst + lSales;
    });
    const isUsd = normalizeCurrency(inv.currency, 'INR') === 'USD';
    const shippingCharge = isUsd ? Math.max(0, Number(inv.shippingCharge) || 0) : 0;
    const taxTotal = cgst + sgst + igst + salesTax;
    const rawTotal = taxable + taxTotal + shippingCharge;
    const roundOff = inv.autoRoundOff ? (Math.round(rawTotal) - rawTotal) : 0;
    const grandTotal = rawTotal + roundOff;
    const tdsRate = Math.max(0, Math.min(50, Number(inv.tdsRate) || 0));
    const tdsAmount = inv.tdsEnabled && tdsRate > 0 ? (taxable * tdsRate) / 100 : 0;
    const netPayable = Math.max(0, grandTotal - tdsAmount);
    const hasMixedRates = !noTaxMode && (rateSet.size > 1 || (rateSet.size === 1 && !rateSet.has(defaultRate)));
    return {
      subtotal, discountAmount, taxable, cgst, sgst, igst, salesTax, shippingCharge, taxTotal,
      rawTotal, roundOff, grandTotal, tdsRate, tdsAmount, netPayable,
      hsnSummary: Array.from(hsnMap.values()),
      hasMixedRates,
    };
  },
  invoice(inv) {
    const base = this.rawInvoiceTotal(inv);
    const docType = getDocType(inv);
    const creditNotes = docType === 'invoice' ? this.creditNotesForInvoice(inv.id) : [];
    const creditedAmount = creditNotes.reduce((s, cn) => s + this.rawInvoiceTotal(cn).grandTotal, 0);
    const recordedPaid = docType === 'invoice' ? this.paidForInvoice(inv.id) : 0;
    const effectiveDue = docType === 'invoice' ? Math.max(0, base.netPayable - creditedAmount) : 0;
    const paidAmount = docType === 'invoice'
      ? (inv.manualStatus === 'paid' ? Math.max(effectiveDue, recordedPaid) : recordedPaid)
      : 0;
    const balance = docType === 'invoice' ? Math.max(0, effectiveDue - paidAmount) : 0;
    return Object.assign(base, { creditedAmount, creditNotes, paidAmount, recordedPaid, effectiveDue, balance });
  },
  status(inv) {
    const docType = getDocType(inv);
    if (docType === 'quote') return inv.quoteStatus === 'converted' ? 'quote_converted' : 'quote_open';
    if (docType === 'credit_note') return 'credit_note';
    const t = this.invoice(inv);
    if (t.creditedAmount > 0 && t.netPayable > 0 && t.creditedAmount >= t.netPayable - 0.009) return 'credited';
    if (inv.manualStatus === 'paid') return 'paid';
    if (t.effectiveDue > 0 && t.balance <= 0.009) return 'paid';
    if (inv.manualStatus === 'unpaid' && t.recordedPaid <= 0) {
      if (inv.dueDate && inv.dueDate < Utils.today()) return 'overdue';
      return 'unpaid';
    }
    if (t.recordedPaid > 0 && t.balance > 0.009) return 'partial';
    if (inv.dueDate && inv.dueDate < Utils.today() && t.balance > 0.009) return 'overdue';
    return 'unpaid';
  },
  statusLabel(st) {
    return {
      paid: 'Paid', partial: 'Partially Paid', overdue: 'Overdue', unpaid: 'Unpaid',
      quote_open: 'Quote', quote_converted: 'Converted', credit_note: 'Credit Note', credited: 'Credited',
    }[st] || 'Unpaid';
  },
  statusPill(st, extraClass) {
    const cls = st === 'paid' ? 'is-paid'
      : st === 'partial' ? 'is-partial'
      : st === 'overdue' ? 'is-overdue'
      : st === 'quote_open' ? 'is-quote'
      : st === 'quote_converted' ? 'is-converted'
      : st === 'credit_note' || st === 'credited' ? 'is-credit'
      : 'is-unpaid';
    return '<span class="status-pill ' + cls + (extraClass ? ' ' + extraClass : '') + '">' + this.statusLabel(st) + '</span>';
  },
  upiUri(qr, fallbackName, amount, invNum) {
    const pa = (qr && qr.upiId ? qr.upiId : '').trim();
    if (!pa) return '';
    const pn = (qr.payeeName || fallbackName || pa).trim();
    const am = Math.max(0, Number.isFinite(Number(amount)) ? Number(amount) : 0).toFixed(2);
    const parts = ['pa=' + encodeURIComponent(pa), 'pn=' + encodeURIComponent(pn), 'am=' + am, 'cu=INR'];
    if (invNum && invNum.trim()) parts.push('tn=' + encodeURIComponent(invNum.trim()));
    return 'upi://pay?' + parts.join('&');
  },
  qrBoxSize(size) {
    const s = Math.max(80, Math.min(190, Number(size) || 112));
    return { w: s + 22, h: s + 52 };
  },
  snapQr(zone, size, inv) {
    const d = this.qrBoxSize(size);
    const dims = getSheetDims(inv);
    if (zone === 'bottom-right') return { x: dims.w - 52 - d.w, y: dims.h - 48 - d.h };
    if (zone === 'summary') return { x: 52, y: Math.min(690, dims.h - 48 - d.h) };
    return { x: 52, y: dims.h - 48 - d.h };
  },
  clampQr(x, y, size, inv) {
    const d = this.qrBoxSize(size);
    const dims = getSheetDims(inv);
    return {
      x: Math.round(Math.max(16, Math.min(dims.w - d.w - 16, x))),
      y: Math.round(Math.max(16, Math.min(dims.h - d.h - 16, y))),
    };
  },
  nextDocNumber(docType) {
    const t = docType || 'invoice';
    const prefix = t === 'quote' ? 'QT-' : t === 'credit_note' ? 'CN-' : (state.data.settings.prefix || 'INV-');
    let max = 0;
    state.data.invoices.forEach((inv) => {
      if (getDocType(inv) !== t) return;
      const m = String(inv.invoiceNumber || '').match(/(\d+)\s*$/);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return prefix + String(max + 1).padStart(3, '0');
  },
  nextInvoiceNumber() {
    return this.nextDocNumber('invoice');
  },
};

export function logActivity(type, invoiceId, title, meta, amount) {
  state.data.activity.unshift({
    id: Utils.uid(), type, invoiceId, title, meta, amount, currency: getWorkspaceCurrency(), date: Utils.today(),
  });
  if (state.data.activity.length > 30) state.data.activity.length = 30;
}

export function computeOverviewStats(invoices, baseCurOverride) {
  const baseCur = normalizeCurrency(baseCurOverride || getBaseCurrency(), 'INR');
  let totalRev = 0, received = 0, outstanding = 0, overdueAmt = 0, paidCount = 0;
  let taxable = 0, cgst = 0, sgst = 0, igst = 0, salesTax = 0, exportZeroRated = 0, tdsTotal = 0;
  let partialCount = 0, unpaidCount = 0, overdueCount = 0, invCount = 0;
  let quoteCount = 0, creditCount = 0, creditTotal = 0;
  const byCurrency = {
    INR: { count: 0, billed: 0, received: 0, outstanding: 0 },
    USD: { count: 0, billed: 0, received: 0, outstanding: 0 },
  };
  const hsnMap = new Map();
  invoices.forEach((inv) => {
    const dt = getDocType(inv);
    const t = Calc.invoice(inv);
    const invCur = normalizeCurrency(inv.currency, 'INR');
    const conv = (v) => FX.convert(v, invCur, baseCur, inv.fxRate);
    if (dt === 'quote') { quoteCount++; return; }
    const sign = dt === 'credit_note' ? -1 : 1;
    byCurrency[invCur].billed += sign * t.grandTotal;
    taxable += sign * conv(t.taxable);
    cgst += sign * conv(t.cgst);
    sgst += sign * conv(t.sgst);
    igst += sign * conv(t.igst);
    salesTax += sign * conv(t.salesTax);
    if (inv.taxMode === 'export_lut') exportZeroRated += sign * conv(t.taxable);
    totalRev += sign * conv(t.grandTotal);
    t.hsnSummary.forEach((row) => {
      const key = row.hsn + '|' + row.rate;
      if (!hsnMap.has(key)) hsnMap.set(key, { hsn: row.hsn, rate: row.rate, taxable: 0, cgst: 0, sgst: 0, igst: 0, salesTax: 0, totalTax: 0 });
      const b = hsnMap.get(key);
      b.taxable += sign * conv(row.taxable);
      b.cgst += sign * conv(row.cgst);
      b.sgst += sign * conv(row.sgst);
      b.igst += sign * conv(row.igst);
      b.salesTax += sign * conv(row.salesTax);
      b.totalTax += sign * conv(row.totalTax);
    });
    if (dt === 'credit_note') {
      creditCount++;
      creditTotal += conv(t.grandTotal);
      return;
    }
    invCount++;
    byCurrency[invCur].count++;
    byCurrency[invCur].received += t.paidAmount;
    byCurrency[invCur].outstanding += t.balance;
    tdsTotal += conv(t.tdsAmount);
    received += conv(t.paidAmount);
    outstanding += conv(t.balance);
    const st = Calc.status(inv);
    if (st === 'paid' || st === 'credited') paidCount++;
    else if (st === 'partial') partialCount++;
    else if (st === 'overdue') { overdueCount++; overdueAmt += conv(t.balance); }
    else unpaidCount++;
  });
  return {
    baseCurrency: baseCur, byCurrency,
    totalRev, received, outstanding, overdueAmt, paidCount, partialCount, unpaidCount, overdueCount,
    taxable, cgst, sgst, igst, salesTax, exportZeroRated, tdsTotal, quoteCount, creditCount, creditTotal,
    count: invCount,
    hsnSummary: Array.from(hsnMap.values()).filter((r) => Math.abs(r.taxable) > 0.005 || Math.abs(r.totalTax) > 0.005),
  };
}
