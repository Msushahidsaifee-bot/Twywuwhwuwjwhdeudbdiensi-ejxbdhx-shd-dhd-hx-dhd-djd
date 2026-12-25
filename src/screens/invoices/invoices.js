import { normalizeCurrency, TEMPLATE_CATEGORIES } from '../../core/constants.js';
import { getBaseCurrency, isUsdWorkspace, getCategoryLabel, getInvoiceCategory } from '../../core/currency.js';
import { state } from '../../core/state.js';
import { Utils, iconSvg } from '../../core/utils.js';
import { Storage, FX } from '../../core/storage.js';
import { Calc, getDocType, getDocTypeLabel, logActivity } from '../../core/calc.js';
import { UI } from '../../core/ui.js';
import { Share } from '../../core/share.js';
import { Router, createNewInvoice } from '../../core/router.js';
import { Editor } from '../editor/editor.js';
import { Payments } from '../payments/payments.js';

export const Invoices = {
  getFiltered() {
    const f = state.invFilter;
    const q = f.search.trim().toLowerCase();
    let list = state.data.invoices.filter((inv) => {
      const dt = getDocType(inv);
      const cat = getInvoiceCategory(inv);
      if (q) {
        const catLabel = getCategoryLabel(cat).toLowerCase();
        const match = (inv.invoiceNumber || '').toLowerCase().includes(q) || (inv.clientName || '').toLowerCase().includes(q) || (inv.clientCompany || '').toLowerCase().includes(q) || (inv.clientGstin || '').toLowerCase().includes(q) || (inv.refInvoiceNumber || '').toLowerCase().includes(q) || catLabel.includes(q);
        if (!match) return false;
      }
      if (f.docType === 'recurring') {
        if (!(dt === 'invoice' && inv.recurring && inv.recurring.enabled)) return false;
      } else if (f.docType && f.docType !== 'all' && dt !== f.docType) {
        return false;
      }
      if (f.status !== 'all' && Calc.status(inv) !== f.status) return false;
      if (f.category !== 'all' && cat !== f.category) return false;
      if (!Utils.dateInRange(inv.issueDate || '', f.dateRange)) return false;
      return true;
    });
    const baseCur = getBaseCurrency();
    list.sort((a, b) => {
      if (f.sort === 'date_asc') return String(a.issueDate || '').localeCompare(String(b.issueDate || ''));
      if (f.sort === 'amount_desc') return FX.convert(Calc.invoice(b).grandTotal, b.currency, baseCur, b.fxRate) - FX.convert(Calc.invoice(a).grandTotal, a.currency, baseCur, a.fxRate);
      if (f.sort === 'amount_asc') return FX.convert(Calc.invoice(a).grandTotal, a.currency, baseCur, a.fxRate) - FX.convert(Calc.invoice(b).grandTotal, b.currency, baseCur, b.fxRate);
      if (f.sort === 'category_asc') return getCategoryLabel(getInvoiceCategory(a)).localeCompare(getCategoryLabel(getInvoiceCategory(b))) || String(b.issueDate || '').localeCompare(String(a.issueDate || ''));
      return String(b.issueDate || '').localeCompare(String(a.issueDate || ''));
    });
    return list;
  },
  syncBulkBar() {
    const validIds = new Set(state.data.invoices.map((i) => i.id));
    state.invSelected = state.invSelected.filter((id) => validIds.has(id));
    const bar = document.getElementById('inv-bulk-bar');
    const cnt = document.getElementById('inv-bulk-count');
    if (bar) bar.hidden = state.invSelected.length === 0;
    if (cnt) cnt.textContent = state.invSelected.length + ' selected';
    const allBox = document.getElementById('inv-select-all');
    if (allBox) {
      const vis = this.getFiltered();
      allBox.checked = vis.length > 0 && vis.every((inv) => state.invSelected.includes(inv.id));
    }
  },
  render() {
    const list = this.getFiltered();
    document.getElementById('inv-count-label').textContent = '(' + list.length + ')';
    const tbody = document.getElementById('inv-table-tbody');
    const tableWrap = tbody.closest('.table-wrap');
    if (tableWrap) tableWrap.classList.toggle('is-empty', !list.length);
    if (!list.length) {
      tbody.innerHTML =
        '<tr><td colspan="10"><div class="empty-state">' +
        '<div class="empty-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div>' +
        '<div class="empty-title">No invoices found</div>' +
        '<div class="empty-desc">Create your first invoice or clear your active search and date filters.</div>' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="create-invoice">Create New Invoice</button>' +
        '</div></td></tr>';
      this.syncBulkBar();
      return;
    }

    const baseCur = getBaseCurrency();
    const renderRow = (inv) => {
      const dt = getDocType(inv);
      const t = Calc.invoice(inv);
      const st = Calc.status(inv);
      const checked = state.invSelected.includes(inv.id);
      const catLabel = getCategoryLabel(getInvoiceCategory(inv));
      const badges = (dt === 'quote' ? '<span class="doc-tag">Quote</span>' : dt === 'credit_note' ? '<span class="doc-tag is-cn">CN</span>' : '') +
        (dt === 'invoice' && inv.recurring && inv.recurring.enabled ? '<span class="doc-tag is-rec">' + Utils.esc((inv.recurring.frequency || 'monthly').slice(0, 1).toUpperCase()) + '</span>' : '');
      const statusCls = st === 'paid' ? 'is-paid' : st === 'partial' ? 'is-partial' : st === 'overdue' ? 'is-overdue' : st === 'quote_open' ? 'is-quote' : st === 'quote_converted' ? 'is-converted' : (st === 'credit_note' || st === 'credited') ? 'is-credit' : 'is-unpaid';
      const statusHtml = dt === 'invoice' && st !== 'credited'
        ? '<button type="button" class="status-pill clickable ' + statusCls + '" data-toggle-inv="' + Utils.esc(inv.id) + '" title="Toggle Paid/Unpaid">' + Calc.statusLabel(st) + '</button>'
        : Calc.statusPill(st);
      const invCur = normalizeCurrency(inv.currency, 'INR');
      const convNote = invCur !== baseCur
        ? '<div class="cur-sub-converted">≈ ' + Utils.esc(Utils.money(FX.convert(t.grandTotal, invCur, baseCur, inv.fxRate), baseCur)) + '</div>'
        : '';
      return (
        '<tr class="clickable" data-detail-inv="' + Utils.esc(inv.id) + '">' +
          '<td><input type="checkbox" class="inv-check" data-select-inv="' + Utils.esc(inv.id) + '"' + (checked ? ' checked' : '') + ' aria-label="Select ' + Utils.esc(inv.invoiceNumber) + '" /></td>' +
          '<td class="mono fw-600">' + Utils.esc(inv.invoiceNumber) + badges + (dt === 'credit_note' && inv.refInvoiceNumber ? '<div class="text-subtle" style="font-size:10.5px;font-weight:500">Ref: ' + Utils.esc(inv.refInvoiceNumber) + '</div>' : '') + '</td>' +
          '<td><div class="fw-500">' + Utils.esc(inv.clientName || '—') + '</div><div><span class="inv-cat-tag">' + Utils.esc(catLabel) + '</span></div></td>' +
          '<td class="mono text-muted">' + Utils.esc(Utils.fmtDate(inv.issueDate)) + '</td>' +
          '<td class="mono text-muted">' + Utils.esc(Utils.fmtDate(inv.dueDate)) + '</td>' +
          '<td class="right mono fw-600">' + (dt === 'credit_note' ? '-' : '') + Utils.esc(Utils.money(t.grandTotal, invCur)) + convNote + '</td>' +
          '<td class="right mono text-green">' + (dt === 'invoice' ? Utils.esc(Utils.money(t.paidAmount, invCur)) : '—') + '</td>' +
          '<td class="right mono fw-600">' + (dt === 'invoice' ? Utils.esc(Utils.money(t.balance, invCur)) : '—') + '</td>' +
          '<td class="center">' + statusHtml + '</td>' +
          '<td class="right"><div class="row-actions">' +
            '<button type="button" class="btn-icon sm" data-share-inv="' + Utils.esc(inv.id) + '" title="' + (isUsdWorkspace() ? 'Share via Email' : 'Share via WhatsApp / Email') + '" aria-label="Share">' + iconSvg('share') + '</button>' +
            '<button type="button" class="btn-icon sm" data-edit-inv="' + Utils.esc(inv.id) + '" title="Edit" aria-label="Edit">' + iconSvg('edit') + '</button>' +
            '<button type="button" class="btn-icon sm" data-dup-inv="' + Utils.esc(inv.id) + '" title="Duplicate" aria-label="Duplicate">' + iconSvg('copy') + '</button>' +
            '<button type="button" class="btn-icon sm" data-print-inv="' + Utils.esc(inv.id) + '" title="Download PDF" aria-label="Download PDF">' + iconSvg('download') + '</button>' +
            '<button type="button" class="btn-icon sm" data-del-inv="' + Utils.esc(inv.id) + '" title="Delete" aria-label="Delete">' + iconSvg('trash') + '</button>' +
          '</div></td>' +
        '</tr>'
      );
    };

    if (state.invFilter.groupByCat) {
      const grouped = new Map();
      list.forEach((inv) => {
        const cat = getInvoiceCategory(inv);
        if (!grouped.has(cat)) grouped.set(cat, []);
        grouped.get(cat).push(inv);
      });
      const orderedCats = TEMPLATE_CATEGORIES.filter((c) => c.id !== 'all' && grouped.has(c.id));
      tbody.innerHTML = orderedCats.map((cat) => {
        const items = grouped.get(cat.id);
        const totalAmt = items.reduce((sum, inv) => {
          const dt = getDocType(inv);
          if (dt === 'quote') return sum;
          return sum + (dt === 'credit_note' ? -1 : 1) * Calc.invoice(inv).grandTotal;
        }, 0);
        return (
          '<tr class="inv-cat-group-row"><td colspan="10"><div class="inv-cat-group-meta">' +
            '<span>' + Utils.esc(getCategoryLabel(cat.id)) + ' <span class="mono text-subtle" style="font-weight:500">(' + items.length + ')</span></span>' +
            '<span class="mono text-green">Net Total: ' + Utils.esc(Utils.money(totalAmt, baseCur)) + '</span>' +
          '</div></td></tr>' +
          items.map(renderRow).join('')
        );
      }).join('');
    } else {
      tbody.innerHTML = list.map(renderRow).join('');
    }
    this.syncBulkBar();
  },
  convertQuoteToInvoice(quoteId) {
    const q = state.data.invoices.find((x) => x.id === quoteId);
    if (!q || getDocType(q) !== 'quote') return;
    const copy = JSON.parse(JSON.stringify(q));
    const isUsd = normalizeCurrency(copy.currency, 'INR') === 'USD';
    copy.id = Utils.uid();
    copy.docType = 'invoice';
    copy.title = isUsd ? 'INVOICE' : 'TAX INVOICE';
    copy.invoiceNumber = Calc.nextDocNumber('invoice');
    copy.issueDate = Utils.today(0);
    copy.dueDate = Utils.today(Number(state.data.settings.termsDays) || 14);
    copy.quoteStatus = '';
    copy.manualStatus = 'auto';
    copy.convertedFromQuote = q.invoiceNumber;
    copy.qr = copy.qr || { enabled: !isUsd && state.data.settings.showQrDefault !== false, upiId: state.data.settings.upiId || '', payeeName: state.data.settings.payeeName || copy.businessName || '', size: 112, caption: 'Scan to pay via UPI', zone: 'bottom-left', x: 52, y: 900 };
    copy.qr.enabled = !isUsd && state.data.settings.showQrDefault !== false;
    copy.updatedAt = new Date().toISOString();
    q.quoteStatus = 'converted';
    q.convertedInvoiceId = copy.id;
    q.convertedInvoiceNumber = copy.invoiceNumber;
    state.data.invoices.unshift(copy);
    logActivity('invoice', copy.id, 'Quote converted to invoice', q.invoiceNumber + ' → ' + copy.invoiceNumber, Calc.invoice(copy).grandTotal);
    Storage.save();
    UI.toast('Converted ' + q.invoiceNumber + ' to ' + copy.invoiceNumber);
    state.activeInvoiceId = copy.id;
    Router.go('editor');
  },
  openCreditNoteModal(invId) {
    const src = state.data.invoices.find((x) => x.id === invId);
    if (!src || getDocType(src) !== 'invoice') return;
    const t = Calc.invoice(src);
    const isSrcUsd = normalizeCurrency(src.currency, 'INR') === 'USD';
    UI.openModal({
      title: 'Issue Credit Note for ' + src.invoiceNumber,
      size: 'sm',
      bodyHtml:
        '<div class="field"><label class="field-label">Reason for Credit Note</label><input id="cn-reason" class="input input-sm" value="Sales return / billing adjustment" /></div>' +
        '<div class="field"><label class="field-label">Amount Mode</label>' +
          '<select id="cn-mode" class="select select-sm">' +
            '<option value="full">Full Invoice Credit (' + Utils.esc(Utils.money(t.grandTotal, src.currency)) + ')</option>' +
            '<option value="partial">Custom Taxable Amount</option>' +
          '</select>' +
        '</div>' +
        '<div class="field" id="cn-amt-wrap" hidden><label class="field-label">Taxable Adjustment Amount</label><input id="cn-amt" type="number" min="0" step="any" class="input input-sm mono" value="' + t.taxable.toFixed(2) + '" /></div>' +
        '<div class="notice-box"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>Linked credit notes deduct from net revenue, ' + (isSrcUsd ? 'sales tax reports' : 'GST reports') + ', and invoice balance due without altering the original invoice.</span></div>',
      footHtml:
        '<button type="button" class="btn btn-secondary btn-sm" id="cn-cancel">Cancel</button>' +
        '<button type="button" class="btn btn-primary btn-sm" id="cn-create">Create Credit Note</button>',
    });
    document.getElementById('cn-mode').onchange = (e) => {
      document.getElementById('cn-amt-wrap').hidden = e.target.value !== 'partial';
    };
    document.getElementById('cn-cancel').onclick = () => UI.closeModal();
    document.getElementById('cn-create').onclick = () => {
      const reason = document.getElementById('cn-reason').value.trim() || 'Sales return / billing adjustment';
      const mode = document.getElementById('cn-mode').value;
      const cn = JSON.parse(JSON.stringify(src));
      cn.id = Utils.uid();
      cn.docType = 'credit_note';
      cn.title = 'CREDIT NOTE';
      cn.invoiceNumber = Calc.nextDocNumber('credit_note');
      cn.issueDate = Utils.today(0);
      cn.dueDate = Utils.today(0);
      cn.refInvoiceId = src.id;
      cn.refInvoiceNumber = src.invoiceNumber;
      cn.creditReason = reason;
      cn.manualStatus = 'auto';
      cn.recurring = { enabled: false, frequency: 'monthly', nextDate: '' };
      if (cn.qr) cn.qr.enabled = false;
      if (mode === 'partial') {
        const customAmt = Math.max(0, Number(document.getElementById('cn-amt').value) || 0);
        cn.discountValue = 0;
        cn.items = [{ id: Utils.uid(), description: reason + ' (Ref ' + src.invoiceNumber + ')', hsn: (src.items && src.items[0] && src.items[0].hsn) || '', quantity: 1, rate: customAmt, discount: 0, taxRate: '' }];
      }
      cn.updatedAt = new Date().toISOString();
      state.data.invoices.unshift(cn);
      logActivity('invoice', cn.id, 'Credit note issued', cn.invoiceNumber + ' against ' + src.invoiceNumber, Calc.rawInvoiceTotal(cn).grandTotal);
      Storage.save();
      UI.closeModal();
      UI.toast('Credit note ' + cn.invoiceNumber + ' created');
      state.activeInvoiceId = cn.id;
      Router.go('editor');
    };
  },
  openDetailModal(invId) {
    const inv = state.data.invoices.find((x) => x.id === invId);
    if (!inv) return;
    const dt = getDocType(inv);
    const isUsd = normalizeCurrency(inv.currency, 'INR') === 'USD';
    const t = Calc.invoice(inv);
    const st = Calc.status(inv);
    const pays = dt === 'invoice' ? state.data.payments.filter((p) => p.invoiceId === inv.id) : [];

    const itemsHtml = inv.items.map((it) =>
      '<tr><td>' + Utils.esc(it.description || '—') + (it.hsn ? '<div class="mono text-subtle" style="font-size:10.5px">' + (isUsd ? 'SKU: ' : 'HSN: ') + Utils.esc(it.hsn) + '</div>' : '') + '</td><td class="right mono">' + Utils.esc(it.quantity) + (it.unit ? ' ' + Utils.esc(it.unit) : '') + '</td><td class="right mono">' + Utils.esc(Utils.money(it.rate, inv.currency)) + '</td><td class="right mono fw-600">' + Utils.esc(Utils.money(Calc.lineTotal(it), inv.currency)) + '</td></tr>'
    ).join('');

    const paysHtml = pays.length
      ? pays.map((p) => '<tr><td class="mono">' + Utils.esc(Utils.fmtDate(p.date)) + '</td><td>' + Utils.esc(p.method) + '</td><td class="mono text-muted">' + Utils.esc(p.reference || '—') + '</td><td class="right mono fw-600 text-green">' + Utils.esc(Utils.money(p.amount, inv.currency)) + '</td></tr>').join('')
      : '<tr><td colspan="4" class="text-subtle" style="text-align:center;padding:16px">No recorded payments yet.</td></tr>';

    const footBtns = [];
    footBtns.push('<button type="button" class="btn btn-secondary btn-sm" id="md-share">Share</button>');
    if (dt === 'quote' && inv.quoteStatus !== 'converted') {
      footBtns.push('<button type="button" class="btn btn-mint btn-sm" id="md-convert">Convert to Invoice</button>');
    }
    if (dt === 'invoice') {
      footBtns.push('<button type="button" class="btn btn-secondary btn-sm" id="md-cn">Issue Credit Note</button>');
      footBtns.push('<button type="button" class="btn btn-secondary btn-sm" id="md-pay">Record Payment</button>');
    }
    footBtns.push('<button type="button" class="btn btn-secondary btn-sm" id="md-edit">Edit</button>');
    footBtns.push('<button type="button" class="btn btn-primary btn-sm" id="md-pdf">Download PDF</button>');

    UI.openModal({
      title: inv.invoiceNumber + ' · ' + (inv.clientName || getDocTypeLabel(dt, inv.currency)),
      size: 'wide',
      bodyHtml:
        '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:14px">' +
          '<div><div class="field-label">Customer</div><div class="fw-700" style="margin-top:2px">' + Utils.esc(inv.clientName || '—') + '</div><div class="text-muted" style="font-size:12.5px;white-space:pre-line">' + Utils.esc(inv.clientAddress || '') + '</div>' +
          (inv.poNumber ? '<div class="text-muted mono" style="font-size:11.5px;margin-top:4px">PO #: ' + Utils.esc(inv.poNumber) + '</div>' : '') +
          (inv.paymentTerms ? '<div class="text-muted mono" style="font-size:11.5px;margin-top:2px">Terms: ' + Utils.esc(inv.paymentTerms) + '</div>' : '') +
          (dt === 'credit_note' && inv.refInvoiceNumber ? '<div class="text-muted mono" style="font-size:11.5px;margin-top:4px">Ref Invoice: ' + Utils.esc(inv.refInvoiceNumber) + (inv.creditReason ? ' · ' + Utils.esc(inv.creditReason) : '') + '</div>' : '') +
          (dt === 'quote' && inv.convertedInvoiceNumber ? '<div class="text-green mono" style="font-size:11.5px;margin-top:4px">Converted to ' + Utils.esc(inv.convertedInvoiceNumber) + '</div>' : '') +
          '</div>' +
          '<div style="text-align:right">' + Calc.statusPill(st) + '<div class="mono text-muted" style="font-size:12px;margin-top:6px">Issued ' + Utils.esc(Utils.fmtDate(inv.issueDate)) + ' · ' + (dt === 'quote' ? 'Valid ' : 'Due ') + Utils.esc(Utils.fmtDate(inv.dueDate)) + '</div></div>' +
        '</div>' +
        '<div class="card" style="box-shadow:none"><div class="table-wrap"><table class="data-table"><thead><tr><th>Item</th><th class="right">Qty</th><th class="right">Rate</th><th class="right">Amount</th></tr></thead><tbody>' + itemsHtml + '</tbody></table></div></div>' +
        '<div style="display:flex;justify-content:flex-end"><div style="width:100%;max-width:290px;font-size:13px;display:flex;flex-direction:column;gap:6px">' +
          '<div style="display:flex;justify-content:space-between"><span class="text-muted">Subtotal</span><span class="mono">' + Utils.esc(Utils.money(t.subtotal, inv.currency)) + '</span></div>' +
          (t.discountAmount > 0 ? '<div style="display:flex;justify-content:space-between"><span class="text-muted">Discount</span><span class="mono">-' + Utils.esc(Utils.money(t.discountAmount, inv.currency)) + '</span></div>' : '') +
          (t.taxTotal > 0 ? '<div style="display:flex;justify-content:space-between"><span class="text-muted">' + (isUsd ? Utils.esc(inv.taxLabel || 'Sales Tax') : 'Tax') + '</span><span class="mono">' + Utils.esc(Utils.money(t.taxTotal, inv.currency)) + '</span></div>' : '') +
          (isUsd && t.shippingCharge > 0 ? '<div style="display:flex;justify-content:space-between"><span class="text-muted">Shipping' + (inv.shippingMethod ? ' (' + Utils.esc(inv.shippingMethod) + ')' : ' &amp; Handling') + '</span><span class="mono">' + Utils.esc(Utils.money(t.shippingCharge, inv.currency)) + '</span></div>' : '') +
          (!isUsd && Math.abs(t.roundOff) > 0.001 ? '<div style="display:flex;justify-content:space-between"><span class="text-muted">Round Off</span><span class="mono">' + (t.roundOff > 0 ? '+' : '') + Utils.esc(t.roundOff.toFixed(2)) + '</span></div>' : '') +
          '<div style="display:flex;justify-content:space-between;border-top:1px solid var(--grey);padding-top:6px;font-weight:600;letter-spacing:-0.015em"><span>Grand Total</span><span class="mono text-green">' + Utils.esc(Utils.money(t.grandTotal, inv.currency)) + '</span></div>' +
          (!isUsd && t.tdsAmount > 0 ? '<div style="display:flex;justify-content:space-between"><span class="text-muted">' + Utils.esc(inv.tdsLabel || 'TDS') + '</span><span class="mono">-' + Utils.esc(Utils.money(t.tdsAmount, inv.currency)) + '</span></div>' : '') +
          (t.creditedAmount > 0 ? '<div style="display:flex;justify-content:space-between"><span class="text-muted">Credit Notes Applied</span><span class="mono">-' + Utils.esc(Utils.money(t.creditedAmount, inv.currency)) + '</span></div>' : '') +
          (dt === 'invoice' ? '<div style="display:flex;justify-content:space-between"><span class="text-muted">Paid</span><span class="mono text-green">' + Utils.esc(Utils.money(t.paidAmount, inv.currency)) + '</span></div><div style="display:flex;justify-content:space-between"><span class="text-muted">Balance Due</span><span class="mono fw-600">' + Utils.esc(Utils.money(t.balance, inv.currency)) + '</span></div>' : '') +
        '</div></div>' +
        (dt === 'invoice' ? '<div><div class="field-label" style="margin-bottom:6px">Payment History</div><div class="card" style="box-shadow:none"><div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Method</th><th>Ref</th><th class="right">Amount</th></tr></thead><tbody>' + paysHtml + '</tbody></table></div></div></div>' : ''),
      footHtml: footBtns.join(''),
    });
    document.getElementById('md-share').onclick = () => { UI.closeModal(); Share.openModal(inv.id); };
    const cvBtn = document.getElementById('md-convert');
    if (cvBtn) cvBtn.onclick = () => { UI.closeModal(); this.convertQuoteToInvoice(inv.id); };
    const cnBtn = document.getElementById('md-cn');
    if (cnBtn) cnBtn.onclick = () => { UI.closeModal(); this.openCreditNoteModal(inv.id); };
    const payBtn = document.getElementById('md-pay');
    if (payBtn) payBtn.onclick = () => { UI.closeModal(); Payments.openRecordModal(inv.id); };
    document.getElementById('md-edit').onclick = () => { UI.closeModal(); state.activeInvoiceId = inv.id; Router.go('editor'); };
    document.getElementById('md-pdf').onclick = () => { UI.closeModal(); Editor.downloadPdfFor(inv.id); };
  },
  exportCsv(subset) {
    const target = Array.isArray(subset) && subset.length ? subset : state.data.invoices;
    const baseCur = getBaseCurrency();
    const usdMode = isUsdWorkspace();
    const headers = usdMode
      ? ['Type', 'Document #', 'PO #', 'Terms', 'Category', 'Customer', 'EIN / Tax ID', 'Tax Exempt', 'Issue Date', 'Due Date', 'Currency', 'FX Rate (1 USD→INR)', 'Subtotal', 'Discount', 'Taxable Value', 'Sales Tax', 'Shipping', 'Grand Total', 'Base Total (' + baseCur + ')', 'Credited', 'Paid', 'Balance', 'Ref Invoice', 'Status']
      : ['Type', 'Document #', 'PO #', 'Terms', 'E-Way Bill #', 'Category', 'Customer', 'Tax ID (GSTIN/EIN)', 'Place of Supply', 'Reverse Charge', 'Issue Date', 'Due Date', 'Currency', 'FX Rate (1 USD→INR)', 'Subtotal', 'Discount', 'Taxable Value', 'CGST', 'SGST', 'IGST', 'Sales Tax', 'Round Off', 'TDS', 'Grand Total', 'Base Total (' + baseCur + ')', 'Credited', 'Paid', 'Balance', 'Ref Invoice', 'Status'];
    const rows = target.map((inv) => {
      const t = Calc.invoice(inv);
      const cur = normalizeCurrency(inv.currency, 'INR');
      const snap = Number(inv.fxRate) || FX.rate();
      const baseTotal = FX.convert(t.grandTotal, cur, baseCur, snap);
      const cols = usdMode
        ? [
            getDocTypeLabel(getDocType(inv), cur), inv.invoiceNumber, inv.poNumber || '', inv.paymentTerms || '', getCategoryLabel(getInvoiceCategory(inv)), inv.clientName, inv.clientGstin || '', inv.taxExempt ? 'Yes' : 'No',
            inv.issueDate, inv.dueDate, cur, snap.toFixed(2),
            t.subtotal.toFixed(2), t.discountAmount.toFixed(2), t.taxable.toFixed(2), t.salesTax.toFixed(2), t.shippingCharge.toFixed(2),
            t.grandTotal.toFixed(2), baseTotal.toFixed(2), t.creditedAmount.toFixed(2), t.paidAmount.toFixed(2), t.balance.toFixed(2), inv.refInvoiceNumber || '', Calc.statusLabel(Calc.status(inv)),
          ]
        : [
            getDocTypeLabel(getDocType(inv), cur), inv.invoiceNumber, inv.poNumber || '', inv.paymentTerms || '', inv.ewayBill || '', getCategoryLabel(getInvoiceCategory(inv)), inv.clientName, inv.clientGstin || '', inv.placeOfSupply || '', inv.reverseCharge ? 'Yes' : 'No',
            inv.issueDate, inv.dueDate, cur, snap.toFixed(2),
            t.subtotal.toFixed(2), t.discountAmount.toFixed(2), t.taxable.toFixed(2),
            t.cgst.toFixed(2), t.sgst.toFixed(2), t.igst.toFixed(2), t.salesTax.toFixed(2), t.roundOff.toFixed(2), t.tdsAmount.toFixed(2),
            t.grandTotal.toFixed(2), baseTotal.toFixed(2), t.creditedAmount.toFixed(2), t.paidAmount.toFixed(2), t.balance.toFixed(2), inv.refInvoiceNumber || '', Calc.statusLabel(Calc.status(inv)),
          ];
      return cols.map(Utils.csvCell).join(',');
    });
    Utils.downloadText('invoicemafia-invoices-' + Utils.today() + '.csv', [headers.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
    UI.toast('Exported ' + target.length + ' document' + (target.length === 1 ? '' : 's') + ' to CSV');
  },
};

export function initInvoicesEvents() {
  // Screen 3: Invoices table events
  document.getElementById('btn-create-quote').addEventListener('click', () => createNewInvoice(null, { docType: 'quote' }));
  document.getElementById('inv-search').addEventListener('input', (e) => { state.invFilter.search = e.target.value; Invoices.render(); });
  document.getElementById('inv-doc-filter').addEventListener('change', (e) => { state.invFilter.docType = e.target.value; Invoices.render(); });
  document.getElementById('inv-category-filter').addEventListener('change', (e) => { state.invFilter.category = e.target.value; Invoices.render(); });
  document.getElementById('inv-date-filter').addEventListener('change', (e) => { state.invFilter.dateRange = e.target.value; Invoices.render(); });
  document.getElementById('inv-group-cat').addEventListener('click', (e) => {
    state.invFilter.groupByCat = !state.invFilter.groupByCat;
    e.currentTarget.classList.toggle('is-active', state.invFilter.groupByCat);
    e.currentTarget.setAttribute('aria-pressed', state.invFilter.groupByCat ? 'true' : 'false');
    Invoices.render();
  });
  document.getElementById('inv-sort').addEventListener('change', (e) => { state.invFilter.sort = e.target.value; Invoices.render(); });
  document.getElementById('inv-status-filter').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-status]');
    if (!btn) return;
    state.invFilter.status = btn.getAttribute('data-status');
    document.querySelectorAll('#inv-status-filter .seg-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
    Invoices.render();
  });
  document.getElementById('inv-select-all').addEventListener('change', (e) => {
    const vis = Invoices.getFiltered().map((inv) => inv.id);
    if (e.target.checked) {
      state.invSelected = Array.from(new Set(state.invSelected.concat(vis)));
    } else {
      state.invSelected = state.invSelected.filter((id) => !vis.includes(id));
    }
    Invoices.render();
  });
  document.getElementById('inv-bulk-export').addEventListener('click', () => {
    const subset = state.data.invoices.filter((inv) => state.invSelected.includes(inv.id));
    if (subset.length) Invoices.exportCsv(subset);
  });
  document.getElementById('inv-bulk-clear').addEventListener('click', () => {
    state.invSelected = [];
    Invoices.render();
  });
  document.getElementById('btn-export-inv-csv').addEventListener('click', () => Invoices.exportCsv());

  document.getElementById('inv-table-tbody').addEventListener('click', (e) => {
    const chk = e.target.closest('[data-select-inv]');
    if (chk) {
      e.stopPropagation();
      const id = chk.getAttribute('data-select-inv');
      if (chk.checked) {
        if (!state.invSelected.includes(id)) state.invSelected.push(id);
      } else {
        state.invSelected = state.invSelected.filter((x) => x !== id);
      }
      Invoices.syncBulkBar();
      return;
    }
    const toggle = e.target.closest('[data-toggle-inv]');
    if (toggle) {
      e.stopPropagation();
      const inv = state.data.invoices.find((x) => x.id === toggle.getAttribute('data-toggle-inv'));
      if (inv) {
        inv.manualStatus = Calc.status(inv) === 'paid' ? 'unpaid' : 'paid';
        logActivity('status', inv.id, 'Marked ' + (inv.manualStatus === 'paid' ? 'Paid' : 'Unpaid'), inv.invoiceNumber + ' · ' + (inv.clientName || 'Client'), 0);
        Storage.save();
        Invoices.render();
      }
      return;
    }
    const sh = e.target.closest('[data-share-inv]');
    if (sh) { e.stopPropagation(); Share.openModal(sh.getAttribute('data-share-inv')); return; }
    const edit = e.target.closest('[data-edit-inv]');
    if (edit) { e.stopPropagation(); state.activeInvoiceId = edit.getAttribute('data-edit-inv'); Router.go('editor'); return; }
    const dup = e.target.closest('[data-dup-inv]');
    if (dup) {
      e.stopPropagation();
      const src = state.data.invoices.find((x) => x.id === dup.getAttribute('data-dup-inv'));
      if (!src) return;
      const copy = JSON.parse(JSON.stringify(src));
      copy.id = Utils.uid();
      copy.invoiceNumber = Calc.nextDocNumber(getDocType(src));
      copy.issueDate = Utils.today(0);
      copy.dueDate = Utils.today(Number(state.data.settings.termsDays) || 14);
      copy.manualStatus = 'auto';
      if (getDocType(copy) === 'quote') { copy.quoteStatus = 'open'; delete copy.convertedInvoiceId; delete copy.convertedInvoiceNumber; }
      if (copy.recurring) copy.recurring.enabled = false;
      state.data.invoices.unshift(copy);
      Storage.save();
      Invoices.render();
      UI.toast('Duplicated as ' + copy.invoiceNumber);
      return;
    }
    const pr = e.target.closest('[data-print-inv]');
    if (pr) {
      e.stopPropagation();
      Editor.downloadPdfFor(pr.getAttribute('data-print-inv'));
      return;
    }
    const del = e.target.closest('[data-del-inv]');
    if (del) {
      e.stopPropagation();
      const id = del.getAttribute('data-del-inv');
      const inv = state.data.invoices.find((x) => x.id === id);
      UI.confirm('Delete Invoice', 'Permanently delete ' + (inv ? inv.invoiceNumber : 'this invoice') + ' and its payment records?', 'Delete', () => {
        state.data.invoices = state.data.invoices.filter((x) => x.id !== id);
        state.data.payments = state.data.payments.filter((p) => p.invoiceId !== id);
        Storage.save();
        Invoices.render();
        UI.toast('Invoice deleted');
      });
      return;
    }
    const row = e.target.closest('[data-detail-inv]');
    if (row) Invoices.openDetailModal(row.getAttribute('data-detail-inv'));
  });
}
