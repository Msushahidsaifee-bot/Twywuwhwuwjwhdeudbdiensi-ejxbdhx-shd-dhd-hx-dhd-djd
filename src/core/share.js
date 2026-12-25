import { normalizeCurrency } from './constants.js';
import { getWorkspaceCurrency, isUsdWorkspace } from './currency.js';
import { state } from './state.js';
import { Utils } from './utils.js';
import { Storage } from './storage.js';
import { Calc, getDocType, getDocTypeLabel, logActivity } from './calc.js';
import { UI } from './ui.js';
import { Editor } from '../screens/editor/editor.js';

export const Share = {
  buildMessage(inv) {
    const dt = getDocType(inv);
    const t = Calc.invoice(inv);
    const cur = normalizeCurrency(inv.currency, 'INR');
    const isUsd = cur === 'USD';
    const docLbl = getDocTypeLabel(dt, cur);
    const amtDue = dt === 'invoice' ? (t.balance > 0 ? t.balance : t.netPayable) : t.grandTotal;
    const lines = [
      'Hello ' + (inv.clientName || 'there') + ',',
      '',
      'Here are the details for ' + docLbl + ' ' + (inv.invoiceNumber || '') + ' from ' + (inv.businessName || state.data.settings.companyName || 'InvoiceMafia') + ':',
    ];
    if (inv.poNumber) lines.push('• PO Number: ' + inv.poNumber);
    lines.push('• Total Amount: ' + Utils.money(t.grandTotal, cur));
    if (isUsd && t.shippingCharge > 0) lines.push('• Includes Shipping & Handling: ' + Utils.money(t.shippingCharge, cur));
    if (!isUsd && dt === 'invoice' && t.tdsAmount > 0) lines.push('• Net Payable (after TDS): ' + Utils.money(t.netPayable, cur));
    if (dt === 'invoice' && t.balance > 0 && t.balance !== t.grandTotal) lines.push('• Balance Due: ' + Utils.money(t.balance, cur));
    if (inv.dueDate) lines.push('• ' + (dt === 'quote' ? 'Valid Until: ' : 'Due Date: ') + Utils.fmtDate(inv.dueDate));
    if (dt === 'invoice' && amtDue > 0) {
      if (isUsd) {
        if (inv.bankName) lines.push('• Bank Name: ' + inv.bankName);
        if (inv.bankHolder) lines.push('• Beneficiary: ' + inv.bankHolder);
        if (inv.bankAch) lines.push('• ACH Routing #: ' + inv.bankAch);
        if (inv.bankSwift) lines.push('• SWIFT / BIC: ' + inv.bankSwift);
        if (inv.bankAcct) lines.push('• Account #: ' + inv.bankAcct);
        if (inv.bankZelle) lines.push('• Zelle: ' + inv.bankZelle);
      } else if (inv.qr && inv.qr.upiId) {
        const upi = Calc.upiUri(inv.qr, inv.businessName, amtDue, inv.invoiceNumber);
        lines.push('• Pay via UPI ID: ' + inv.qr.upiId);
        if (upi) lines.push('• UPI Link: ' + upi);
      }
    }
    if (dt === 'credit_note' && inv.refInvoiceNumber) lines.push('• Reference Invoice: ' + inv.refInvoiceNumber);
    lines.push('', 'Thank you for your business!');
    return lines.join('\n');
  },
  sanitizePhone(phone, countryCode) {
    const digits = String(phone || '').replace(/\D+/g, '');
    if (!digits) return '';
    if (digits.length === 10) return String(countryCode || (isUsdWorkspace() ? '1' : '91')).replace(/\D+/g, '') + digits;
    return digits;
  },
  openModal(invId) {
    const inv = state.data.invoices.find((x) => x.id === invId);
    if (!inv) return;
    const cur = normalizeCurrency(inv.currency, 'INR');
    const isUsd = cur === 'USD';
    const docLbl = getDocTypeLabel(getDocType(inv), cur);
    const msg = this.buildMessage(inv);
    const subject = docLbl + ' ' + (inv.invoiceNumber || '') + ' from ' + (inv.businessName || state.data.settings.companyName || 'InvoiceMafia');
    const ccOptions = isUsd
      ? '<option value="1" selected>US / Canada (+1)</option>'
      : '<option value="91" selected>India (+91)</option><option value="1">US / Canada (+1)</option>';

    UI.openModal({
      title: 'Share ' + (inv.invoiceNumber || docLbl),
      bodyHtml:
        '<div class="grid-3">' +
          '<div class="field"><label class="field-label">Country Code</label><select id="sh-cc" class="select select-sm">' + ccOptions + '</select></div>' +
          '<div class="field"><label class="field-label">' + (isUsd ? 'Phone Number' : 'WhatsApp / Phone') + '</label><input id="sh-phone" class="input input-sm mono" value="' + Utils.esc(inv.clientPhone || '') + '" placeholder="' + (isUsd ? '+1 (415) 555-0199' : '+91 98765 43210') + '" /></div>' +
          '<div class="field"><label class="field-label">Customer Email</label><input id="sh-email" type="email" class="input input-sm" value="' + Utils.esc(inv.clientEmail || '') + '" placeholder="accounts@client.com" /></div>' +
        '</div>' +
        '<div class="field"><label class="field-label">Message Preview</label><textarea id="sh-msg" class="textarea" rows="8" style="font-size:12.5px;line-height:1.5">' + Utils.esc(msg) + '</textarea></div>' +
        '<div class="share-actions-row">' +
          (isUsd ? '' : '<a id="sh-wa-link" href="#" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm btn-link-reset">WhatsApp</a>') +
          '<a id="sh-mail-link" href="#" class="btn ' + (isUsd ? 'btn-primary' : 'btn-dark') + ' btn-sm btn-link-reset">Email</a>' +
          '<button type="button" id="sh-pdf-btn" class="btn btn-secondary btn-sm">Share / PDF</button>' +
          '<button type="button" id="sh-copy-btn" class="btn btn-secondary btn-sm">Copy Message</button>' +
        '</div>',
      footHtml: '<button type="button" class="btn btn-secondary btn-sm" id="sh-close">Done</button>',
    });

    const syncLinks = () => {
      const cc = document.getElementById('sh-cc').value;
      const phone = this.sanitizePhone(document.getElementById('sh-phone').value, cc);
      const email = document.getElementById('sh-email').value.trim();
      const text = document.getElementById('sh-msg').value;
      const waEl = document.getElementById('sh-wa-link');
      if (waEl) waEl.href = (phone ? 'https://wa.me/' + phone : 'https://wa.me/') + '?text=' + encodeURIComponent(text);
      document.getElementById('sh-mail-link').href = 'mailto:' + encodeURIComponent(email) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(text);
    };
    syncLinks();
    ['sh-cc', 'sh-phone', 'sh-email', 'sh-msg'].forEach((id) => {
      const el = document.getElementById(id);
      el.addEventListener(id === 'sh-cc' ? 'change' : 'input', syncLinks);
    });
    document.getElementById('sh-pdf-btn').onclick = async () => {
      const btn = document.getElementById('sh-pdf-btn');
      btn.disabled = true;
      btn.textContent = 'Preparing PDF…';
      try {
        await Editor.sharePdf(inv.id);
      } finally {
        if (document.getElementById('sh-pdf-btn')) {
          btn.disabled = false;
          btn.textContent = 'Share / PDF';
        }
      }
    };
    document.getElementById('sh-copy-btn').onclick = () => {
      const text = document.getElementById('sh-msg').value;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => UI.toast('Share message copied!')).catch(() => UI.toast('Could not copy automatically.'));
      } else {
        UI.toast('Select and copy the message text above.');
      }
    };
    document.getElementById('sh-close').onclick = () => UI.closeModal();
  },
};

// ================= RECURRING HELPER =================
export const Recurring = {
  dueList() {
    const today = Utils.today(0);
    return state.data.invoices.filter((inv) =>
      getDocType(inv) === 'invoice' &&
      inv.recurring && inv.recurring.enabled &&
      inv.recurring.nextDate && inv.recurring.nextDate <= today
    );
  },
  generate(srcId) {
    const src = state.data.invoices.find((x) => x.id === srcId);
    if (!src || !src.recurring) return null;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = Utils.uid();
    copy.docType = 'invoice';
    copy.invoiceNumber = Calc.nextDocNumber('invoice');
    copy.issueDate = Utils.today(0);
    copy.dueDate = Utils.today(Number(state.data.settings.termsDays) || 14);
    copy.manualStatus = 'auto';
    copy.recurring = { enabled: false, frequency: src.recurring.frequency, nextDate: '' };
    copy.updatedAt = new Date().toISOString();
    src.recurring.lastGenerated = Utils.today(0);
    src.recurring.nextDate = Utils.addFrequency(src.recurring.nextDate || Utils.today(0), src.recurring.frequency || 'monthly');
    state.data.invoices.unshift(copy);
    logActivity('invoice', copy.id, 'Recurring invoice generated', copy.invoiceNumber + ' · ' + (copy.clientName || 'Client'), Calc.invoice(copy).grandTotal);
    Storage.save();
    UI.toast('Generated ' + copy.invoiceNumber + ' (next due ' + Utils.fmtDate(src.recurring.nextDate) + ')');
    return copy;
  },
  skip(srcId) {
    const src = state.data.invoices.find((x) => x.id === srcId);
    if (!src || !src.recurring) return;
    src.recurring.nextDate = Utils.addFrequency(src.recurring.nextDate || Utils.today(0), src.recurring.frequency || 'monthly');
    Storage.save();
    UI.toast('Skipped cycle. Next scheduled: ' + Utils.fmtDate(src.recurring.nextDate));
  },
};
