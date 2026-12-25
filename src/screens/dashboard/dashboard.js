import { getBaseCurrency, syncBaseCurrencyToggles } from '../../core/currency.js';
import { state } from '../../core/state.js';
import { Utils } from '../../core/utils.js';
import { Calc, getDocType, computeOverviewStats } from '../../core/calc.js';
import { statCardHtml } from '../../core/ui.js';
import { renderBarChart, buildMonthlySeries } from '../../core/charts.js';
import { Recurring } from '../../core/share.js';
import { Router } from '../../core/router.js';
import { Customers } from '../customers/customers.js';

export const Dashboard = {
  filteredInvoices() {
    const f = state.dashFilter;
    return state.data.invoices.filter((inv) => Utils.dateInRange(inv.issueDate || '', f.range, f.from, f.to));
  },
  render() {
    const owner = state.data.settings.ownerName || state.data.settings.companyName;
    document.getElementById('dash-welcome').textContent = owner ? 'Welcome back, ' + owner : 'Business Overview';
    const periodLbl = document.getElementById('dash-period-label');
    if (periodLbl) periodLbl.textContent = 'Showing: ' + Utils.rangeLabel(state.dashFilter.range, state.dashFilter.from, state.dashFilter.to);

    const invs = this.filteredInvoices();
    const baseCur = getBaseCurrency();
    syncBaseCurrencyToggles();
    const st = computeOverviewStats(invs, baseCur);
    const dueRec = Recurring.dueList();
    const recCard = document.getElementById('dash-recurring-card');
    if (recCard) {
      recCard.hidden = !dueRec.length;
      if (dueRec.length) {
        document.getElementById('dash-recurring-count').textContent = dueRec.length + ' due';
        document.getElementById('dash-recurring-list').innerHTML = dueRec.map((inv) =>
          '<div class="recurring-due-row">' +
            '<div>' +
              '<div class="fw-600" style="font-size:13.5px">' + Utils.esc(inv.invoiceNumber) + ' · ' + Utils.esc(inv.clientName || 'Client') + '</div>' +
              '<div class="text-muted mono" style="font-size:11.5px">' + Utils.esc((inv.recurring.frequency || 'monthly').toUpperCase()) + ' · Due ' + Utils.esc(Utils.fmtDate(inv.recurring.nextDate)) + ' · ' + Utils.esc(Utils.money(Calc.invoice(inv).grandTotal, inv.currency)) + '</div>' +
            '</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
              '<button type="button" class="btn btn-secondary btn-xs" data-rec-skip="' + Utils.esc(inv.id) + '">Skip</button>' +
              '<button type="button" class="btn btn-primary btn-xs" data-rec-gen="' + Utils.esc(inv.id) + '">Generate Invoice</button>' +
            '</div>' +
          '</div>'
        ).join('');
      }
    }
    document.getElementById('dash-stats').innerHTML =
      statCardHtml('Total Invoiced (' + baseCur + ')', Utils.money(st.totalRev, baseCur), st.count + ' invoices' + (st.creditCount ? ' · ' + st.creditCount + ' credit notes' : ''), false) +
      statCardHtml('Amount Received', Utils.money(st.received, baseCur), st.paidCount + ' paid · ' + st.partialCount + ' partial', true) +
      statCardHtml('Outstanding Balance', Utils.money(st.outstanding, baseCur), st.unpaidCount + ' unpaid open', false) +
      statCardHtml('Overdue Amount', Utils.money(st.overdueAmt, baseCur), st.overdueCount + ' overdue invoices', false);

    renderBarChart(document.getElementById('dash-chart'), buildMonthlySeries(invs, 6, baseCur));

    const actEl = document.getElementById('dash-activity');
    const acts = state.data.activity.slice(0, 6);
    if (!acts.length) {
      actEl.innerHTML = '<div style="padding:24px 0;text-align:center;font-size:13px;color:var(--dark-50)">No recent activity yet.</div>';
    } else {
      actEl.innerHTML = acts.map((a) => {
        const isPay = a.type === 'payment';
        const icon = isPay
          ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M20 6 9 17l-5-5"/></svg>'
          : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>';
        return (
          '<div class="activity-item" data-open-inv="' + Utils.esc(a.invoiceId || '') + '">' +
            '<div class="activity-icon' + (isPay ? '' : ' neutral') + '">' + icon + '</div>' +
            '<div class="activity-body">' +
              '<div class="activity-title">' + Utils.esc(a.title) + '</div>' +
              '<div class="activity-meta">' + Utils.esc(a.meta) + ' · ' + Utils.esc(Utils.fmtDate(a.date)) + '</div>' +
            '</div>' +
            (a.amount ? '<div class="activity-amount">' + Utils.esc(Utils.money(a.amount, a.currency || baseCur)) + '</div>' : '') +
          '</div>'
        );
      }).join('');
    }

    const outTbody = document.getElementById('dash-outstanding-tbody');
    const openInvs = invs.filter((inv) => getDocType(inv) === 'invoice' && Calc.status(inv) !== 'paid' && Calc.status(inv) !== 'credited').slice(0, 6);
    const outWrap = outTbody.closest('.table-wrap');
    if (outWrap) outWrap.classList.toggle('is-empty', !invs.length || !openInvs.length);
    if (!invs.length) {
      outTbody.innerHTML = '<tr><td colspan="6"><div class="empty-state" style="padding:36px 20px"><div class="empty-title">No invoices in this period</div><div class="empty-desc">Create an invoice or choose a wider date range.</div><button type="button" class="btn btn-primary btn-sm" data-action="create-invoice">Create Invoice</button></div></td></tr>';
    } else if (!openInvs.length) {
      outTbody.innerHTML = '<tr><td colspan="6"><div class="empty-state" style="padding:36px 20px"><div class="empty-title">All caught up</div><div class="empty-desc">Every invoice in this period is settled in full.</div></div></td></tr>';
    } else {
      outTbody.innerHTML = openInvs.map((inv) => {
        const t = Calc.invoice(inv);
        const status = Calc.status(inv);
        return (
          '<tr class="clickable" data-open-inv="' + Utils.esc(inv.id) + '">' +
            '<td class="mono fw-600">' + Utils.esc(inv.invoiceNumber) + '</td>' +
            '<td>' + Utils.esc(inv.clientName || '—') + '</td>' +
            '<td class="mono text-muted">' + Utils.esc(Utils.fmtDate(inv.dueDate)) + '</td>' +
            '<td class="right mono fw-600">' + Utils.esc(Utils.money(t.balance, inv.currency)) + '</td>' +
            '<td class="center">' + Calc.statusPill(status) + '</td>' +
            '<td class="right"><button type="button" class="btn btn-secondary btn-xs" data-pay-inv="' + Utils.esc(inv.id) + '">Record Payment</button></td>' +
          '</tr>'
        );
      }).join('');
    }
  },
};


export function initDashboardEvents() {
  // Dashboard date filters & quick action
  document.getElementById('dash-add-customer').addEventListener('click', () => { Router.go('customers'); setTimeout(() => Customers.openForm(), 60); });
  document.getElementById('dash-recurring-list').addEventListener('click', (e) => {
    const gen = e.target.closest('[data-rec-gen]');
    if (gen) {
      Recurring.generate(gen.getAttribute('data-rec-gen'));
      Dashboard.render();
      return;
    }
    const skip = e.target.closest('[data-rec-skip]');
    if (skip) {
      Recurring.skip(skip.getAttribute('data-rec-skip'));
      Dashboard.render();
    }
  });
  document.getElementById('dash-range-filter').addEventListener('click', (e) => {
    const b = e.target.closest('[data-drange]');
    if (!b) return;
    state.dashFilter.range = b.getAttribute('data-drange');
    document.querySelectorAll('#dash-range-filter .seg-btn').forEach((x) => x.classList.toggle('is-active', x === b));
    document.getElementById('dash-custom-dates').hidden = state.dashFilter.range !== 'custom';
    Dashboard.render();
  });
  document.getElementById('dash-from').addEventListener('change', (e) => { state.dashFilter.from = e.target.value; Dashboard.render(); });
  document.getElementById('dash-to').addEventListener('change', (e) => { state.dashFilter.to = e.target.value; Dashboard.render(); });
}
