import { normalizeCurrency } from '../../core/constants.js';
import { isUsdWorkspace, getBaseCurrency, applyCurrencyModeUi, syncBaseCurrencyToggles } from '../../core/currency.js';
import { state } from '../../core/state.js';
import { Utils } from '../../core/utils.js';
import { FX } from '../../core/storage.js';
import { Calc, getDocType, getDocTypeLabel, computeOverviewStats } from '../../core/calc.js';
import { UI, statCardHtml } from '../../core/ui.js';
import { renderBarChart, buildMonthlySeries } from '../../core/charts.js';

export const Reports = {
  filteredInvoices() {
    const f = state.repFilter;
    return state.data.invoices.filter((inv) => Utils.dateInRange(inv.issueDate || '', f.range, f.from, f.to));
  },
  render() {
    applyCurrencyModeUi();
    const usd = isUsdWorkspace();
    const invs = this.filteredInvoices();
    const baseCur = getBaseCurrency();
    syncBaseCurrencyToggles();
    const st = computeOverviewStats(invs, baseCur);
    const gstTotal = st.cgst + st.sgst + st.igst;
    const totalTax = usd ? st.salesTax : (gstTotal + st.salesTax);

    const prBiz = document.getElementById('print-rep-biz');
    const prRange = document.getElementById('print-rep-range');
    const prDate = document.getElementById('print-rep-date');
    if (prBiz) prBiz.textContent = state.data.settings.companyName || 'InvoiceMafia';
    if (prRange) prRange.textContent = 'Period: ' + Utils.rangeLabel(state.repFilter.range, state.repFilter.from, state.repFilter.to) + ' · Base: ' + baseCur;
    if (prDate) prDate.textContent = 'Generated: ' + Utils.fmtDate(Utils.today());

    document.getElementById('rep-stats').innerHTML =
      statCardHtml('Total Billed (' + baseCur + ')', Utils.money(st.totalRev, baseCur), st.count + ' invoices', false) +
      statCardHtml('Collected', Utils.money(st.received, baseCur), st.paidCount + ' paid in full', true) +
      statCardHtml('Outstanding', Utils.money(st.outstanding, baseCur), st.overdueCount + ' overdue (' + Utils.money(st.overdueAmt, baseCur) + ')', false) +
      statCardHtml(usd ? 'Sales Tax Collected' : 'Total GST Collected', Utils.money(totalTax, baseCur), usd ? 'US Sales Tax' : 'CGST + SGST + IGST', false);

    renderBarChart(document.getElementById('rep-chart'), buildMonthlySeries(invs, 6, baseCur));

    const total = Math.max(1, st.count);
    document.getElementById('rep-breakdown').innerHTML =
      '<div class="stack-bar" style="margin-bottom:16px">' +
        '<div class="stack-seg-paid" style="width:' + ((st.paidCount / total) * 100) + '%"></div>' +
        '<div class="stack-seg-partial" style="width:' + ((st.partialCount / total) * 100) + '%"></div>' +
        '<div class="stack-seg-overdue" style="width:' + ((st.overdueCount / total) * 100) + '%"></div>' +
      '</div>' +
      '<div class="rep-breakdown-grid">' +
        '<div style="display:flex;justify-content:space-between;padding:8px 10px;border:1px solid var(--grey);border-radius:var(--r-md)"><span style="display:inline-flex;align-items:center;gap:6px"><span style="width:8px;height:8px;border-radius:2px;background:#14A44A"></span>Paid</span><strong class="mono">' + st.paidCount + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;padding:8px 10px;border:1px solid var(--grey);border-radius:var(--r-md)"><span style="display:inline-flex;align-items:center;gap:6px"><span style="width:8px;height:8px;border-radius:2px;background:#CDEBDD"></span>Partial</span><strong class="mono">' + st.partialCount + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;padding:8px 10px;border:1px solid var(--grey);border-radius:var(--r-md)"><span style="display:inline-flex;align-items:center;gap:6px"><span style="width:8px;height:8px;border-radius:2px;background:#222222"></span>Overdue</span><strong class="mono">' + st.overdueCount + '</strong></div>' +
        '<div style="display:flex;justify-content:space-between;padding:8px 10px;border:1px solid var(--grey);border-radius:var(--r-md)"><span style="display:inline-flex;align-items:center;gap:6px"><span style="width:8px;height:8px;border-radius:2px;background:#E5E5E5"></span>Unpaid</span><strong class="mono">' + st.unpaidCount + '</strong></div>' +
      '</div>';

    const taxHeading = document.getElementById('rep-tax-heading');
    const taxDesc = document.getElementById('rep-tax-desc');
    if (taxHeading) taxHeading.textContent = usd ? 'Sales Tax Summary' : 'GST Summary';
    if (taxDesc) taxDesc.textContent = usd
      ? 'Estimated from locally entered US invoice data. Verify with your CPA before filing.'
      : 'Estimated from locally entered invoice data. Verify with your CA before filing.';

    document.getElementById('rep-gst-tbody').innerHTML = usd
      ? ('<tr><td>Taxable Value (Net)</td><td class="right mono">' + Utils.esc(Utils.money(st.taxable, baseCur)) + '</td></tr>' +
         '<tr><td>US Sales Tax</td><td class="right mono">' + Utils.esc(Utils.money(st.salesTax, baseCur)) + '</td></tr>' +
         (st.creditCount ? '<tr><td class="text-muted">Credit Notes Adjusted (' + st.creditCount + ')</td><td class="right mono">-' + Utils.esc(Utils.money(st.creditTotal, baseCur)) + '</td></tr>' : '') +
         '<tr><td class="fw-700">Net Tax Total (' + baseCur + ')</td><td class="right mono fw-700 text-green">' + Utils.esc(Utils.money(st.salesTax, baseCur)) + '</td></tr>')
      : ('<tr><td>Taxable Value (Net)</td><td class="right mono">' + Utils.esc(Utils.money(st.taxable, baseCur)) + '</td></tr>' +
         '<tr><td>CGST (India)</td><td class="right mono">' + Utils.esc(Utils.money(st.cgst, baseCur)) + '</td></tr>' +
         '<tr><td>SGST (India)</td><td class="right mono">' + Utils.esc(Utils.money(st.sgst, baseCur)) + '</td></tr>' +
         '<tr><td>IGST (India)</td><td class="right mono">' + Utils.esc(Utils.money(st.igst, baseCur)) + '</td></tr>' +
         (st.creditCount ? '<tr><td class="text-muted">Credit Notes Adjusted (' + st.creditCount + ')</td><td class="right mono">-' + Utils.esc(Utils.money(st.creditTotal, baseCur)) + '</td></tr>' : '') +
         (st.tdsTotal > 0 ? '<tr><td class="text-muted">TDS Deducted</td><td class="right mono">' + Utils.esc(Utils.money(st.tdsTotal, baseCur)) + '</td></tr>' : '') +
         '<tr><td class="fw-700">Net Tax Total (' + baseCur + ')</td><td class="right mono fw-700 text-green">' + Utils.esc(Utils.money(gstTotal, baseCur)) + '</td></tr>');

    const hsnTbody = document.getElementById('rep-hsn-tbody');
    if (hsnTbody) {
      const hsnWrap = hsnTbody.closest('.table-wrap');
      if (hsnWrap) hsnWrap.classList.toggle('is-empty', !st.hsnSummary.length);
      hsnTbody.innerHTML = st.hsnSummary.length
        ? st.hsnSummary.map((h) =>
            '<tr><td class="mono fw-600">' + Utils.esc(h.hsn) + '</td>' +
            '<td class="right mono">' + h.rate + '%</td>' +
            '<td class="right mono">' + Utils.esc(Utils.money(h.taxable, baseCur)) + '</td>' +
            '<td class="right mono">' + Utils.esc(Utils.money(h.cgst, baseCur)) + '</td>' +
            '<td class="right mono">' + Utils.esc(Utils.money(h.sgst, baseCur)) + '</td>' +
            '<td class="right mono">' + Utils.esc(Utils.money(h.igst, baseCur)) + '</td>' +
            '<td class="right mono fw-600 text-green">' + Utils.esc(Utils.money(h.totalTax, baseCur)) + '</td></tr>'
          ).join('')
        : '<tr><td colspan="7" class="text-subtle" style="text-align:center;padding:24px 16px">No taxable documents in this date range.</td></tr>';
    }

    const custMap = {};
    invs.forEach((inv) => {
      const dt = getDocType(inv);
      if (dt === 'quote') return;
      const key = inv.clientName || 'Walk-in Client';
      if (!custMap[key]) custMap[key] = { name: key, billed: 0, balance: 0 };
      const t = Calc.invoice(inv);
      const conv = (v) => FX.convert(v, inv.currency, baseCur, inv.fxRate);
      custMap[key].billed += (dt === 'credit_note' ? -1 : 1) * conv(t.grandTotal);
      if (dt === 'invoice') custMap[key].balance += conv(t.balance);
    });
    const custList = Object.values(custMap).sort((a, b) => b.billed - a.billed);
    const repCustTbody = document.getElementById('rep-cust-tbody');
    const repCustWrap = repCustTbody.closest('.table-wrap');
    if (repCustWrap) repCustWrap.classList.toggle('is-empty', !custList.length);
    repCustTbody.innerHTML = custList.length
      ? custList.map((c) => '<tr><td class="fw-500">' + Utils.esc(c.name) + '</td><td class="right mono">' + Utils.esc(Utils.money(c.billed, baseCur)) + '</td><td class="right mono fw-600">' + Utils.esc(Utils.money(c.balance, baseCur)) + '</td></tr>').join('')
      : '<tr><td colspan="3" class="text-subtle" style="text-align:center;padding:24px 16px">No invoices in this date range.</td></tr>';
  },
  exportCsv() {
    const baseCur = getBaseCurrency();
    const usdMode = isUsdWorkspace();
    const invs = this.filteredInvoices().filter((inv) => getDocType(inv) !== 'quote');
    const headers = usdMode
      ? 'Type,Invoice #,Customer,Date,Currency,FX Rate,Native Total,Base Total (' + baseCur + '),Sales Tax,Paid,Balance'
      : 'Type,Invoice #,Customer,Date,Currency,FX Rate,Native Total,Base Total (' + baseCur + '),CGST,SGST,IGST,Sales Tax,Paid,Balance';
    const rows = invs.map((inv) => {
      const dt = getDocType(inv);
      const sign = dt === 'credit_note' ? -1 : 1;
      const t = Calc.invoice(inv);
      const cur = normalizeCurrency(inv.currency, 'INR');
      const snap = Number(inv.fxRate) || FX.rate();
      const conv = (v) => FX.convert(v, cur, baseCur, snap);
      const cols = usdMode
        ? [getDocTypeLabel(dt, cur), inv.invoiceNumber, inv.clientName, inv.issueDate, cur, snap.toFixed(2), (sign * t.grandTotal).toFixed(2), (sign * conv(t.grandTotal)).toFixed(2), (sign * conv(t.salesTax)).toFixed(2), conv(t.paidAmount).toFixed(2), conv(t.balance).toFixed(2)]
        : [getDocTypeLabel(dt, cur), inv.invoiceNumber, inv.clientName, inv.issueDate, cur, snap.toFixed(2), (sign * t.grandTotal).toFixed(2), (sign * conv(t.grandTotal)).toFixed(2), (sign * conv(t.cgst)).toFixed(2), (sign * conv(t.sgst)).toFixed(2), (sign * conv(t.igst)).toFixed(2), (sign * conv(t.salesTax)).toFixed(2), conv(t.paidAmount).toFixed(2), conv(t.balance).toFixed(2)];
      return cols.map(Utils.csvCell).join(',');
    });
    Utils.downloadText('invoicemafia-report-' + Utils.today() + '.csv', [headers, ...rows].join('\n'), 'text/csv;charset=utf-8');
    UI.toast('Report CSV exported (' + baseCur + ')');
  },
  exportGstr1Csv() {
    const invs = this.filteredInvoices().filter((inv) => getDocType(inv) !== 'quote');
    const headers = ['Document Type', 'Invoice Number', 'Invoice Date', 'Customer Name', 'Customer GSTIN', 'Place of Supply', 'Reverse Charge', 'Orig Currency', 'FX Rate (1 USD→INR)', 'LUT Ref', 'HSN/SAC Summary', 'Taxable Value (INR)', 'CGST (INR)', 'SGST (INR)', 'IGST (INR)', 'Total Tax (INR)', 'Round Off (INR)', 'TDS (INR)', 'Invoice Total (INR)', 'Credit Note Ref', 'Status'];
    const rows = invs.map((inv) => {
      const dt = getDocType(inv);
      const sign = dt === 'credit_note' ? -1 : 1;
      const t = Calc.invoice(inv);
      const cur = normalizeCurrency(inv.currency, 'INR');
      const snap = Number(inv.fxRate) || FX.rate();
      const toInr = (v) => FX.convert(v, cur, 'INR', snap);
      const hsnList = t.hsnSummary.map((h) => h.hsn + '@' + h.rate + '%').join('; ');
      return [
        getDocTypeLabel(dt), inv.invoiceNumber, inv.issueDate, inv.clientName, inv.clientGstin || '', inv.placeOfSupply || '',
        inv.reverseCharge ? 'Y' : 'N', cur, snap.toFixed(2), inv.lutNumber || '', hsnList,
        (sign * toInr(t.taxable)).toFixed(2), (sign * toInr(t.cgst)).toFixed(2), (sign * toInr(t.sgst)).toFixed(2), (sign * toInr(t.igst)).toFixed(2),
        (sign * toInr(t.taxTotal)).toFixed(2), (sign * toInr(t.roundOff)).toFixed(2), (dt === 'invoice' ? toInr(t.tdsAmount) : 0).toFixed(2),
        (sign * toInr(t.grandTotal)).toFixed(2), inv.refInvoiceNumber || '', Calc.statusLabel(Calc.status(inv)),
      ].map(Utils.csvCell).join(',');
    });
    Utils.downloadText('invoicemafia-gstr1-' + Utils.today() + '.csv', [headers.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
    UI.toast('GSTR-1 CSV exported in INR (' + invs.length + ' records)');
  },
  exportUsdTaxCsv() {
    const invs = this.filteredInvoices().filter((inv) => getDocType(inv) !== 'quote' && normalizeCurrency(inv.currency, 'INR') === 'USD');
    const headers = ['Document Type', 'Invoice Number', 'PO Number', 'Terms', 'Invoice Date', 'Customer Name', 'EIN / Tax ID', 'Tax Exempt', 'Resale Cert #', 'Tax Mode', 'Tax Jurisdiction', 'Subtotal (USD)', 'Discount (USD)', 'Taxable Subtotal (USD)', 'Sales Tax (USD)', 'Shipping (USD)', 'Shipping Method', 'Grand Total (USD)', 'Paid (USD)', 'Balance (USD)', 'Status'];
    const rows = invs.map((inv) => {
      const dt = getDocType(inv);
      const sign = dt === 'credit_note' ? -1 : 1;
      const t = Calc.invoice(inv);
      return [
        getDocTypeLabel(dt, 'USD'), inv.invoiceNumber, inv.poNumber || '', inv.paymentTerms || '', inv.issueDate, inv.clientName, inv.clientGstin || '',
        inv.taxExempt ? 'Yes' : 'No', inv.resaleCert || '', inv.taxMode || 'none', inv.taxLabel || '',
        (sign * t.subtotal).toFixed(2), (sign * t.discountAmount).toFixed(2), (sign * t.taxable).toFixed(2), (sign * t.salesTax).toFixed(2), (sign * t.shippingCharge).toFixed(2), inv.shippingMethod || '', (sign * t.grandTotal).toFixed(2),
        t.paidAmount.toFixed(2), t.balance.toFixed(2), Calc.statusLabel(Calc.status(inv)),
      ].map(Utils.csvCell).join(',');
    });
    Utils.downloadText('invoicemafia-us-sales-tax-' + Utils.today() + '.csv', [headers.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
    UI.toast('US Sales Tax CSV downloaded (' + invs.length + ' records)');
  },
};


export function initReportsEvents() {
  // Reports events
  document.getElementById('rep-range-filter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-range]');
    if (!b) return;
    state.repFilter.range = b.getAttribute('data-range');
    document.querySelectorAll('#rep-range-filter .seg-btn').forEach((x) => x.classList.toggle('is-active', x === b));
    document.getElementById('rep-custom-dates').hidden = state.repFilter.range !== 'custom';
    Reports.render();
  });
  document.getElementById('rep-from').addEventListener('change', (e) => { state.repFilter.from = e.target.value; Reports.render(); });
  document.getElementById('rep-to').addEventListener('change', (e) => { state.repFilter.to = e.target.value; Reports.render(); });
  document.getElementById('btn-report-gstr1').addEventListener('click', () => Reports.exportGstr1Csv());
  const repUsdBtn = document.getElementById('btn-report-usd-csv');
  if (repUsdBtn) repUsdBtn.addEventListener('click', () => Reports.exportUsdTaxCsv());
  document.getElementById('btn-report-csv').addEventListener('click', () => Reports.exportCsv());
  document.getElementById('btn-report-print').addEventListener('click', () => {
    document.body.classList.add('printing-report');
    window.print();
    setTimeout(() => document.body.classList.remove('printing-report'), 300);
  });
}
