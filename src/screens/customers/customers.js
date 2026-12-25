import { normalizeCurrency } from '../../core/constants.js';
import { getWorkspaceCurrency, isUsdWorkspace, getBaseCurrency } from '../../core/currency.js';
import { state } from '../../core/state.js';
import { Utils, iconSvg } from '../../core/utils.js';
import { Storage, FX } from '../../core/storage.js';
import { Calc, getDocType, getDocTypeLabel } from '../../core/calc.js';
import { UI, statCardHtml } from '../../core/ui.js';
import { Router, createNewInvoice } from '../../core/router.js';

export const Customers = {
  statsFor(c) {
    const baseCur = getBaseCurrency();
    const invs = state.data.invoices.filter((inv) =>
      inv.customerId === c.id || (inv.clientName && inv.clientName.toLowerCase() === (c.name || '').toLowerCase())
    );
    let billed = 0, received = 0, outstanding = 0;
    invs.forEach((inv) => {
      const dt = getDocType(inv);
      if (dt === 'quote') return;
      const t = Calc.invoice(inv);
      const sign = dt === 'credit_note' ? -1 : 1;
      const conv = (v) => FX.convert(v, inv.currency, baseCur, inv.fxRate);
      billed += sign * conv(t.grandTotal);
      if (dt === 'invoice') {
        received += conv(t.paidAmount);
        outstanding += conv(t.balance);
      }
    });
    return { invs, billed, received, outstanding, baseCur };
  },
  render() {
    const q = state.custFilter.search.trim().toLowerCase();
    let list = state.data.customers.filter((c) => {
      if (!q) return true;
      return [c.name, c.businessName, c.email, c.phone, c.gstin].some((f) => String(f || '').toLowerCase().includes(q));
    });
    list = list.map((c) => ({ c, s: this.statsFor(c) }));
    list.sort((a, b) => {
      if (state.custFilter.sort === 'billed_desc') return b.s.billed - a.s.billed;
      if (state.custFilter.sort === 'outstanding_desc') return b.s.outstanding - a.s.outstanding;
      return String(a.c.name || '').localeCompare(String(b.c.name || ''));
    });
    document.getElementById('cust-count-label').textContent = '(' + list.length + ')';
    const tbody = document.getElementById('cust-table-tbody');
    const tableWrap = tbody.closest('.table-wrap');
    if (tableWrap) tableWrap.classList.toggle('is-empty', !list.length);
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><div class="empty-title">No customers found</div><div class="empty-desc">Save frequent clients once to auto-fill invoices and track balances.</div><button type="button" class="btn btn-primary btn-sm" id="cust-empty-add">Add Customer</button></div></td></tr>';
      const btn = document.getElementById('cust-empty-add');
      if (btn) btn.onclick = () => this.openForm();
      return;
    }
    const baseCur = getBaseCurrency();
    tbody.innerHTML = list.map(({ c, s }) =>
      '<tr class="clickable" data-view-cust="' + Utils.esc(c.id) + '">' +
        '<td><div class="fw-600">' + Utils.esc(c.name) + ' <span class="inv-cat-tag">' + Utils.esc(normalizeCurrency(c.defaultCurrency, 'INR')) + '</span></div><div class="text-subtle" style="font-size:12px">' + Utils.esc(c.businessName || c.gstin || '') + ' <span class="mono">· ' + s.invs.length + ' inv</span></div></td>' +
        '<td><div style="font-size:12.5px">' + Utils.esc(c.email || '—') + '</div><div class="text-subtle mono" style="font-size:11.5px">' + Utils.esc(c.phone || '') + '</div></td>' +
        '<td class="right mono">' + Utils.esc(Utils.money(s.billed, baseCur)) + '</td>' +
        '<td class="right mono text-green fw-600">' + Utils.esc(Utils.money(s.received, baseCur)) + '</td>' +
        '<td class="right mono fw-600">' + Utils.esc(Utils.money(s.outstanding, baseCur)) + '</td>' +
        '<td class="right"><div class="row-actions">' +
          '<button type="button" class="btn-icon sm" data-inv-cust="' + Utils.esc(c.id) + '" title="Create Invoice">' + iconSvg('copy') + '</button>' +
          '<button type="button" class="btn-icon sm" data-edit-cust="' + Utils.esc(c.id) + '" title="Edit">' + iconSvg('edit') + '</button>' +
          '<button type="button" class="btn-icon sm" data-del-cust="' + Utils.esc(c.id) + '" title="Delete">' + iconSvg('trash') + '</button>' +
        '</div></td>' +
      '</tr>'
    ).join('');
  },
  openForm(existing) {
    const defCur = getWorkspaceCurrency();
    const isUsd = defCur === 'USD';
    const defCc = isUsd ? '+1' : '+91';
    const c = existing || { name: '', businessName: '', email: '', phone: '', billingAddress: '', shippingAddress: '', gstin: '', notes: '', defaultCurrency: defCur, countryCode: defCc, taxExempt: false, resaleCert: '', is1099: false };
    const ccOptionsHtml = (cur) => cur === 'USD'
      ? '<option value="+1" selected>US / Canada (+1)</option>'
      : '<option value="+91"' + (defCc !== '+1' ? ' selected' : '') + '>India (+91)</option><option value="+1"' + (defCc === '+1' ? ' selected' : '') + '>US / Canada (+1)</option>';
    UI.openModal({
      title: existing ? 'Edit Customer' : 'Add Customer',
      bodyHtml:
        '<div class="grid-2">' +
          '<div class="field"><label class="field-label">Customer Name *</label><input id="mc-name" class="input" value="' + Utils.esc(c.name) + '" placeholder="Client name" /><div class="field-error" id="mc-name-err" hidden></div></div>' +
          '<div class="field"><label class="field-label">Business Name</label><input id="mc-biz" class="input" value="' + Utils.esc(c.businessName) + '" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="field"><label class="field-label">Workspace Region</label><div class="input mono" style="display:flex;align-items:center;background:var(--dark-02);font-size:12.5px">' + (isUsd ? 'USD ($) · US Letter' : 'INR (₹) · A4') + '</div></div>' +
          '<div class="field"><label class="field-label">Country Calling Code</label><select id="mc-cc" class="select">' + ccOptionsHtml(defCur) + '</select></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="field"><label class="field-label">Email</label><input id="mc-email" type="email" class="input" value="' + Utils.esc(c.email) + '" placeholder="accounts@client.com" /><div class="field-error" id="mc-email-err" hidden></div></div>' +
          '<div class="field"><label class="field-label">Phone</label><input id="mc-phone" class="input" value="' + Utils.esc(c.phone) + '" placeholder="' + (isUsd ? '+1 (415) 555-0199' : '+91 98765 43210') + '" /><div class="field-error" id="mc-phone-err" hidden></div></div>' +
        '</div>' +
        '<div class="field"><label class="field-label">Billing Address</label><textarea id="mc-addr" class="textarea" rows="2" placeholder="' + (isUsd ? 'Street, City, State, ZIP' : 'Street, City, State, PIN') + '">' + Utils.esc(c.billingAddress) + '</textarea></div>' +
        '<div class="field"><label class="field-label">Shipping Address</label><textarea id="mc-ship" class="textarea" rows="2">' + Utils.esc(c.shippingAddress) + '</textarea></div>' +
        '<div class="grid-2">' +
          '<div class="field"><label class="field-label" id="mc-tax-lbl">' + (isUsd ? 'EIN / Tax ID (Optional)' : 'GSTIN (15 chars)') + '</label><input id="mc-gstin" class="input mono" maxlength="20" value="' + Utils.esc(c.gstin) + '" placeholder="' + (isUsd ? '12-3456789' : '29ABCDE1234F1Z5') + '" /><div class="field-error" id="mc-gstin-err" hidden></div></div>' +
          '<div class="field"><label class="field-label">Notes</label><input id="mc-notes" class="input" value="' + Utils.esc(c.notes) + '" /></div>' +
        '</div>' +
        (isUsd
          ? '<div class="studio-subbox" style="display:flex;flex-direction:column;gap:8px">' +
              '<div style="display:flex;flex-wrap:wrap;gap:16px">' +
                '<label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer"><input type="checkbox" id="mc-tax-exempt"' + (c.taxExempt ? ' checked' : '') + ' /> Sales Tax Exempt</label>' +
                '<label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer"><input type="checkbox" id="mc-1099"' + (c.is1099 ? ' checked' : '') + ' /> 1099 / W-9 on file</label>' +
              '</div>' +
              '<div class="field" id="mc-resale-wrap"' + (c.taxExempt ? '' : ' hidden') + '><label class="field-label">Resale / Exemption Certificate #</label><input id="mc-resale-cert" class="input input-sm mono" value="' + Utils.esc(c.resaleCert || '') + '" placeholder="e.g. CA-SR-102948" /></div>' +
            '</div>'
          : ''),
      footHtml:
        '<button type="button" class="btn btn-secondary btn-sm" id="mc-cancel">Cancel</button>' +
        '<button type="button" class="btn btn-primary btn-sm" id="mc-save">Save Customer</button>',
    });
    if (isUsd) {
      const exChk = document.getElementById('mc-tax-exempt');
      const exWrap = document.getElementById('mc-resale-wrap');
      if (exChk && exWrap) {
        exChk.onchange = () => { exWrap.hidden = !exChk.checked; };
      }
    }
    document.getElementById('mc-cancel').onclick = () => UI.closeModal();
    const saveRec = (rec) => {
      if (existing) {
        state.data.customers = state.data.customers.map((x) => (x.id === existing.id ? rec : x));
      } else {
        state.data.customers.unshift(rec);
      }
      Storage.save();
      UI.closeModal();
      this.render();
      UI.toast(existing ? 'Customer updated' : 'Customer added');
    };
    document.getElementById('mc-save').onclick = () => {
      const name = document.getElementById('mc-name').value.trim();
      const email = document.getElementById('mc-email').value.trim();
      const phone = document.getElementById('mc-phone').value.trim();
      const defaultCurrency = getWorkspaceCurrency();
      const countryCode = document.getElementById('mc-cc').value || (defaultCurrency === 'USD' ? '+1' : '+91');
      const gstin = document.getElementById('mc-gstin').value.trim().toUpperCase();
      const okName = Utils.setFieldErr('mc-name', 'mc-name-err', name ? '' : 'Customer name is required.');
      const okEmail = Utils.setFieldErr('mc-email', 'mc-email-err', Utils.isValidEmail(email) ? '' : 'Enter a valid email address.');
      const okPhone = Utils.setFieldErr('mc-phone', 'mc-phone-err', Utils.isValidPhone(phone) ? '' : 'Enter a valid phone number (7–15 digits).');
      const taxOk = defaultCurrency === 'USD' ? Utils.isValidEin(gstin) : Utils.isValidGstin(gstin);
      const taxMsg = defaultCurrency === 'USD' ? 'Enter a valid US EIN (XX-XXXXXXX).' : 'GSTIN must be 15 alphanumeric characters (e.g. 29ABCDE1234F1Z5).';
      const okGst = Utils.setFieldErr('mc-gstin', 'mc-gstin-err', taxOk ? '' : taxMsg);
      if (!okName || !okEmail || !okPhone || !okGst) return;
      const taxExempt = Boolean(isUsd && document.getElementById('mc-tax-exempt') && document.getElementById('mc-tax-exempt').checked);
      const resaleCert = isUsd && document.getElementById('mc-resale-cert') ? document.getElementById('mc-resale-cert').value.trim() : '';
      const is1099 = Boolean(isUsd && document.getElementById('mc-1099') && document.getElementById('mc-1099').checked);
      const rec = {
        id: existing ? existing.id : Utils.uid(),
        name,
        businessName: document.getElementById('mc-biz').value.trim(),
        defaultCurrency,
        countryCode,
        email,
        phone,
        billingAddress: document.getElementById('mc-addr').value.trim(),
        shippingAddress: document.getElementById('mc-ship').value.trim(),
        gstin,
        taxExempt,
        resaleCert,
        is1099,
        notes: document.getElementById('mc-notes').value.trim(),
      };
      const dup = state.data.customers.find((x) => {
        if (existing && x.id === existing.id) return false;
        if (x.name && x.name.toLowerCase() === name.toLowerCase()) return true;
        if (gstin && x.gstin && x.gstin.toUpperCase() === gstin) return true;
        if (email && x.email && x.email.toLowerCase() === email.toLowerCase()) return true;
        if (phone && x.phone && x.phone.replace(/\D/g, '') === phone.replace(/\D/g, '')) return true;
        return false;
      });
      if (dup) {
        UI.openModal({
          title: 'Possible Duplicate Customer',
          size: 'sm',
          bodyHtml: '<p style="font-size:13.5px;color:var(--dark-70);line-height:1.55">A customer matching <strong>' + Utils.esc(dup.name) + '</strong> already exists. Save anyway or open the existing profile?</p>',
          footHtml:
            '<button type="button" class="btn btn-secondary btn-sm" id="cd-open">Open Existing</button>' +
            '<button type="button" class="btn btn-primary btn-sm" id="cd-save">Save Anyway</button>',
        });
        document.getElementById('cd-open').onclick = () => { UI.closeModal(); this.openProfile(dup.id); };
        document.getElementById('cd-save').onclick = () => saveRec(rec);
        return;
      }
      saveRec(rec);
    };
  },
  importCsv(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rows = Utils.parseCsv(reader.result);
      if (!rows.length) {
        UI.toast('CSV appears empty or missing header row (need at least Name).');
        return;
      }
      const wsCur = getWorkspaceCurrency();
      const isUsd = wsCur === 'USD';
      let added = 0, skipped = 0;
      rows.forEach((r) => {
        const name = (r.name || r.customername || r.clientname || r.client || r.customer || '').trim();
        if (!name) { skipped++; return; }
        const email = (r.email || r.emailaddress || '').trim();
        const gstin = (r.gstin || r.ein || r.taxid || '').trim().toUpperCase();
        const dup = state.data.customers.some((x) =>
          (x.name && x.name.toLowerCase() === name.toLowerCase()) ||
          (email && x.email && x.email.toLowerCase() === email.toLowerCase()) ||
          (gstin && x.gstin && x.gstin.toUpperCase() === gstin)
        );
        if (dup) { skipped++; return; }
        const taxExempt = /^(true|yes|1|exempt)$/i.test(String(r.taxexempt || r.exempt || ''));
        state.data.customers.unshift({
          id: Utils.uid(),
          name,
          businessName: (r.businessname || r.company || r.companyname || '').trim(),
          defaultCurrency: wsCur,
          countryCode: isUsd ? '+1' : '+91',
          email,
          phone: (r.phone || r.mobile || r.telephone || '').trim(),
          billingAddress: (r.billingaddress || r.address || '').trim(),
          shippingAddress: (r.shippingaddress || '').trim(),
          gstin,
          taxExempt,
          resaleCert: (r.resalecert || r.exemptioncert || '').trim(),
          is1099: /^(true|yes|1)$/i.test(String(r.is1099 || r.w9 || '')),
          notes: (r.notes || '').trim(),
        });
        added++;
      });
      if (added > 0) {
        Storage.save();
        this.render();
      }
      UI.toast(added > 0
        ? 'Imported ' + added + ' customer(s)' + (skipped ? ' (' + skipped + ' skipped/duplicate)' : '')
        : 'No new customers imported (' + skipped + ' skipped/duplicate).');
    };
    reader.readAsText(file);
  },
  openProfile(custId) {
    const c = state.data.customers.find((x) => x.id === custId);
    if (!c) return;
    const isUsd = normalizeCurrency(c.defaultCurrency, getWorkspaceCurrency()) === 'USD';
    const st = this.statsFor(c);
    const rows = st.invs.length
      ? st.invs.map((inv) => {
          const t = Calc.invoice(inv);
          return '<tr class="clickable" data-prof-inv="' + Utils.esc(inv.id) + '"><td class="mono fw-600">' + Utils.esc(inv.invoiceNumber) + '</td><td class="mono text-muted">' + Utils.esc(Utils.fmtDate(inv.issueDate)) + '</td><td class="right mono">' + Utils.esc(Utils.money(t.grandTotal, inv.currency)) + '</td><td class="center">' + Calc.statusPill(Calc.status(inv)) + '</td></tr>';
        }).join('')
      : '<tr><td colspan="4" class="text-subtle" style="text-align:center;padding:18px">No invoices yet.</td></tr>';
    UI.openModal({
      title: c.name,
      size: 'wide',
      bodyHtml:
        '<div class="grid-3">' +
          statCardHtml('Total Billed (' + st.baseCur + ')', Utils.money(st.billed, st.baseCur), st.invs.length + ' documents', false) +
          statCardHtml('Received', Utils.money(st.received, st.baseCur), 'Payments logged', true) +
          statCardHtml('Outstanding', Utils.money(st.outstanding, st.baseCur), 'Balance due', false) +
        '</div>' +
        '<div style="font-size:13px;color:var(--dark-70);display:grid;gap:4px">' +
          (c.businessName ? '<div><strong>Business:</strong> ' + Utils.esc(c.businessName) + '</div>' : '') +
          (c.email || c.phone ? '<div><strong>Contact:</strong> ' + Utils.esc([c.email, c.phone].filter(Boolean).join(' · ')) + '</div>' : '') +
          (c.billingAddress ? '<div><strong>Billing:</strong> ' + Utils.esc(c.billingAddress.replace(/\n/g, ', ')) + '</div>' : '') +
          (c.gstin ? '<div><strong>' + (isUsd ? 'EIN / Tax ID:' : 'GSTIN:') + '</strong> <span class="mono">' + Utils.esc(c.gstin) + '</span></div>' : '') +
          (isUsd && c.taxExempt ? '<div><strong>Tax Status:</strong> Sales Tax Exempt' + (c.resaleCert ? ' · Cert <span class="mono">' + Utils.esc(c.resaleCert) + '</span>' : '') + '</div>' : '') +
          (isUsd && c.is1099 ? '<div><strong>Compliance:</strong> 1099 / W-9 on file</div>' : '') +
        '</div>' +
        '<div class="card" style="box-shadow:none"><div class="table-wrap"><table class="data-table"><thead><tr><th>Invoice</th><th>Date</th><th class="right">Amount</th><th class="center">Status</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>',
      footHtml:
        '<button type="button" class="btn btn-secondary btn-sm" id="cp-edit">Edit Customer</button>' +
        '<button type="button" class="btn btn-primary btn-sm" id="cp-inv">New Invoice for Customer</button>',
    });
    document.getElementById('cp-edit').onclick = () => { UI.closeModal(); this.openForm(c); };
    document.getElementById('cp-inv').onclick = () => { UI.closeModal(); createNewInvoice(c); };
    document.querySelectorAll('[data-prof-inv]').forEach((tr) => {
      tr.onclick = () => { UI.closeModal(); state.activeInvoiceId = tr.getAttribute('data-prof-inv'); Router.go('editor'); };
    });
  },
};


export function initCustomersEvents() {
  // Customers events
  document.getElementById('btn-add-customer').addEventListener('click', () => Customers.openForm());
  const btnImpCust = document.getElementById('btn-import-customers');
  const custCsvInp = document.getElementById('cust-csv-input');
  if (btnImpCust && custCsvInp) {
    btnImpCust.addEventListener('click', () => custCsvInp.click());
    custCsvInp.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) Customers.importCsv(file);
      e.target.value = '';
    });
  }
  document.getElementById('cust-search').addEventListener('input', (e) => { state.custFilter.search = e.target.value; Customers.render(); });
  document.getElementById('cust-sort').addEventListener('change', (e) => { state.custFilter.sort = e.target.value; Customers.render(); });
  document.getElementById('cust-table-tbody').addEventListener('click', (e) => {
    const invBtn = e.target.closest('[data-inv-cust]');
    if (invBtn) {
      e.stopPropagation();
      const c = state.data.customers.find((x) => x.id === invBtn.getAttribute('data-inv-cust'));
      if (c) createNewInvoice(c);
      return;
    }
    const edBtn = e.target.closest('[data-edit-cust]');
    if (edBtn) {
      e.stopPropagation();
      const c = state.data.customers.find((x) => x.id === edBtn.getAttribute('data-edit-cust'));
      if (c) Customers.openForm(c);
      return;
    }
    const delBtn = e.target.closest('[data-del-cust]');
    if (delBtn) {
      e.stopPropagation();
      const id = delBtn.getAttribute('data-del-cust');
      UI.confirm('Delete Customer', 'Remove this customer record? Existing invoices will remain intact.', 'Delete', () => {
        state.data.customers = state.data.customers.filter((x) => x.id !== id);
        Storage.save();
        Customers.render();
        UI.toast('Customer deleted');
      });
      return;
    }
    const row = e.target.closest('[data-view-cust]');
    if (row) Customers.openProfile(row.getAttribute('data-view-cust'));
  });
}
