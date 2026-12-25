import { normalizeCurrency } from '../../core/constants.js';
import { getWorkspaceCurrency, isUsdWorkspace, getBaseCurrency, applyCurrencyModeUi } from '../../core/currency.js';
import { state } from '../../core/state.js';
import { Utils, iconSvg } from '../../core/utils.js';
import { Storage, FX } from '../../core/storage.js';
import { Calc, getDocType, logActivity, computeOverviewStats } from '../../core/calc.js';
import { UI, statCardHtml } from '../../core/ui.js';
import { Dashboard } from '../dashboard/dashboard.js';
import { Invoices } from '../invoices/invoices.js';
import { Editor } from '../editor/editor.js';

export const Payments = {
  render() {
    applyCurrencyModeUi();
    const baseCur = getBaseCurrency();
    const st = computeOverviewStats(state.data.invoices, baseCur);
    const totalLogged = state.data.payments.reduce((s, p) => {
      const inv = state.data.invoices.find((x) => x.id === p.invoiceId);
      const cur = inv ? normalizeCurrency(inv.currency, 'INR') : baseCur;
      return s + FX.convert(Number(p.amount) || 0, cur, baseCur, inv ? inv.fxRate : undefined);
    }, 0);
    document.getElementById('pay-stats').innerHTML =
      statCardHtml('Total Collected (' + baseCur + ')', Utils.money(totalLogged, baseCur), state.data.payments.length + ' payments recorded', true) +
      statCardHtml('Outstanding Balance', Utils.money(st.outstanding, baseCur), (st.unpaidCount + st.partialCount + st.overdueCount) + ' unpaid/partial', false) +
      statCardHtml('Transactions Logged', String(state.data.payments.length), 'Manual records', false);

    const q = (state.payFilter.search || '').trim().toLowerCase();
    const list = state.data.payments
      .filter((p) => {
        if (state.payFilter.method !== 'all' && p.method !== state.payFilter.method) return false;
        if (q) {
          const inv = state.data.invoices.find((x) => x.id === p.invoiceId);
          const hay = [inv ? inv.invoiceNumber : '', inv ? inv.clientName : '', p.reference || '', p.method || ''].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .slice()
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    const tbody = document.getElementById('pay-table-tbody');
    const tableWrap = tbody.closest('.table-wrap');
    if (tableWrap) tableWrap.classList.toggle('is-empty', !list.length);
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><div class="empty-title">No payment records</div><div class="empty-desc">Record full or partial payments manually after confirming settlement.</div><button type="button" class="btn btn-primary btn-sm" data-action="open-record-payment">Record Payment</button></div></td></tr>';
      return;
    }

    tbody.innerHTML = list.map((p) => {
      const inv = state.data.invoices.find((x) => x.id === p.invoiceId);
      return (
        '<tr>' +
          '<td class="mono text-muted">' + Utils.esc(Utils.fmtDate(p.date)) + '</td>' +
          '<td class="mono fw-600">' + (inv ? Utils.esc(inv.invoiceNumber) : '—') + '</td>' +
          '<td>' + (inv ? Utils.esc(inv.clientName || '—') : '—') + '</td>' +
          '<td><span class="status-pill is-paid">' + Utils.esc(p.method) + '</span></td>' +
          '<td class="mono text-muted">' + Utils.esc(p.reference || '—') + '</td>' +
          '<td class="right mono fw-600 text-green">' + Utils.esc(Utils.money(p.amount, inv ? inv.currency : undefined)) + '</td>' +
          '<td class="right"><button type="button" class="btn-icon sm" data-del-pay="' + Utils.esc(p.id) + '" title="Delete">' + iconSvg('trash') + '</button></td>' +
        '</tr>'
      );
    }).join('');
  },
  openRecordModal(preselectInvId) {
    if (!state.data.invoices.length) {
      UI.toast('Create an invoice first before recording a payment.');
      return;
    }
    const opts = state.data.invoices.map((inv) => {
      const t = Calc.invoice(inv);
      return '<option value="' + Utils.esc(inv.id) + '"' + (inv.id === preselectInvId ? ' selected' : '') + '>' + Utils.esc(inv.invoiceNumber) + ' — ' + Utils.esc(inv.clientName || 'Client') + ' (Bal: ' + Utils.esc(Utils.money(t.balance, inv.currency)) + ')</option>';
    }).join('');
    const initialInv = state.data.invoices.find((x) => x.id === preselectInvId) || state.data.invoices[0];
    const initT = Calc.invoice(initialInv);
    const methodOptsHtml = (inv) => {
      const usd = normalizeCurrency(inv && inv.currency, getWorkspaceCurrency()) === 'USD';
      const list = usd
        ? ['ACH Transfer', 'Wire Transfer', 'Zelle', 'Card', 'Check', 'Cash', 'Other']
        : ['UPI', 'Bank Transfer', 'Card', 'Cash', 'Other'];
      return list.map((m) => '<option value="' + m + '">' + m + '</option>').join('');
    };

    UI.openModal({
      title: 'Record Payment',
      bodyHtml:
        '<div class="field"><label class="field-label">Invoice</label><select id="rp-inv" class="select">' + opts + '</select></div>' +
        '<div class="pay-summary-strip" id="rp-summary">' +
          '<div><div class="ps-lbl">Invoice Total</div><div class="ps-val" id="rp-sum-total">' + Utils.esc(Utils.money(initT.grandTotal, initialInv.currency)) + '</div></div>' +
          '<div><div class="ps-lbl">Already Received</div><div class="ps-val green" id="rp-sum-paid">' + Utils.esc(Utils.money(initT.paidAmount, initialInv.currency)) + '</div></div>' +
          '<div><div class="ps-lbl">Remaining Balance</div><div class="ps-val" id="rp-sum-bal">' + Utils.esc(Utils.money(initT.balance, initialInv.currency)) + '</div></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="field"><label class="field-label">Payment Date</label><input id="rp-date" type="date" class="input mono" value="' + Utils.today() + '" /></div>' +
          '<div class="field"><label class="field-label">Method</label><select id="rp-method" class="select">' + methodOptsHtml(initialInv) + '</select></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="field"><label class="field-label">Amount Received *</label><input id="rp-amount" type="number" min="0.01" step="0.01" class="input mono" value="' + (initT.balance > 0 ? initT.balance.toFixed(2) : '') + '" /><div class="field-error" id="rp-amt-err" hidden></div></div>' +
          '<div class="field"><label class="field-label">Transaction Reference</label><input id="rp-ref" class="input mono" placeholder="' + (normalizeCurrency(initialInv.currency, 'INR') === 'USD' ? 'ACH Trace / Zelle / Check #' : 'UTR / UPI Ref #') + '" /></div>' +
        '</div>' +
        '<div class="notice-box"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>Partial payments are supported. Balance and invoice status update automatically.</span></div>',
      footHtml:
        '<button type="button" class="btn btn-secondary btn-sm" id="rp-cancel">Cancel</button>' +
        '<button type="button" class="btn btn-primary btn-sm" id="rp-save">Record Payment</button>',
    });

    const refreshSummary = (inv) => {
      if (!inv) return;
      const t = Calc.invoice(inv);
      const usd = normalizeCurrency(inv.currency, 'INR') === 'USD';
      document.getElementById('rp-sum-total').textContent = Utils.money(t.grandTotal, inv.currency);
      document.getElementById('rp-sum-paid').textContent = Utils.money(t.paidAmount, inv.currency);
      document.getElementById('rp-sum-bal').textContent = Utils.money(t.balance, inv.currency);
      document.getElementById('rp-method').innerHTML = methodOptsHtml(inv);
      document.getElementById('rp-ref').placeholder = usd ? 'ACH Trace / Zelle / Check #' : 'UTR / UPI Ref #';
    };

    document.getElementById('rp-inv').onchange = (e) => {
      const inv = state.data.invoices.find((x) => x.id === e.target.value);
      if (inv) {
        refreshSummary(inv);
        const b = Calc.invoice(inv).balance;
        document.getElementById('rp-amount').value = b > 0 ? b.toFixed(2) : '';
        Utils.setFieldErr('rp-amount', 'rp-amt-err', '');
      }
    };
    document.getElementById('rp-cancel').onclick = () => UI.closeModal();

    const commitPayment = (inv, pay) => {
      state.data.payments.unshift(pay);
      inv.manualStatus = 'auto';
      const t = Calc.invoice(inv);
      logActivity('payment', inv.id, t.balance <= 0.009 ? 'Payment settled in full' : 'Partial payment received', inv.invoiceNumber + ' · ' + (inv.clientName || 'Client'), pay.amount);
      Storage.save();
      UI.closeModal();
      UI.toast('Payment recorded');
      if (state.route === 'payments') this.render();
      else if (state.route === 'dashboard') Dashboard.render();
      else if (state.route === 'invoices') Invoices.render();
      else if (state.route === 'editor') Editor.open();
    };

    document.getElementById('rp-save').onclick = () => {
      const invId = document.getElementById('rp-inv').value;
      const amount = Number(document.getElementById('rp-amount').value);
      if (!invId || !Number.isFinite(amount) || amount <= 0) {
        Utils.setFieldErr('rp-amount', 'rp-amt-err', 'Enter a valid positive payment amount.');
        return;
      }
      Utils.setFieldErr('rp-amount', 'rp-amt-err', '');
      const inv = state.data.invoices.find((x) => x.id === invId);
      if (!inv) return;
      const pay = {
        id: Utils.uid(),
        invoiceId: invId,
        date: document.getElementById('rp-date').value || Utils.today(),
        method: document.getElementById('rp-method').value,
        reference: document.getElementById('rp-ref').value.trim(),
        amount,
      };
      const dup = state.data.payments.find((p) =>
        p.invoiceId === invId && (
          (pay.reference && p.reference && p.reference.toLowerCase() === pay.reference.toLowerCase()) ||
          (p.date === pay.date && Math.abs((Number(p.amount) || 0) - amount) < 0.01)
        )
      );
      if (dup) {
        UI.confirm('Possible Duplicate Payment', 'A matching payment of ' + Utils.money(dup.amount, inv.currency) + ' on ' + Utils.fmtDate(dup.date) + ' already exists for ' + inv.invoiceNumber + '. Record this entry anyway?', 'Record Anyway', () => commitPayment(inv, pay));
        return;
      }
      const curBal = Calc.invoice(inv).balance;
      if (curBal > 0 && amount > curBal + 0.01) {
        UI.confirm('Amount Exceeds Balance', 'The entered amount (' + Utils.money(amount, inv.currency) + ') is higher than the remaining balance (' + Utils.money(curBal, inv.currency) + '). Record it anyway?', 'Record Anyway', () => commitPayment(inv, pay));
        return;
      }
      commitPayment(inv, pay);
    };
  },
};


export function initPaymentsEvents() {
  // Payments events
  document.getElementById('pay-search').addEventListener('input', (e) => { state.payFilter.search = e.target.value; Payments.render(); });
  document.getElementById('pay-method-filter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-method]');
    if (!b) return;
    state.payFilter.method = b.getAttribute('data-method');
    document.querySelectorAll('#pay-method-filter .seg-btn').forEach((x) => x.classList.toggle('is-active', x === b));
    Payments.render();
  });
  document.getElementById('pay-table-tbody').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del-pay]');
    if (!del) return;
    const id = del.getAttribute('data-del-pay');
    UI.confirm('Delete Payment Record', 'Remove this payment record? The invoice balance will recalculate automatically.', 'Delete', () => {
      state.data.payments = state.data.payments.filter((x) => x.id !== id);
      Storage.save();
      Payments.render();
      UI.toast('Payment record deleted');
    });
  });
}
