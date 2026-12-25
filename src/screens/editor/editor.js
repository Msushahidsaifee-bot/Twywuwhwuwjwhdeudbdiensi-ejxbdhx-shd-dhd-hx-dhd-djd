import { A4_W, A4_H, getSheetDims, syncPrintPageSize, INDIA_STATES, US_STATES, extractStateCodeFromPosOrGstin, formatPosOption, autoDetectGstMode, TEMPLATES, getTemplateMeta, getTemplateDisplayName, COLOR_ROLES, normalizeCurrency, normalizeHex, hexToRgbStr, hsvToRgb, hsvToHex, hexToHsv, getDefaultTemplatePalette, getResolvedInvoiceColors, getResolvedInvoiceTransparency, getCssColorValue, applyInvoiceColorVars } from '../../core/constants.js';
import { isUsdWorkspace, getCategoryLabel, getInvoiceCategory } from '../../core/currency.js';
import { state } from '../../core/state.js';
import { Utils } from '../../core/utils.js';
import { Storage, FX } from '../../core/storage.js';
import { Calc, getDocType, getDocTypeLabel, logActivity } from '../../core/calc.js';
import { UI, initSlideableFab } from '../../core/ui.js';
import { Share } from '../../core/share.js';
import { Router } from '../../core/router.js';
import { Payments } from '../payments/payments.js';

let edFabCtrl = null;

// ================= SCREEN 4 & 5: INVOICE STUDIO =================
export const Editor = {
  active() {
    return state.data.invoices.find((x) => x.id === state.activeInvoiceId) || null;
  },
  saveStatus(text) {
    document.getElementById('ed-save-status').textContent = text;
  },
  touch(inv) {
    inv.updatedAt = new Date().toISOString();
    Storage.save();
    this.saveStatus('Saved locally');
  },
  open() {
    const inv = this.active();
    if (!inv) return;
    this.syncPanel(inv);
    this.renderSheet(inv);
    if (typeof ColorWheelUI !== 'undefined' && ColorWheelUI) {
      ColorWheelUI.close();
      ColorWheelUI.syncFabDot(inv);
    }
    requestAnimationFrame(() => {
      this.updateScale();
      if (typeof edFabCtrl !== 'undefined' && edFabCtrl && edFabCtrl.syncThumb) {
        edFabCtrl.syncThumb();
      }
    });
  },
  syncPanel(inv) {
    const dt = getDocType(inv);
    const cur = normalizeCurrency(inv.currency, 'INR');
    inv.currency = cur;
    const isUsd = cur === 'USD';
    if (!Number.isFinite(Number(inv.fxRate)) || Number(inv.fxRate) <= 0) inv.fxRate = FX.rate();

    const docInvOpt = document.getElementById('ed-doc-invoice-opt');
    if (docInvOpt) docInvOpt.textContent = isUsd ? 'Invoice' : 'Tax Invoice';
    const edCatBizOpt = document.getElementById('ed-cat-business-opt');
    if (edCatBizOpt) edCatBizOpt.textContent = isUsd ? 'Business & Corporate' : 'Business & GST';

    document.getElementById('ed-tb-num').textContent = inv.invoiceNumber || 'Draft';
    document.getElementById('ed-doc-type').value = dt;
    const posSel = document.getElementById('ed-pos');
    if (posSel) {
      const curPos = inv.placeOfSupply || '';
      const opts = ['<option value="">— Select State / UT —</option>']
        .concat(INDIA_STATES.map((st) => {
          const val = st.code + '-' + st.name;
          return '<option value="' + Utils.esc(val) + '">' + Utils.esc(val) + '</option>';
        }));
      if (curPos && !INDIA_STATES.some((st) => (st.code + '-' + st.name) === curPos)) {
        opts.push('<option value="' + Utils.esc(curPos) + '">' + Utils.esc(curPos) + '</option>');
      }
      posSel.innerHTML = opts.join('');
      posSel.value = curPos;
    }
    const posWrap = document.getElementById('ed-pos-wrap');
    if (posWrap) posWrap.hidden = isUsd;
    const poInp = document.getElementById('ed-po-num');
    if (poInp) poInp.value = inv.poNumber || '';
    const ewayWrap = document.getElementById('ed-eway-wrap');
    if (ewayWrap) ewayWrap.hidden = isUsd || dt === 'credit_note';
    const ewayInp = document.getElementById('ed-eway');
    if (ewayInp) ewayInp.value = inv.ewayBill || '';
    document.getElementById('ed-cn-fields').hidden = dt !== 'credit_note';
    document.getElementById('ed-ref-num').value = inv.refInvoiceNumber || '';
    document.getElementById('ed-cn-reason').value = inv.creditReason || '';
    document.getElementById('ed-rec-wrap').hidden = dt !== 'invoice';
    const rec = inv.recurring || { enabled: false, frequency: 'monthly', nextDate: Utils.addFrequency(inv.issueDate || Utils.today(0), 'monthly') };
    document.getElementById('ed-rec-enabled').checked = Boolean(rec.enabled);
    document.getElementById('ed-rec-controls').hidden = !rec.enabled;
    document.getElementById('ed-rec-freq').value = rec.frequency || 'monthly';
    document.getElementById('ed-rec-next').value = rec.nextDate || Utils.addFrequency(inv.issueDate || Utils.today(0), rec.frequency || 'monthly');
    document.getElementById('ed-record-pay-btn').hidden = dt !== 'invoice';

    document.getElementById('ed-title').value = inv.title || (dt === 'quote' ? 'QUOTATION' : dt === 'credit_note' ? 'CREDIT NOTE' : (isUsd ? 'INVOICE' : 'TAX INVOICE'));
    document.getElementById('ed-num').value = inv.invoiceNumber || '';
    document.getElementById('ed-issue').value = inv.issueDate || '';
    document.getElementById('ed-due').value = inv.dueDate || '';
    const termsSel = document.getElementById('ed-payment-terms');
    if (termsSel) {
      const knownTerms = ['Due on Receipt', 'Net 7', 'Net 14', 'Net 15', 'Net 30', 'Net 45', 'Net 60', 'Custom'];
      let termVal = inv.paymentTerms || '';
      if (!termVal && inv.issueDate && inv.dueDate) {
        const diffDays = Math.round((new Date(inv.dueDate + 'T00:00:00') - new Date(inv.issueDate + 'T00:00:00')) / 86400000);
        termVal = { 0: 'Due on Receipt', 7: 'Net 7', 14: 'Net 14', 15: 'Net 15', 30: 'Net 30', 45: 'Net 45', 60: 'Net 60' }[diffDays] || 'Custom';
      }
      termsSel.value = knownTerms.includes(termVal) ? termVal : 'Custom';
    }
    const curBadge = document.getElementById('ed-currency-badge');
    if (curBadge) curBadge.textContent = isUsd ? 'USD ($) · US Letter' : 'INR (₹) · A4';
    document.getElementById('ed-manual-status').value = inv.manualStatus || 'auto';

    document.getElementById('ed-biz-name').value = inv.businessName || '';
    const bizAddrInp = document.getElementById('ed-biz-addr');
    bizAddrInp.value = inv.businessAddress || '';
    bizAddrInp.placeholder = isUsd ? 'Street, City, State, ZIP' : 'Street, City, State, PIN';
    document.getElementById('ed-biz-email').value = inv.businessEmail || '';
    const bizPhoneInp = document.getElementById('ed-biz-phone');
    bizPhoneInp.value = inv.businessPhone || '';
    bizPhoneInp.placeholder = isUsd ? '+1 (512) 555-0148' : '+91 98765 43210';
    const bizTaxInp = document.getElementById('ed-biz-gstin');
    bizTaxInp.value = inv.businessGstin || '';
    bizTaxInp.placeholder = isUsd ? '12-3456789' : '29ABCDE1234F1Z5';
    const bizTaxLbl = document.getElementById('ed-biz-tax-lbl');
    if (bizTaxLbl) bizTaxLbl.textContent = isUsd ? 'EIN / Federal Tax ID (US)' : 'GSTIN (India)';
    const panWrap = document.getElementById('ed-biz-pan-wrap');
    const panInp = document.getElementById('ed-biz-pan');
    if (panWrap) panWrap.hidden = isUsd;
    if (panInp) panInp.value = isUsd ? '' : (inv.businessPan || '');
    const lutWrap = document.getElementById('ed-lut-wrap');
    if (lutWrap) lutWrap.hidden = isUsd || inv.taxMode !== 'export_lut';
    const lutNum = document.getElementById('ed-lut-num');
    if (lutNum) lutNum.value = inv.lutNumber || '';

    // Saved customers dropdown
    const cSel = document.getElementById('ed-cust-pick');
    cSel.innerHTML = '<option value="">— Select customer —</option>' +
      state.data.customers.map((c) => '<option value="' + Utils.esc(c.id) + '"' + (c.id === inv.customerId ? ' selected' : '') + '>' + Utils.esc(c.name) + (c.defaultCurrency ? ' (' + c.defaultCurrency + ')' : '') + '</option>').join('');

    document.getElementById('ed-cust-name').value = inv.clientName || '';
    document.getElementById('ed-cust-biz').value = inv.clientCompany || '';
    document.getElementById('ed-cust-email').value = inv.clientEmail || '';
    const custPhoneInp = document.getElementById('ed-cust-phone');
    custPhoneInp.value = inv.clientPhone || '';
    custPhoneInp.placeholder = isUsd ? '+1 (415) 555-0199' : '+91 98765 43210';
    const custAddrInp = document.getElementById('ed-cust-addr');
    custAddrInp.value = inv.clientAddress || '';
    custAddrInp.placeholder = isUsd ? 'Street, City, State, ZIP' : 'Street, City, State, PIN';
    document.getElementById('ed-cust-ship').value = inv.clientShipping || '';
    const custTaxInp = document.getElementById('ed-cust-gstin');
    custTaxInp.value = inv.clientGstin || '';
    custTaxInp.placeholder = isUsd ? '12-3456789 (Optional)' : '29ABCDE1234F1Z5 (Optional)';
    const custTaxLbl = document.getElementById('ed-cust-tax-lbl');
    if (custTaxLbl) custTaxLbl.textContent = isUsd ? 'EIN / Tax ID (Optional)' : 'GSTIN (Optional)';

    // Saved products dropdown
    const pSel = document.getElementById('ed-prod-pick');
    pSel.innerHTML = '<option value="">— Choose product/service —</option>' +
      state.data.products.map((p) => '<option value="' + Utils.esc(p.id) + '">' + Utils.esc(p.name) + ' (' + Utils.esc(Utils.money(p.price, cur)) + ')</option>').join('');

    this.renderPanelItems(inv);

    // Tax controls strictly adapted to INR (GST) vs USD (US Sales Tax)
    const taxSel = document.getElementById('ed-tax-mode');
    const allowedOpts = isUsd
      ? [['none', 'No Tax'], ['sales_tax', 'Sales Tax (US)']]
      : [['none', 'No Tax'], ['cgst_sgst', 'CGST + SGST (India Intra-state)'], ['igst', 'IGST (India Inter-state)'], ['export_lut', 'Export under LUT / Bond (0% IGST)']];
    taxSel.innerHTML = allowedOpts.map(([v, lbl]) => '<option value="' + v + '">' + lbl + '</option>').join('');
    if (!allowedOpts.some(([v]) => v === inv.taxMode)) {
      inv.taxMode = isUsd ? 'sales_tax' : 'cgst_sgst';
    }
    taxSel.value = inv.taxMode;
    const taxModeLbl = document.getElementById('ed-tax-mode-lbl');
    const taxRateLbl = document.getElementById('ed-tax-rate-lbl');
    if (taxModeLbl) taxModeLbl.textContent = isUsd ? 'Tax Mode (US)' : 'GST Mode (India)';
    if (taxRateLbl) taxRateLbl.textContent = isUsd ? 'Sales Tax (%)' : 'GST Rate (%)';
    const noTax = inv.taxMode === 'none' || inv.taxMode === 'export_lut';
    document.getElementById('ed-tax-rate').value = noTax ? '' : inv.taxRate;
    document.getElementById('ed-tax-rate').disabled = noTax;
    const taxLblWrap = document.getElementById('ed-tax-label-wrap');
    const taxLblInp = document.getElementById('ed-tax-label');
    if (taxLblWrap) taxLblWrap.hidden = !isUsd || inv.taxMode !== 'sales_tax';
    if (taxLblInp) taxLblInp.value = inv.taxLabel || '';
    document.getElementById('ed-disc-val').value = inv.discountValue || '';
    document.getElementById('ed-disc-mode').value = inv.discountMode || 'percent';
    const shipWrap = document.getElementById('ed-shipping-wrap');
    if (shipWrap) shipWrap.hidden = !isUsd;
    const shipInp = document.getElementById('ed-shipping');
    if (shipInp) shipInp.value = inv.shippingCharge || '';
    const shipMethodInp = document.getElementById('ed-ship-method');
    if (shipMethodInp) shipMethodInp.value = inv.shippingMethod || '';
    const exemptWrap = document.getElementById('ed-tax-exempt-wrap');
    if (exemptWrap) exemptWrap.hidden = !isUsd;
    const exemptChk = document.getElementById('ed-tax-exempt');
    if (exemptChk) exemptChk.checked = Boolean(isUsd && inv.taxExempt);
    const resaleWrap = document.getElementById('ed-resale-wrap');
    if (resaleWrap) resaleWrap.hidden = !isUsd || !inv.taxExempt;
    const resaleInp = document.getElementById('ed-resale-cert');
    if (resaleInp) resaleInp.value = inv.resaleCert || '';
    document.getElementById('ed-roundoff').checked = !isUsd && Boolean(inv.autoRoundOff);
    const roWrap = document.getElementById('ed-roundoff-wrap');
    if (roWrap) roWrap.hidden = isUsd;
    const rcmWrap = document.getElementById('ed-rcm-wrap');
    if (rcmWrap) rcmWrap.hidden = isUsd;
    const rcmChk = document.getElementById('ed-rcm');
    if (rcmChk) rcmChk.checked = !isUsd && Boolean(inv.reverseCharge);
    document.getElementById('ed-show-words').checked = inv.showAmountWords !== false;
    const tdsWrap = document.getElementById('ed-tds-wrap');
    if (tdsWrap) tdsWrap.hidden = isUsd;
    document.getElementById('ed-tds-enabled').checked = !isUsd && Boolean(inv.tdsEnabled);
    document.getElementById('ed-tds-controls').hidden = isUsd || !inv.tdsEnabled;
    document.getElementById('ed-tds-rate').value = inv.tdsRate != null ? inv.tdsRate : 10;
    document.getElementById('ed-tds-label').value = inv.tdsLabel || 'TDS u/s 194J';

    // Payment / QR: INR shows Dynamic UPI QR + NEFT/IFSC; USD shows ACH/SWIFT/Zelle/PayLink only (NO QR)
    const qr = inv.qr || { enabled: false, upiId: '', payeeName: '', payUrl: '', size: 112, caption: 'Scan to pay via UPI', zone: 'bottom-left', x: 52, y: 900 };
    if (isUsd) qr.enabled = false;
    const payTitle = document.getElementById('ed-pay-acc-title');
    const qrSection = document.getElementById('ed-qr-section');
    const qrSwitchLbl = document.getElementById('ed-qr-switch-lbl');
    const qrNote = document.getElementById('ed-qr-note');
    if (payTitle) payTitle.textContent = isUsd ? 'Payment & US Bank (ACH / Wire)' : 'Payment Studio & UPI QR';
    if (qrSection) qrSection.hidden = isUsd;
    if (qrSwitchLbl) qrSwitchLbl.textContent = 'Show Dynamic UPI QR';
    if (qrNote) qrNote.textContent = 'QR codes do not auto-verify payment. Record settlements manually once received.';
    document.getElementById('ed-qr-switch').classList.toggle('is-on', !isUsd && Boolean(qr.enabled));
    document.getElementById('ed-qr-controls').hidden = isUsd || !qr.enabled;
    document.getElementById('ed-qr-upi').value = isUsd ? '' : (qr.upiId || '');
    document.getElementById('ed-qr-payee').value = isUsd ? '' : (qr.payeeName || '');
    document.getElementById('ed-qr-cap').value = qr.caption || '';
    document.getElementById('ed-qr-cap').placeholder = 'Scan to pay via UPI';
    document.getElementById('ed-qr-size').value = qr.size || 112;
    document.getElementById('ed-qr-size-lbl').textContent = (qr.size || 112) + 'px';
    document.querySelectorAll('[data-ed-snap]').forEach((b) => {
      b.classList.toggle('btn-mint', b.getAttribute('data-ed-snap') === qr.zone);
      b.classList.toggle('btn-secondary', b.getAttribute('data-ed-snap') !== qr.zone);
    });

    const payInstrInp = document.getElementById('ed-pay-instr');
    payInstrInp.value = inv.payInstructions || '';
    payInstrInp.placeholder = isUsd ? 'Pay via ACH transfer, Wire / SWIFT, or Check.' : 'Scan the UPI QR code or transfer via NEFT/IMPS.';
    const bankNameInp = document.getElementById('ed-bank-name');
    bankNameInp.value = inv.bankName || '';
    bankNameInp.placeholder = isUsd ? 'e.g. Mercury / Chase / Wise' : 'e.g. HDFC Bank';
    document.getElementById('ed-bank-holder').value = inv.bankHolder || '';
    document.getElementById('ed-bank-acct').value = inv.bankAcct || '';
    document.getElementById('ed-bank-ifsc').value = inv.bankIfsc || '';
    const ifscWrap = document.getElementById('ed-ifsc-wrap');
    const usdBankRow = document.getElementById('ed-bank-usd-row');
    if (ifscWrap) ifscWrap.hidden = isUsd;
    if (usdBankRow) usdBankRow.hidden = !isUsd;
    const achInp = document.getElementById('ed-bank-ach');
    const swiftInp = document.getElementById('ed-bank-swift');
    const zelleInp = document.getElementById('ed-bank-zelle');
    const payUrlInp = document.getElementById('ed-pay-url');
    if (achInp) achInp.value = inv.bankAch || '';
    if (swiftInp) swiftInp.value = inv.bankSwift || '';
    if (zelleInp) zelleInp.value = inv.bankZelle || '';
    if (payUrlInp) payUrlInp.value = isUsd ? (inv.payUrl || '') : '';

    // Customization
    document.getElementById('ed-template').value = inv.template || 'modern';
    const edCat = document.getElementById('ed-category');
    if (edCat) edCat.value = getInvoiceCategory(inv);
    document.getElementById('ed-heading-align').value = inv.headingAlign || 'right';
    document.getElementById('ed-logo-pos').value = inv.logoPos || 'left';
    document.getElementById('ed-show-sig').checked = inv.showSig !== false;
    document.getElementById('ed-show-ship').checked = Boolean(inv.showShip);
    document.getElementById('ed-show-bank').checked = Boolean(inv.showBank);
    document.getElementById('ed-show-notes').checked = inv.showNotes !== false;
    const declWrap = document.getElementById('ed-show-decl-wrap');
    const declChk = document.getElementById('ed-show-decl');
    if (declWrap) declWrap.hidden = isUsd || dt !== 'invoice';
    if (declChk) declChk.checked = !isUsd && Boolean(inv.showDeclaration);
    document.getElementById('ed-notes').value = inv.notes || '';
    document.getElementById('ed-sig-label').value = inv.signatoryLabel || 'Authorized Signatory';
    this.validateHints(inv);
  },
  validateHints(inv) {
    if (!inv) return;
    const isUsd = normalizeCurrency(inv.currency, 'INR') === 'USD';
    const eway = String(inv.ewayBill || '').trim();
    Utils.setFieldErr('ed-eway', 'ed-eway-err', (!isUsd && eway && !Utils.isValidEway(eway)) ? 'E-Way Bill should be 12 digits.' : '');
    const bizTax = String(inv.businessGstin || '').trim();
    Utils.setFieldErr('ed-biz-gstin', 'ed-biz-gstin-err',
      isUsd
        ? (bizTax && !Utils.isValidEin(bizTax) ? 'Format: XX-XXXXXXX (9 digits).' : '')
        : (bizTax && !Utils.isValidGstin(bizTax) ? 'GSTIN must be 15 chars (e.g. 29ABCDE1234F1Z5).' : ''));
    const bizPan = String(inv.businessPan || '').trim();
    Utils.setFieldErr('ed-biz-pan', 'ed-biz-pan-err', (!isUsd && bizPan && !Utils.isValidPan(bizPan)) ? 'Enter a 10-char PAN (ABCDE1234F) or Udyam #.' : '');
    const custTax = String(inv.clientGstin || '').trim();
    Utils.setFieldErr('ed-cust-gstin', 'ed-cust-gstin-err',
      isUsd
        ? (custTax && !Utils.isValidEin(custTax) ? 'Format: XX-XXXXXXX (9 digits).' : '')
        : (custTax && !Utils.isValidGstin(custTax) ? 'GSTIN must be 15 chars (e.g. 29ABCDE1234F1Z5).' : ''));
    const ifsc = String(inv.bankIfsc || '').trim();
    Utils.setFieldErr('ed-bank-ifsc', 'ed-bank-ifsc-err', (!isUsd && ifsc && !Utils.isValidIfsc(ifsc)) ? 'IFSC must be 11 chars (e.g. HDFC0000123).' : '');
    const upi = inv.qr && inv.qr.upiId ? String(inv.qr.upiId).trim() : '';
    Utils.setFieldErr('ed-qr-upi', 'ed-qr-upi-err', (!isUsd && upi && !Utils.isValidUpi(upi)) ? 'Enter a valid UPI ID (e.g. name@okaxis).' : '');
    const ach = String(inv.bankAch || '').trim();
    Utils.setFieldErr('ed-bank-ach', 'ed-bank-ach-err', (isUsd && ach && !Utils.isValidAch(ach)) ? 'ACH Routing must be 9 digits.' : '');
    const swift = String(inv.bankSwift || '').trim();
    Utils.setFieldErr('ed-bank-swift', 'ed-bank-swift-err', (isUsd && swift && !Utils.isValidSwift(swift)) ? 'SWIFT / BIC must be 8 or 11 chars.' : '');
    const pUrl = String(inv.payUrl || '').trim();
    Utils.setFieldErr('ed-pay-url', 'ed-pay-url-err', (isUsd && pUrl && !Utils.isValidPayUrl(pUrl)) ? 'Enter a valid https:// payment link.' : '');
  },
  renderPanelItems(inv) {
    const box = document.getElementById('ed-items-container');
    const isUsd = normalizeCurrency(inv.currency, 'INR') === 'USD';
    const noTax = inv.taxMode === 'none' || inv.taxMode === 'export_lut';
    const rateChoices = isUsd
      ? [['', 'Default (' + (inv.taxRate || 0) + '%)'], ['0', '0%'], ['5', '5%'], ['6', '6%'], ['7.5', '7.5%'], ['8.25', '8.25%'], ['10', '10%']]
      : [['', 'Default (' + (inv.taxRate || 0) + '%)'], ['0', '0%'], ['5', '5%'], ['12', '12%'], ['18', '18%'], ['28', '28%']];
    const rateOpts = (val) => {
      const cur = val === '' || val == null ? '' : String(val);
      return rateChoices.map(
        ([v, lbl]) => '<option value="' + v + '"' + (cur === v ? ' selected' : '') + '>' + lbl + '</option>'
      ).join('');
    };
    box.innerHTML = inv.items.map((it, idx) =>
      '<div class="editor-item-card" data-item-id="' + Utils.esc(it.id) + '">' +
        '<div class="editor-item-top">' +
          '<span class="editor-item-idx">ITEM ' + (idx + 1) + '</span>' +
          '<div style="display:flex;gap:3px">' +
            '<button type="button" class="btn-icon sm" data-it-up="' + Utils.esc(it.id) + '" title="Move up"' + (idx === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button type="button" class="btn-icon sm" data-it-dn="' + Utils.esc(it.id) + '" title="Move down"' + (idx === inv.items.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button type="button" class="btn-icon sm" data-it-rm="' + Utils.esc(it.id) + '" title="Remove">×</button>' +
          '</div>' +
        '</div>' +
        '<input class="input input-sm" data-it-field="description" placeholder="Item description" value="' + Utils.esc(it.description) + '" />' +
        '<div class="editor-item-grid">' +
          '<div class="field"><label class="field-label" style="font-size:10.5px">Qty</label><input type="number" min="0" step="any" class="input input-sm mono" data-it-field="quantity" value="' + Utils.esc(it.quantity) + '" /></div>' +
          '<div class="field"><label class="field-label" style="font-size:10.5px">Price</label><input type="number" min="0" step="any" class="input input-sm mono" data-it-field="rate" value="' + Utils.esc(it.rate) + '" /></div>' +
          '<div class="field"><label class="field-label" style="font-size:10.5px">Disc %</label><input type="number" min="0" max="100" step="0.5" class="input input-sm mono" data-it-field="discount" value="' + Utils.esc(it.discount || 0) + '" /></div>' +
        '</div>' +
        '<div class="editor-item-subgrid">' +
          '<div class="field"><label class="field-label" style="font-size:10.5px">' + (isUsd ? 'SKU / SAC' : 'HSN / SAC') + '</label><input class="input input-sm mono" data-it-field="hsn" placeholder="Optional" value="' + Utils.esc(it.hsn || '') + '" /></div>' +
          '<div class="field"><label class="field-label" style="font-size:10.5px">Unit</label><input class="input input-sm" data-it-field="unit" placeholder="' + (isUsd ? 'ea / hrs' : 'pcs / hrs') + '" value="' + Utils.esc(it.unit || '') + '" /></div>' +
          '<div class="field"><label class="field-label" style="font-size:10.5px">' + (isUsd ? 'Sales Tax %' : 'Item GST %') + '</label><select class="select select-sm mono" data-it-field="taxRate"' + (noTax ? ' disabled' : '') + '>' + rateOpts(it.taxRate) + '</select></div>' +
        '</div>' +
      '</div>'
    ).join('');
  },
  renderSheet(inv, targetSheetEl) {
    const sheet = targetSheetEl || document.getElementById('a4-sheet');
    if (!sheet) return;
    const isLiveSheet = sheet.id === 'a4-sheet';
    const tpl = inv.template || 'modern';
    const dt = getDocType(inv);
    const cur = normalizeCurrency(inv.currency, 'INR');
    const isUsd = cur === 'USD';
    const noTax = inv.taxMode === 'none' || inv.taxMode === 'export_lut';
    sheet.className = 'a4-sheet tpl-' + tpl + (isUsd ? ' is-letter' : '');
    applyInvoiceColorVars(sheet, inv);
    if (isLiveSheet && typeof ColorWheelUI !== 'undefined' && ColorWheelUI) {
      ColorWheelUI.syncFabDot(inv);
    }
    const t = Calc.invoice(inv);
    const invStatus = Calc.status(inv);
    const isPaidStamp = dt === 'invoice' && invStatus === 'paid';
    const qr = inv.qr || { enabled: false };
    const showQr = !isUsd && Boolean(qr.enabled) && dt !== 'credit_note';
    const payAmt = dt === 'invoice' ? (t.balance > 0 ? t.balance : t.netPayable) : t.grandTotal;

    const hasShip = Boolean(inv.showShip && (inv.clientShipping || (isUsd && inv.shippingMethod)));
    const hasDiscCol = inv.items.some((x) => Number(x.discount) > 0);
    const hasHsnCol = inv.items.some((x) => String(x.hsn || '').trim() !== '');
    const hasUnitVal = inv.items.some((x) => String(x.unit || '').trim() !== '');
    const hasRateCol = Boolean(t.hasMixedRates);
    const defaultRate = Math.max(0, Math.min(100, Number(inv.taxRate) || 0));

    const itemsRows = inv.items.map((it) => {
      const hasCustomRate = it.taxRate !== '' && it.taxRate != null && Number.isFinite(Number(it.taxRate));
      const itemRate = noTax ? 0 : (hasCustomRate ? Number(it.taxRate) : defaultRate);
      const qtyDisplay = Utils.esc(it.quantity) + (it.unit ? ' ' + Utils.esc(it.unit) : '');
      return '<tr>' +
        '<td>' + Utils.esc(it.description || '—') + '</td>' +
        (hasHsnCol ? '<td class="r mono-cell">' + Utils.esc(it.hsn || '—') + '</td>' : '') +
        '<td class="r mono-cell">' + qtyDisplay + '</td>' +
        '<td class="r mono-cell">' + Utils.esc(Utils.money(it.rate, cur)) + '</td>' +
        (hasDiscCol ? '<td class="r mono-cell">' + (Number(it.discount) > 0 ? it.discount + '%' : '—') + '</td>' : '') +
        (hasRateCol ? '<td class="r mono-cell">' + itemRate + '%</td>' : '') +
        '<td class="r mono-cell fw-600">' + Utils.esc(Utils.money(Calc.lineTotal(it), cur)) + '</td>' +
      '</tr>';
    }).join('');

    const bankText = [
      inv.bankHolder ? 'Account Name: ' + inv.bankHolder : '',
      inv.bankName ? 'Bank: ' + inv.bankName : '',
      inv.bankAcct ? 'Account #: ' + inv.bankAcct : '',
      !isUsd && inv.bankIfsc ? 'IFSC: ' + inv.bankIfsc : '',
      isUsd && inv.bankAch ? 'ACH Routing #: ' + inv.bankAch : '',
      isUsd && inv.bankSwift ? 'SWIFT / BIC: ' + inv.bankSwift : '',
      isUsd && inv.bankZelle ? 'Zelle: ' + inv.bankZelle : '',
      isUsd && inv.payUrl ? 'Pay Online: ' + inv.payUrl : '',
    ].filter(Boolean).join('\n');

    const sigLeft = Boolean(showQr && qr.zone === 'bottom-right');
    const showHsnTable = !isUsd && hasHsnCol && dt !== 'quote' && (t.taxTotal > 0 || inv.taxMode === 'export_lut' || inv.reverseCharge);
    const hsnRows = showHsnTable
      ? t.hsnSummary.map((h) =>
          '<tr><td>' + Utils.esc(h.hsn) + '</td><td>' + h.rate + '%</td><td>' + Utils.esc(Utils.money(h.taxable, cur)) + '</td>' +
          (inv.taxMode === 'cgst_sgst'
            ? '<td>' + Utils.esc(Utils.money(h.cgst, cur)) + '</td><td>' + Utils.esc(Utils.money(h.sgst, cur)) + '</td>'
            : '<td>' + Utils.esc(Utils.money(h.igst, cur)) + '</td>') +
          '<td class="fw-600">' + Utils.esc(Utils.money(h.totalTax, cur)) + '</td></tr>'
        ).join('')
      : '';
    const hsnTotalRow = (showHsnTable && t.hsnSummary.length > 0)
      ? '<tfoot><tr><td>Total</td><td></td><td>' + Utils.esc(Utils.money(t.taxable, cur)) + '</td>' +
        (inv.taxMode === 'cgst_sgst'
          ? '<td>' + Utils.esc(Utils.money(t.cgst, cur)) + '</td><td>' + Utils.esc(Utils.money(t.sgst, cur)) + '</td>'
          : '<td>' + Utils.esc(Utils.money(t.igst, cur)) + '</td>') +
        '<td>' + Utils.esc(Utils.money(t.taxTotal, cur)) + '</td></tr></tfoot>'
      : '';

    const bizTaxLabel = isUsd ? 'EIN / Tax ID' : 'GSTIN';
    const custTaxLabel = isUsd ? 'EIN / Tax ID' : 'GSTIN';
    const bizStateLabel = !isUsd ? formatPosOption(extractStateCodeFromPosOrGstin(inv.businessGstin)) : '';
    const custStateLabel = !isUsd ? formatPosOption(extractStateCodeFromPosOrGstin(inv.clientGstin)) : '';
    const dueBoxLbl = dt === 'quote' ? 'Estimated Total'
      : dt === 'credit_note' ? 'Credit Amount'
      : (t.paidAmount > 0 && t.balance > 0 ? 'Balance Due' : 'Amount Due');
    const dueBoxVal = dt === 'invoice' ? t.balance : t.grandTotal;
    const grandLbl = dt === 'quote' ? 'Quote Total' : dt === 'credit_note' ? 'Total Credit' : 'Total Payable';
    const showTaxableRow = t.discountAmount > 0 || (!isUsd && inv.taxMode !== 'none' && dt === 'invoice');
    const usTaxDisplayLabel = isUsd && inv.taxLabel ? String(inv.taxLabel).trim() : 'Sales Tax';

    sheet.innerHTML =
      '<div class="a4-header' + (inv.logoPos === 'right' ? ' logo-right' : '') + '">' +
        '<div class="a4-biz-col">' +
          (inv.logoDataUrl ? '<img src="' + Utils.esc(inv.logoDataUrl) + '" class="a4-logo-img" alt="Logo" />' : '') +
          '<div class="a4-biz-name">' + Utils.esc(inv.businessName || 'Your Business Name') + '</div>' +
          (inv.businessAddress ? '<div class="a4-biz-text">' + Utils.esc(inv.businessAddress) + '</div>' : '') +
          (inv.businessEmail || inv.businessPhone ? '<div class="a4-biz-text">' + Utils.esc([inv.businessEmail, inv.businessPhone].filter(Boolean).join(' · ')) + '</div>' : '') +
          (inv.businessGstin ? '<div class="a4-biz-text mono">' + bizTaxLabel + ': ' + Utils.esc(inv.businessGstin) + '</div>' : '') +
          (bizStateLabel ? '<div class="a4-biz-text mono">State: ' + Utils.esc(bizStateLabel) + '</div>' : '') +
          (!isUsd && inv.businessPan ? '<div class="a4-biz-text mono">PAN / Reg: ' + Utils.esc(inv.businessPan) + '</div>' : '') +
        '</div>' +
        '<div class="a4-meta-col">' +
          '<div class="a4-heading-bar align-' + Utils.esc(inv.headingAlign || 'right') + '"><div class="a4-doc-title">' + Utils.esc(inv.title || 'INVOICE') + '</div></div>' +
          '<table class="a4-meta-table">' +
            '<tr><td>Number</td><td>' + Utils.esc(inv.invoiceNumber || '—') + '</td></tr>' +
            '<tr><td>Issue Date</td><td>' + Utils.esc(Utils.fmtDate(inv.issueDate)) + '</td></tr>' +
            '<tr><td>' + (dt === 'quote' ? 'Valid Until' : 'Due Date') + '</td><td>' + Utils.esc(Utils.fmtDate(inv.dueDate)) + '</td></tr>' +
            (inv.paymentTerms && inv.paymentTerms !== 'Custom' ? '<tr><td>Terms</td><td>' + Utils.esc(inv.paymentTerms) + '</td></tr>' : '') +
            (inv.poNumber ? '<tr><td>PO #</td><td>' + Utils.esc(inv.poNumber) + '</td></tr>' : '') +
            (!isUsd && inv.ewayBill && dt !== 'credit_note' ? '<tr><td>E-Way Bill #</td><td>' + Utils.esc(inv.ewayBill) + '</td></tr>' : '') +
            (!isUsd && inv.placeOfSupply ? '<tr><td>Place of Supply</td><td>' + Utils.esc(inv.placeOfSupply) + '</td></tr>' : '') +
            (!isUsd && inv.reverseCharge ? '<tr><td>Reverse Charge</td><td>Yes</td></tr>' : '') +
            '<tr><td>Currency</td><td>' + cur + '</td></tr>' +
            (dt === 'credit_note' && inv.refInvoiceNumber ? '<tr><td>Ref Invoice</td><td>' + Utils.esc(inv.refInvoiceNumber) + '</td></tr>' : '') +
          '</table>' +
        '</div>' +
      '</div>' +

      (dt === 'credit_note' && inv.creditReason
        ? '<div class="a4-ref-note"><strong>Reason for Credit Note:</strong> ' + Utils.esc(inv.creditReason) + '</div>'
        : '') +

      '<div class="a4-parties' + (hasShip ? '' : ' no-ship') + '">' +
        '<div>' +
          '<div class="a4-party-lbl">' + (dt === 'credit_note' ? 'ISSUED TO' : 'BILL TO') + '</div>' +
          '<div class="a4-party-name">' + Utils.esc(inv.clientName || 'Customer Name') + '</div>' +
          (inv.clientCompany ? '<div class="a4-party-text fw-500">' + Utils.esc(inv.clientCompany) + '</div>' : '') +
          (inv.clientAddress ? '<div class="a4-party-text">' + Utils.esc(inv.clientAddress) + '</div>' : '') +
          (inv.clientEmail || inv.clientPhone ? '<div class="a4-party-text">' + Utils.esc([inv.clientEmail, inv.clientPhone].filter(Boolean).join(' · ')) + '</div>' : '') +
          (inv.clientGstin ? '<div class="a4-party-text mono">' + custTaxLabel + ': ' + Utils.esc(inv.clientGstin) + '</div>' : '') +
          (custStateLabel ? '<div class="a4-party-text mono">State: ' + Utils.esc(custStateLabel) + '</div>' : '') +
          (isUsd && inv.taxExempt ? '<div class="a4-exempt-tag">Tax Exempt' + (inv.resaleCert ? ' · Cert #' + Utils.esc(inv.resaleCert) : '') + '</div>' : '') +
        '</div>' +
        (hasShip ? '<div><div class="a4-party-lbl">SHIP TO</div>' + (inv.clientShipping ? '<div class="a4-party-text">' + Utils.esc(inv.clientShipping) + '</div>' : '') + (isUsd && inv.shippingMethod ? '<div class="a4-party-text">Method: ' + Utils.esc(inv.shippingMethod) + '</div>' : '') + '</div>' : '') +
        '<div class="a4-due-box">' +
          '<div class="a4-due-lbl">' + dueBoxLbl + '</div>' +
          '<div class="a4-due-val">' + Utils.esc(Utils.money(dueBoxVal, cur)) + '</div>' +
          (isPaidStamp ? '<div class="a4-paid-stamp">PAID IN FULL</div>' : '') +
        '</div>' +
      '</div>' +

      '<div class="a4-table-wrap">' +
        '<table class="a4-table">' +
          '<thead><tr><th>ITEM / DESCRIPTION</th>' +
          (hasHsnCol ? '<th class="r" style="width:74px">' + (isUsd ? 'SKU' : 'HSN/SAC') + '</th>' : '') +
          '<th class="r" style="width:' + (hasUnitVal ? '74px' : '56px') + '">QTY</th><th class="r" style="width:98px">RATE</th>' +
          (hasDiscCol ? '<th class="r" style="width:52px">DISC</th>' : '') +
          (hasRateCol ? '<th class="r" style="width:54px">' + (isUsd ? 'TAX' : 'GST') + '</th>' : '') +
          '<th class="r" style="width:108px">AMOUNT</th></tr></thead>' +
          '<tbody>' + itemsRows + '</tbody>' +
        '</table>' +
      '</div>' +

      '<div class="a4-summary-grid">' +
        '<div class="a4-left-info">' +
          (inv.showAmountWords !== false ? '<div class="a4-amount-words"><strong>Amount in Words:</strong><br/>' + Utils.esc(Utils.amountInWords(!isUsd && t.tdsAmount > 0 ? t.netPayable : t.grandTotal, cur)) + '</div>' : '') +
          (!isUsd && inv.reverseCharge ? '<div class="a4-exempt-tag">Tax Payable on Reverse Charge (RCM)</div>' : '') +
          (!isUsd && inv.taxMode === 'export_lut' ? '<div class="a4-exempt-tag">Supply meant for export under LUT/Bond without payment of IGST' + (inv.lutNumber ? ' · LUT #' + Utils.esc(inv.lutNumber) : '') + '</div>' : '') +
          (inv.showNotes && inv.notes ? '<div><div class="a4-block-lbl">NOTES / TERMS</div><div class="a4-block-text">' + Utils.esc(inv.notes) + '</div></div>' : '') +
          (inv.payInstructions && dt !== 'credit_note' ? '<div><div class="a4-block-lbl">PAYMENT INSTRUCTIONS</div><div class="a4-block-text">' + Utils.esc(inv.payInstructions) + (isUsd && inv.payUrl && !inv.showBank ? '\nPay Online: ' + Utils.esc(inv.payUrl) : '') + '</div></div>' : '') +
          (inv.showBank && bankText && dt !== 'credit_note' ? '<div><div class="a4-block-lbl">' + (isUsd ? 'US BANK / ACH & WIRE DETAILS' : 'BANK DETAILS') + '</div><div class="a4-block-text mono">' + Utils.esc(bankText) + '</div></div>' : '') +
        '</div>' +

        '<div class="a4-totals-box">' +
          '<div class="a4-tot-row"><span>Subtotal</span><span class="v">' + Utils.esc(Utils.money(t.subtotal, cur)) + '</span></div>' +
          (t.discountAmount > 0 ? '<div class="a4-tot-row"><span>Discount' + (inv.discountMode === 'percent' ? ' (' + inv.discountValue + '%)' : '') + '</span><span class="v">-' + Utils.esc(Utils.money(t.discountAmount, cur)) + '</span></div>' : '') +
          (showTaxableRow ? '<div class="a4-tot-row"><span>' + (isUsd ? 'Taxable Subtotal' : 'Taxable Value') + '</span><span class="v">' + Utils.esc(Utils.money(t.taxable, cur)) + '</span></div>' : '') +
          (!isUsd && inv.taxMode === 'cgst_sgst'
            ? '<div class="a4-tot-row"><span>CGST' + (hasRateCol ? '' : ' (' + (inv.taxRate / 2) + '%)') + '</span><span class="v">' + Utils.esc(Utils.money(t.cgst, cur)) + '</span></div>' +
              '<div class="a4-tot-row"><span>SGST' + (hasRateCol ? '' : ' (' + (inv.taxRate / 2) + '%)') + '</span><span class="v">' + Utils.esc(Utils.money(t.sgst, cur)) + '</span></div>'
            : '') +
          (!isUsd && inv.taxMode === 'igst'
            ? '<div class="a4-tot-row"><span>IGST' + (hasRateCol ? '' : ' (' + inv.taxRate + '%)') + '</span><span class="v">' + Utils.esc(Utils.money(t.igst, cur)) + '</span></div>'
            : '') +
          (isUsd && inv.taxMode === 'sales_tax'
            ? '<div class="a4-tot-row"><span>' + Utils.esc(usTaxDisplayLabel) + (hasRateCol ? '' : ' (' + inv.taxRate + '%)') + '</span><span class="v">' + Utils.esc(Utils.money(t.salesTax, cur)) + '</span></div>'
            : '') +
          (isUsd && t.shippingCharge > 0
            ? '<div class="a4-tot-row"><span>Shipping' + (inv.shippingMethod ? ' (' + Utils.esc(inv.shippingMethod) + ')' : ' &amp; Handling') + '</span><span class="v">' + Utils.esc(Utils.money(t.shippingCharge, cur)) + '</span></div>'
            : '') +
          (!isUsd && Math.abs(t.roundOff) > 0.001
            ? '<div class="a4-tot-row"><span>Round Off</span><span class="v">' + (t.roundOff > 0 ? '+' : '') + Utils.esc(t.roundOff.toFixed(2)) + '</span></div>'
            : '') +
          '<div class="a4-tot-grand"><span class="l">' + grandLbl + '</span><span class="v">' + Utils.esc(Utils.money(t.grandTotal, cur)) + '</span></div>' +
          (!isUsd && t.tdsAmount > 0
            ? '<div class="a4-tot-row"><span>' + Utils.esc(inv.tdsLabel || 'TDS') + ' (' + t.tdsRate + '%)</span><span class="v">-' + Utils.esc(Utils.money(t.tdsAmount, cur)) + '</span></div>' +
              '<div class="a4-tot-row fw-700" style="color:var(--tpl-ink)"><span>Net Payable</span><span class="v">' + Utils.esc(Utils.money(t.netPayable, cur)) + '</span></div>'
            : '') +
          (t.creditedAmount > 0
            ? '<div class="a4-tot-row"><span>Credit Notes Applied</span><span class="v">-' + Utils.esc(Utils.money(t.creditedAmount, cur)) + '</span></div>'
            : '') +
          (dt === 'invoice' && (t.recordedPaid > 0 || t.creditedAmount > 0)
            ? (t.recordedPaid > 0 ? '<div class="a4-tot-row"><span>Paid</span><span class="v">-' + Utils.esc(Utils.money(t.recordedPaid, cur)) + '</span></div>' : '') +
              '<div class="a4-tot-row fw-700" style="color:var(--tpl-ink)"><span>Balance Due</span><span class="v">' + Utils.esc(Utils.money(t.balance, cur)) + '</span></div>'
            : '') +
        '</div>' +
      '</div>' +

      (hsnRows
        ? '<div class="a4-hsn-wrap"><div class="a4-hsn-title">HSN / SAC Tax Summary</div>' +
            '<table class="a4-hsn-table"><thead><tr><th>HSN/SAC</th><th>Rate</th><th>Taxable</th>' +
            (inv.taxMode === 'cgst_sgst' ? '<th>CGST</th><th>SGST</th>' : '<th>IGST</th>') +
            '<th>Total Tax</th></tr></thead><tbody>' + hsnRows + '</tbody>' + hsnTotalRow + '</table></div>'
        : '') +

      (!isUsd && dt === 'invoice' && inv.showDeclaration
        ? '<div class="a4-declaration"><strong>Declaration:</strong> We declare that this invoice shows the actual price of the goods/services described and that all particulars are true and correct.</div>'
        : '') +

      (inv.showSig !== false
        ? '<div class="a4-sign-row' + (sigLeft ? ' is-left' : '') + '"><div class="a4-sign-box">' +
            (inv.signatureDataUrl ? '<img src="' + Utils.esc(inv.signatureDataUrl) + '" class="a4-sign-img" alt="Signature" />' : '') +
            '<div class="a4-sign-line">' + Utils.esc(inv.signatoryLabel || 'Authorized Signatory') + '</div>' +
          '</div></div>'
        : '') +

      (showQr
        ? '<div' + (isLiveSheet ? ' id="live-qr-card"' : '') + ' class="a4-qr-card" style="left:' + (qr.x || 52) + 'px;top:' + (qr.y || 900) + 'px">' +
            '<div class="a4-qr-grip no-print"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="5 9 2 12 5 15"/><polyline points="9 5 12 2 15 5"/><polyline points="15 19 12 22 9 19"/><polyline points="19 9 22 12 19 15"/><line x1="2" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="22"/></svg></div>' +
            '<div' + (isLiveSheet ? ' id="live-qr-svg"' : ' data-qr-svg="1"') + ' class="a4-qr-svg" style="width:' + (qr.size || 112) + 'px;height:' + (qr.size || 112) + 'px"></div>' +
            '<div class="a4-qr-cap" style="max-width:' + (qr.size || 112) + 'px">' + Utils.esc(qr.caption || 'Scan to pay via UPI') + '</div>' +
            '<div class="a4-qr-amt">' + Utils.esc(Utils.money(payAmt, cur)) + '</div>' +
          '</div>'
        : '');

    // Render UPI QR SVG in browser for INR invoices only
    if (showQr) {
      const box = isLiveSheet ? document.getElementById('live-qr-svg') : sheet.querySelector('[data-qr-svg]');
      const uri = Calc.upiUri(qr, inv.businessName, payAmt, inv.invoiceNumber);
      const seq = isLiveSheet ? (++state.qrSeq) : 0;
      if (window.__MintQR && uri && box) {
        window.__MintQR.toString(uri, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#222222', light: '#FFFFFF' } }, (err, svg) => {
          if (isLiveSheet && seq !== state.qrSeq) return;
          if (!box) return;
          box.innerHTML = err || !svg ? '<div class="a4-qr-placeholder">name@upi</div>' : svg;
        });
      } else if (box) {
        box.innerHTML = '<div class="a4-qr-placeholder">name@upi</div>';
      }
      if (isLiveSheet) this.bindQrDrag();
    }
  },
  bindQrDrag() {
    const card = document.getElementById('live-qr-card');
    if (!card) return;
    card.addEventListener('pointerdown', (e) => {
      const inv = this.active();
      if (!inv) return;
      e.preventDefault();
      card.setPointerCapture(e.pointerId);
      state.drag = { pid: e.pointerId, sx: e.clientX, sy: e.clientY, ox: inv.qr.x, oy: inv.qr.y };
      card.classList.add('is-dragging');
    });
    card.addEventListener('pointermove', (e) => {
      if (!state.drag || state.drag.pid !== e.pointerId) return;
      const inv = this.active();
      if (!inv) return;
      const dx = (e.clientX - state.drag.sx) / state.canvasScale;
      const dy = (e.clientY - state.drag.sy) / state.canvasScale;
      const next = Calc.clampQr(state.drag.ox + dx, state.drag.oy + dy, inv.qr.size, inv);
      inv.qr.zone = 'custom';
      inv.qr.x = next.x;
      inv.qr.y = next.y;
      card.style.left = next.x + 'px';
      card.style.top = next.y + 'px';
    });
    const finish = (e) => {
      if (!state.drag || state.drag.pid !== e.pointerId) return;
      state.drag = null;
      card.classList.remove('is-dragging');
      if (card.hasPointerCapture(e.pointerId)) card.releasePointerCapture(e.pointerId);
      const inv = this.active();
      if (inv) {
        this.touch(inv);
        document.querySelectorAll('[data-ed-snap]').forEach((b) => {
          b.classList.toggle('btn-mint', b.getAttribute('data-ed-snap') === inv.qr.zone);
          b.classList.toggle('btn-secondary', b.getAttribute('data-ed-snap') !== inv.qr.zone);
        });
      }
    };
    card.addEventListener('pointerup', finish);
    card.addEventListener('pointercancel', finish);
  },
  updateScale() {
    if (state.route !== 'editor') return;
    const stage = document.getElementById('studio-stage');
    const outer = document.getElementById('a4-outer-box');
    const frame = document.getElementById('a4-scale-frame');
    if (!stage.clientWidth) return;
    const dims = getSheetDims(this.active());
    const cs = window.getComputedStyle(stage);
    const padX = (parseFloat(cs.paddingLeft) || 12) + (parseFloat(cs.paddingRight) || 12);
    const avail = Math.max(220, stage.clientWidth - padX - 4);
    const next = state.zoomMode === 'fit'
      ? Math.min(1.05, Math.max(0.32, avail / dims.w))
      : Number(state.zoomMode);
    state.canvasScale = next;
    outer.style.width = Math.round(dims.w * next) + 'px';
    outer.style.height = Math.round(dims.h * next) + 'px';
    frame.style.transform = 'scale(' + next + ')';
  },
  print() {
    const inv = this.active();
    const isUsd = inv && normalizeCurrency(inv.currency, 'INR') === 'USD';
    syncPrintPageSize(isUsd);
    const prevTitle = document.title;
    document.title = (inv && inv.invoiceNumber) || 'Invoice';
    document.body.classList.add('printing-invoice');
    window.print();
    setTimeout(() => {
      document.body.classList.remove('printing-invoice');
      document.title = prevTitle;
    }, 300);
  },
  _loadScript(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector('script[src="' + src + '"]')) { resolve(); return; }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.crossOrigin = 'anonymous';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('load-failed'));
      document.head.appendChild(s);
    });
  },
  async buildPdf(inv) {
    if (!inv) return null;
    if (!window.html2canvas) {
      await this._loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    }
    if (!window.jspdf || !window.jspdf.jsPDF) {
      await this._loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    }
    const dims = getSheetDims(inv);
    const isUsd = normalizeCurrency(inv.currency, 'INR') === 'USD';
    const useActiveSheet = state.route === 'editor' && state.activeInvoiceId === inv.id && document.getElementById('a4-sheet');
    let captureEl = useActiveSheet ? document.getElementById('a4-sheet') : null;
    let tempHost = null;
    if (!captureEl) {
      tempHost = document.createElement('div');
      tempHost.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + dims.w + 'px;background:#FFFFFF;z-index:-1;pointer-events:none;';
      captureEl = document.createElement('div');
      tempHost.appendChild(captureEl);
      document.body.appendChild(tempHost);
      this.renderSheet(inv, captureEl);
      await new Promise((r) => setTimeout(r, 90));
    }
    const resolvedPdfColors = getResolvedInvoiceColors(inv);
    try {
      const canvas = await window.html2canvas(captureEl, {
        scale: 2,
        useCORS: true,
        backgroundColor: resolvedPdfColors.paper || '#FFFFFF',
        width: dims.w,
        height: Math.max(dims.h, captureEl.scrollHeight),
        windowWidth: dims.w,
        onclone: (doc) => {
          doc.body.classList.add('pdf-capturing');
          const frame = doc.getElementById('a4-scale-frame');
          const outer = doc.getElementById('a4-outer-box');
          if (frame) frame.style.transform = 'none';
          if (outer) { outer.style.width = dims.w + 'px'; outer.style.height = 'auto'; }
        },
      });
      const imgData = canvas.toDataURL('image/jpeg', 0.94);
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: dims.jsPdfFormat });
      const pdfW = isUsd ? 215.9 : 210;
      const pageH = isUsd ? 279.4 : 297;
      const pdfH = (canvas.height * pdfW) / canvas.width;
      let heightLeft = pdfH;
      let position = 0;
      pdf.addImage(imgData, 'JPEG', 0, position, pdfW, pdfH, undefined, 'FAST');
      heightLeft -= pageH;
      while (heightLeft > 2) {
        position = heightLeft - pdfH;
        pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 0, position, pdfW, pdfH, undefined, 'FAST');
        heightLeft -= pageH;
      }
      const fname = Utils.safeFilename((inv.invoiceNumber || 'Document') + (inv.clientName ? '-' + inv.clientName : '')) + '.pdf';
      const blob = pdf.output('blob');
      return { pdf, blob, fname };
    } finally {
      if (tempHost) tempHost.remove();
    }
  },
  async downloadPdfFor(invId) {
    const inv = invId ? state.data.invoices.find((x) => x.id === invId) : this.active();
    if (!inv) return;
    const isToolbar = state.route === 'editor' && state.activeInvoiceId === inv.id;
    const btn = isToolbar ? document.getElementById('ed-pdf-btn') : null;
    const lbl = isToolbar ? document.getElementById('ed-pdf-btn-label') : null;
    if (btn) btn.disabled = true;
    if (lbl) lbl.textContent = 'Generating…';
    if (!isToolbar) UI.toast('Preparing PDF for ' + (inv.invoiceNumber || 'document') + '…');
    try {
      const res = await this.buildPdf(inv);
      if (!res) return;
      res.pdf.save(res.fname);
      UI.toast('Downloaded ' + res.fname);
    } catch {
      if (isToolbar) {
        UI.toast('Direct PDF unavailable right now — opening Print to PDF.');
        this.print();
      } else {
        state.activeInvoiceId = inv.id;
        Router.go('editor');
        setTimeout(() => this.print(), 250);
      }
    } finally {
      if (btn) btn.disabled = false;
      if (lbl) lbl.textContent = 'Download PDF';
    }
  },
  async downloadPdf() {
    const inv = this.active();
    if (inv) await this.downloadPdfFor(inv.id);
  },
  async sharePdf(invId) {
    const inv = invId ? state.data.invoices.find((x) => x.id === invId) : this.active();
    if (!inv) return;
    try {
      const res = await this.buildPdf(inv);
      if (!res) return;
      const file = new File([res.blob], res.fname, { type: 'application/pdf' });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: (inv.invoiceNumber || 'Invoice') + ' · ' + (inv.businessName || 'InvoiceMafia'),
          text: Share.buildMessage(inv),
        });
        UI.toast('Shared ' + res.fname);
        return;
      }
      res.pdf.save(res.fname);
      UI.toast('Saved ' + res.fname + ' — attach it in Email or WhatsApp.');
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      await this.downloadPdfFor(inv.id);
    }
  },
};


export const ColorWheelUI = (() => {
  let fabBtn = null;
  let popover = null;
  let rolesWrap = null;
  let wheelWrap = null;
  let wheelCanvas = null;
  let wheelThumb = null;
  let valSlider = null;
  let valPctEl = null;
  let transSlider = null;
  let transPctEl = null;
  let roleLblEl = null;
  let previewChip = null;
  let hexInput = null;
  let swatchesWrap = null;
  let resetBtn = null;
  let closeBtn = null;
  let inited = false;

  let isOpen = false;
  let activeRole = 'primary';
  let curHsv = { h: 200, s: 99, v: 78 };
  let wheelDrawn = false;
  let draggingWheel = false;

  const QUICK_PALETTE = [
    '#0284C7', '#1D4ED8', '#4F46E5', '#6D28D9', '#BE185D', '#E11D48',
    '#EA580C', '#D97706', '#14A44A', '#0D9488', '#0F172A', '#FFFFFF',
  ];

  function drawWheel() {
    if (wheelDrawn || !wheelCanvas) return;
    wheelDrawn = true;
    const w = wheelCanvas.width;
    const h = wheelCanvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const radius = w / 2 - 2;
    const ctx = wheelCanvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    const data = img.data;

    for (let y = 0; y < h; y++) {
      const dy = y - cy;
      for (let x = 0; x < w; x++) {
        const dx = x - cx;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > radius + 1.2) continue;
        const sat = Math.min(100, (dist / radius) * 100);
        let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (deg < 0) deg += 360;
        const { r, g, b } = hsvToRgb(deg, sat, 100);
        const alpha = dist <= radius ? 255 : Math.max(0, Math.round((1.2 - (dist - radius)) * 212));
        const idx = (y * w + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = alpha;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function syncFabDot(inv) {
    if (!fabBtn) return;
    const activeInv = inv || Editor.active();
    const colors = getResolvedInvoiceColors(activeInv);
    const trans = getResolvedInvoiceTransparency(activeInv);
    const cssColor = getCssColorValue(colors[activeRole] || colors.primary, trans[activeRole] || 0);
    fabBtn.style.setProperty('--fab-active-color', cssColor);
  }

  function renderRoleButtons(inv) {
    if (!rolesWrap) return;
    const colors = getResolvedInvoiceColors(inv);
    const trans = getResolvedInvoiceTransparency(inv);
    rolesWrap.innerHTML = COLOR_ROLES.map((r) => {
      const isActive = r.key === activeRole;
      const dotColor = getCssColorValue(colors[r.key], trans[r.key]);
      return '<button type="button" class="ed-color-role-btn' + (isActive ? ' is-active' : '') + '" data-color-role="' + r.key + '" role="tab" aria-selected="' + String(isActive) + '">' +
        '<span class="ed-color-role-dot" style="--role-dot-color:' + Utils.esc(dotColor) + '"></span>' +
        '<span class="ed-color-role-name">' + Utils.esc(r.label) + '</span>' +
      '</button>';
    }).join('');
  }

  function renderSwatches(inv, activeHex) {
    if (!swatchesWrap) return;
    const tplDef = getDefaultTemplatePalette((inv && inv.template) || 'modern');
    const merged = Array.from(new Set([
      tplDef.primary,
      tplDef.secondary,
      tplDef.tertiary,
      tplDef.tint,
    ].concat(QUICK_PALETTE))).slice(0, 12);

    swatchesWrap.innerHTML = merged.map((hex) =>
      '<button type="button" class="ed-color-swatch' + (hex === activeHex ? ' is-selected' : '') + '" data-color-swatch="' + hex + '" style="background:' + hex + '" title="' + hex + '" aria-label="Select ' + hex + '"></button>'
    ).join('');
  }

  function syncWheelControls(hex, transPct) {
    const norm = normalizeHex(hex) || '#0284C7';
    const tPct = Math.max(0, Math.min(100, Math.round(Number(transPct) || 0)));
    const rgbaVal = getCssColorValue(norm, tPct);
    const roleMeta = COLOR_ROLES.find((r) => r.key === activeRole) || COLOR_ROLES[0];
    if (roleLblEl) roleLblEl.textContent = roleMeta.fullLabel;
    if (previewChip) previewChip.style.setProperty('--chip-color', rgbaVal);
    if (hexInput && document.activeElement !== hexInput) hexInput.value = norm;

    const clampedV = Math.max(8, Math.min(100, curHsv.v));
    if (valSlider) {
      valSlider.value = String(clampedV);
      const fullHueHex = hsvToHex(curHsv.h, curHsv.s, 100);
      valSlider.style.background = 'linear-gradient(90deg, #141414 0%, ' + fullHueHex + ' 100%)';
    }
    if (valPctEl) valPctEl.textContent = clampedV + '%';

    if (transSlider) {
      transSlider.value = String(tPct);
      const rgb = hexToRgbStr(norm);
      transSlider.style.background = 'linear-gradient(90deg, ' + norm + ' 0%, rgba(' + rgb + ', 0) 100%), repeating-conic-gradient(#d4d4d8 0% 25%, #ffffff 0% 50%) 0 0 / 10px 10px';
    }
    if (transPctEl) transPctEl.textContent = tPct + '%';

    if (wheelWrap && wheelThumb) {
      const size = wheelWrap.clientWidth || 152;
      const r = (size / 2 - 2) * (Math.min(100, curHsv.s) / 100);
      const rad = (curHsv.h * Math.PI) / 180;
      const tx = size / 2 + Math.cos(rad) * r;
      const ty = size / 2 + Math.sin(rad) * r;
      wheelThumb.style.left = tx + 'px';
      wheelThumb.style.top = ty + 'px';
      wheelThumb.style.background = norm;
    }
  }

  function refresh(inv) {
    const activeInv = inv || Editor.active();
    if (!activeInv) return;
    const colors = getResolvedInvoiceColors(activeInv);
    const trans = getResolvedInvoiceTransparency(activeInv);
    const hex = colors[activeRole] || colors.primary;
    const tPct = trans[activeRole] || 0;
    curHsv = hexToHsv(hex);
    syncFabDot(activeInv);
    if (!isOpen) return;
    drawWheel();
    renderRoleButtons(activeInv);
    syncWheelControls(hex, tPct);
    renderSwatches(activeInv, hex);
  }

  function applyColorHex(hex, commit) {
    const inv = Editor.active();
    if (!inv) return;
    const norm = normalizeHex(hex);
    if (!norm) return;
    if (!inv.colors || typeof inv.colors !== 'object') inv.colors = {};
    inv.colors[activeRole] = norm;
    const tPct = getResolvedInvoiceTransparency(inv)[activeRole] || 0;
    applyInvoiceColorVars(document.getElementById('a4-sheet'), inv);
    syncFabDot(inv);
    const dot = rolesWrap ? rolesWrap.querySelector('[data-color-role="' + activeRole + '"] .ed-color-role-dot') : null;
    if (dot) dot.style.setProperty('--role-dot-color', getCssColorValue(norm, tPct));
    syncWheelControls(norm, tPct);
    renderSwatches(inv, norm);
    if (commit) Editor.touch(inv);
  }

  function applyTransparency(rawPct, commit) {
    const inv = Editor.active();
    if (!inv) return;
    const tPct = Math.max(0, Math.min(100, Math.round(Number(rawPct) || 0)));
    if (!inv.colorTransparency || typeof inv.colorTransparency !== 'object') inv.colorTransparency = {};
    if (tPct > 0) {
      inv.colorTransparency[activeRole] = tPct;
    } else {
      delete inv.colorTransparency[activeRole];
      if (Object.keys(inv.colorTransparency).length === 0) delete inv.colorTransparency;
    }
    const colors = getResolvedInvoiceColors(inv);
    const hex = colors[activeRole] || colors.primary;
    applyInvoiceColorVars(document.getElementById('a4-sheet'), inv);
    syncFabDot(inv);
    const dot = rolesWrap ? rolesWrap.querySelector('[data-color-role="' + activeRole + '"] .ed-color-role-dot') : null;
    if (dot) dot.style.setProperty('--role-dot-color', getCssColorValue(hex, tPct));
    syncWheelControls(hex, tPct);
    if (commit) Editor.touch(inv);
  }

  function pickWheelPoint(clientX, clientY, commit) {
    if (!wheelWrap) return;
    const rect = wheelWrap.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(10, rect.width / 2 - 2);
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const sat = Math.round(Math.min(100, (dist / maxR) * 100));
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    const nextH = Math.round(deg);
    const nextV = Math.max(8, curHsv.v < 18 && sat > 22 ? 88 : curHsv.v);
    curHsv = { h: nextH, s: sat, v: nextV };
    applyColorHex(hsvToHex(curHsv.h, curHsv.s, curHsv.v), commit);
  }

  function open() {
    const inv = Editor.active();
    if (!inv || !popover || !fabBtn) return;
    isOpen = true;
    popover.hidden = false;
    fabBtn.classList.add('is-color-open');
    fabBtn.setAttribute('aria-expanded', 'true');
    refresh(inv);
  }

  function close() {
    if (!popover || !fabBtn) return;
    isOpen = false;
    popover.hidden = true;
    fabBtn.classList.remove('is-color-open');
    fabBtn.setAttribute('aria-expanded', 'false');
  }

  function init() {
    if (inited) return;
    inited = true;
    fabBtn = document.getElementById('ed-fab-color');
    popover = document.getElementById('ed-color-popover');
    rolesWrap = document.getElementById('ed-color-roles');
    wheelWrap = document.getElementById('ed-color-wheel-wrap');
    wheelCanvas = document.getElementById('ed-color-wheel');
    wheelThumb = document.getElementById('ed-color-wheel-thumb');
    valSlider = document.getElementById('ed-color-val-slider');
    valPctEl = document.getElementById('ed-color-val-pct');
    transSlider = document.getElementById('ed-color-trans-slider');
    transPctEl = document.getElementById('ed-color-trans-pct');
    roleLblEl = document.getElementById('ed-color-active-role-lbl');
    previewChip = document.getElementById('ed-color-preview-chip');
    hexInput = document.getElementById('ed-color-hex-input');
    swatchesWrap = document.getElementById('ed-color-swatches');
    resetBtn = document.getElementById('ed-color-reset-btn');
    closeBtn = document.getElementById('ed-color-close-btn');
    if (fabBtn) {
      fabBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (isOpen) close();
        else open();
      });
    }
    if (closeBtn) closeBtn.addEventListener('click', () => close());

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        const inv = Editor.active();
        if (!inv) return;
        delete inv.colors;
        delete inv.colorTransparency;
        applyInvoiceColorVars(document.getElementById('a4-sheet'), inv);
        Editor.touch(inv);
        refresh(inv);
        UI.toast('Template colours and transparency restored to default');
      });
    }

    if (rolesWrap) {
      rolesWrap.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-color-role]');
        if (!btn) return;
        activeRole = btn.getAttribute('data-color-role');
        refresh(Editor.active());
      });
    }

    if (wheelWrap) {
      wheelWrap.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        draggingWheel = true;
        try { wheelWrap.setPointerCapture(e.pointerId); } catch {}
        pickWheelPoint(e.clientX, e.clientY, false);
      });
      wheelWrap.addEventListener('pointermove', (e) => {
        if (!draggingWheel) return;
        pickWheelPoint(e.clientX, e.clientY, false);
      });
      const finishWheel = (e) => {
        if (!draggingWheel) return;
        draggingWheel = false;
        try { wheelWrap.releasePointerCapture(e.pointerId); } catch {}
        pickWheelPoint(e.clientX, e.clientY, true);
      };
      wheelWrap.addEventListener('pointerup', finishWheel);
      wheelWrap.addEventListener('pointercancel', finishWheel);
    }

    if (valSlider) {
      valSlider.addEventListener('input', () => {
        curHsv.v = Math.max(8, Math.min(100, Number(valSlider.value) || 100));
        applyColorHex(hsvToHex(curHsv.h, curHsv.s, curHsv.v), false);
      });
      valSlider.addEventListener('change', () => {
        const inv = Editor.active();
        if (inv) Editor.touch(inv);
      });
    }

    if (transSlider) {
      transSlider.addEventListener('input', () => {
        applyTransparency(transSlider.value, false);
      });
      transSlider.addEventListener('change', () => {
        applyTransparency(transSlider.value, true);
      });
    }

    if (hexInput) {
      hexInput.addEventListener('input', () => {
        const norm = normalizeHex(hexInput.value);
        if (!norm) return;
        curHsv = hexToHsv(norm);
        applyColorHex(norm, true);
      });
      hexInput.addEventListener('blur', () => {
        const inv = Editor.active();
        if (!inv) return;
        const colors = getResolvedInvoiceColors(inv);
        hexInput.value = colors[activeRole] || colors.primary;
      });
    }

    if (swatchesWrap) {
      swatchesWrap.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-color-swatch]');
        if (!btn) return;
        const hex = btn.getAttribute('data-color-swatch');
        curHsv = hexToHsv(hex);
        applyColorHex(hex, true);
      });
    }

    document.addEventListener('pointerdown', (e) => {
      if (!isOpen) return;
      if (popover.contains(e.target) || (fabBtn && fabBtn.contains(e.target))) return;
      close();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen) close();
    });
  }

  return { init, open, close, refresh, syncFabDot };
})();

export function applyInvoiceCurrencyMode(inv, targetCur) {
  if (!inv) return false;
  const prevCur = normalizeCurrency(inv.currency, 'INR');
  const nextCur = normalizeCurrency(targetCur, 'INR');
  if (prevCur === nextCur) return false;
  const s = state.data.settings;
  inv.currency = nextCur;
  const isUsd = nextCur === 'USD';
  if (!Number.isFinite(Number(inv.fxRate)) || Number(inv.fxRate) <= 0) inv.fxRate = FX.rate();

  if (isUsd) {
    if (inv.taxMode !== 'none') {
      inv.taxMode = 'sales_tax';
      if (!Number.isFinite(Number(inv.taxRate)) || Number(inv.taxRate) === 18 || Number(inv.taxRate) === 0) {
        inv.taxRate = s.taxMode === 'sales_tax' && Number.isFinite(Number(s.taxRate)) ? Number(s.taxRate) : 8.25;
      }
    }
    inv.tdsEnabled = false;
    inv.autoRoundOff = false;
    inv.placeOfSupply = '';
    inv.lutNumber = '';
    inv.businessPan = '';
    inv.showDeclaration = false;
    if (!inv.taxLabel && s.taxLabel) inv.taxLabel = s.taxLabel;
    if (String(inv.title || '').toUpperCase() === 'TAX INVOICE') inv.title = 'INVOICE';

    if (!inv.businessPhone || inv.businessPhone === s.phone || /^\s*\+91/.test(inv.businessPhone)) {
      inv.businessPhone = s.usPhone || '';
    }
    if (!inv.businessAddress || inv.businessAddress === s.address || inv.businessAddress === '42 Indiranagar 100ft Rd\nBengaluru 560038') {
      inv.businessAddress = s.usAddress || '';
    }
    if (!inv.businessEmail || inv.businessEmail === s.email || inv.businessEmail === 'billing@studionorth.in') {
      inv.businessEmail = s.usEmail || '';
    }
    if (!inv.businessGstin || inv.businessGstin === s.gstin || Utils.isValidGstin(inv.businessGstin)) {
      inv.businessGstin = s.ein || '';
    }

    inv.bankIfsc = '';
    if (!inv.bankName || inv.bankName === s.bankName) inv.bankName = s.usdBankName || '';
    if (!inv.bankHolder || inv.bankHolder === s.bankHolder) inv.bankHolder = s.usdBankHolder || s.companyName || '';
    if (!inv.bankAcct || inv.bankAcct === s.bankAcct) inv.bankAcct = s.usdBankAcct || '';
    if (!inv.bankAch && s.usdAchRouting) inv.bankAch = s.usdAchRouting;
    if (!inv.bankSwift && s.usdSwiftBic) inv.bankSwift = s.usdSwiftBic;
    if (!inv.bankZelle && s.usdZelle) inv.bankZelle = s.usdZelle;
    if (!inv.payUrl && s.usdPayUrl) inv.payUrl = s.usdPayUrl;
    if (!inv.payInstructions || inv.payInstructions === s.payInstructions || /UPI|NEFT|IMPS/i.test(inv.payInstructions)) {
      inv.payInstructions = s.usdPayInstructions || 'Pay via ACH, Wire, Zelle, or Check using the US bank details below.';
    }
    if (inv.qr) {
      inv.qr.enabled = false;
      inv.qr.upiId = '';
      inv.qr.payUrl = '';
    }
  } else {
    if (inv.taxMode !== 'none') {
      inv.taxMode = s.taxMode === 'igst' ? 'igst' : s.taxMode === 'export_lut' ? 'export_lut' : 'cgst_sgst';
      if (!Number.isFinite(Number(inv.taxRate)) || Number(inv.taxRate) === 8.25 || Number(inv.taxRate) === 0) {
        inv.taxRate = Number.isFinite(Number(s.taxRate)) && s.taxRate > 0 && s.taxRate !== 8.25 ? Number(s.taxRate) : 18;
      }
    }
    if (String(inv.title || '').toUpperCase() === 'INVOICE' && getDocType(inv) === 'invoice') inv.title = 'TAX INVOICE';
    if (!inv.businessPan && s.regInfo) inv.businessPan = s.regInfo;
    if (inv.taxMode === 'export_lut' && !inv.lutNumber && s.lutNumber) inv.lutNumber = s.lutNumber;
    inv.taxLabel = '';
    inv.shippingMethod = '';
    inv.payUrl = '';
    if (getDocType(inv) === 'invoice' && inv.showDeclaration === undefined) inv.showDeclaration = true;

    if (!inv.businessPhone || inv.businessPhone === s.usPhone || /^\s*\+1\b/.test(inv.businessPhone)) {
      inv.businessPhone = s.phone || '';
    }
    if (!inv.businessAddress || inv.businessAddress === s.usAddress || inv.businessAddress === '248 Congress Ave, Suite 400\nAustin, TX 78701') {
      inv.businessAddress = s.address || '';
    }
    if (!inv.businessEmail || inv.businessEmail === s.usEmail || inv.businessEmail === 'billing@studionorth.com') {
      inv.businessEmail = s.email || '';
    }
    if (!inv.businessGstin || inv.businessGstin === s.ein || Utils.isValidEin(inv.businessGstin)) {
      inv.businessGstin = s.gstin || '';
    }

    inv.bankAch = '';
    inv.bankSwift = '';
    inv.bankZelle = '';
    if (!inv.bankName || inv.bankName === s.usdBankName) inv.bankName = s.bankName || '';
    if (!inv.bankHolder || inv.bankHolder === s.usdBankHolder) inv.bankHolder = s.bankHolder || s.companyName || '';
    if (!inv.bankAcct || inv.bankAcct === s.usdBankAcct) inv.bankAcct = s.bankAcct || '';
    if (!inv.bankIfsc && s.bankIfsc) inv.bankIfsc = s.bankIfsc;
    if (!inv.payInstructions || inv.payInstructions === s.usdPayInstructions || /ACH|Wire|Zelle/i.test(inv.payInstructions)) {
      inv.payInstructions = s.payInstructions || 'Scan the UPI QR code or transfer via NEFT/IMPS.';
    }
    if (inv.qr) {
      if (!inv.qr.upiId && s.upiId) inv.qr.upiId = s.upiId;
      inv.qr.enabled = getDocType(inv) === 'invoice' && s.showQrDefault !== false;
      inv.qr.caption = 'Scan to pay via UPI';
    }
  }
  return true;
}

export function initEditorEvents() {
  // Screen 4 & 5: Editor events
  document.getElementById('ed-back-btn').addEventListener('click', () => Router.go(state.prevWorkspaceRoute || 'dashboard'));

  edFabCtrl = initSlideableFab({
    fab: document.getElementById('ed-floating-toggle'),
    btnEdit: document.getElementById('ed-fab-edit'),
    btnPreview: document.getElementById('ed-fab-preview'),
    ignoreSelector: '#ed-fab-color',
    onChange: (isPreview) => {
      document.getElementById('studio-panel').classList.toggle('is-collapsed', isPreview);
      document.getElementById('screen-editor').classList.toggle('is-preview-only', isPreview);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      requestAnimationFrame(() => {
        Editor.updateScale();
        if (edFabCtrl && edFabCtrl.syncThumb) edFabCtrl.syncThumb();
      });
      setTimeout(() => {
        Editor.updateScale();
        if (edFabCtrl && edFabCtrl.syncThumb) edFabCtrl.syncThumb();
      }, 220);
    },
  });

  ColorWheelUI.init();

  document.getElementById('ed-share-btn').addEventListener('click', () => {
    const inv = Editor.active();
    if (inv) Share.openModal(inv.id);
  });
  document.getElementById('ed-print-btn').addEventListener('click', () => Editor.print());
  document.getElementById('ed-pdf-btn').addEventListener('click', () => Editor.downloadPdf());
  document.getElementById('ed-record-pay-btn').addEventListener('click', () => Payments.openRecordModal(state.activeInvoiceId));

  document.getElementById('ed-zoom-group').addEventListener('click', (e) => {
    const b = e.target.closest('[data-zoom]');
    if (!b) return;
    state.zoomMode = b.getAttribute('data-zoom');
    document.querySelectorAll('#ed-zoom-group .seg-btn').forEach((x) => x.classList.toggle('is-active', x === b));
    Editor.updateScale();
  });

  // Accordions
  document.querySelectorAll('.acc-trigger').forEach((btn) => {
    btn.addEventListener('click', () => btn.closest('.studio-accordion').classList.toggle('is-open'));
  });

  // Bind studio scalar fields
  const bindEd = (id, key, refreshNum) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', () => {
      const inv = Editor.active();
      if (!inv) return;
      inv[key] = el.type === 'number' ? (el.value === '' ? 0 : Number(el.value)) : el.value;
      if (refreshNum) document.getElementById('ed-tb-num').textContent = inv.invoiceNumber || 'Draft';
      Editor.touch(inv);
      Editor.renderSheet(inv);
    });
  };
  bindEd('ed-title', 'title');
  bindEd('ed-num', 'invoiceNumber', true);
  const PAYMENT_TERM_DAYS = { 'Due on Receipt': 0, 'Net 7': 7, 'Net 14': 14, 'Net 15': 15, 'Net 30': 30, 'Net 45': 45, 'Net 60': 60 };
  const edIssueEl = document.getElementById('ed-issue');
  const edDueEl = document.getElementById('ed-due');
  const edTermsEl = document.getElementById('ed-payment-terms');
  if (edIssueEl) {
    edIssueEl.addEventListener('input', () => {
      const inv = Editor.active();
      if (!inv) return;
      inv.issueDate = edIssueEl.value;
      if (inv.paymentTerms && Object.prototype.hasOwnProperty.call(PAYMENT_TERM_DAYS, inv.paymentTerms) && inv.issueDate) {
        inv.dueDate = Utils.addDays(inv.issueDate, PAYMENT_TERM_DAYS[inv.paymentTerms]);
        if (edDueEl) edDueEl.value = inv.dueDate;
      }
      Editor.touch(inv);
      Editor.renderSheet(inv);
    });
  }
  if (edDueEl) {
    edDueEl.addEventListener('input', () => {
      const inv = Editor.active();
      if (!inv) return;
      inv.dueDate = edDueEl.value;
      if (inv.issueDate && inv.dueDate) {
        const diff = Math.round((new Date(inv.dueDate + 'T00:00:00') - new Date(inv.issueDate + 'T00:00:00')) / 86400000);
        const matched = Object.keys(PAYMENT_TERM_DAYS).find((k) => PAYMENT_TERM_DAYS[k] === diff);
        inv.paymentTerms = matched || 'Custom';
        if (edTermsEl) edTermsEl.value = inv.paymentTerms;
      }
      Editor.touch(inv);
      Editor.renderSheet(inv);
    });
  }
  if (edTermsEl) {
    edTermsEl.addEventListener('change', () => {
      const inv = Editor.active();
      if (!inv) return;
      inv.paymentTerms = edTermsEl.value;
      if (Object.prototype.hasOwnProperty.call(PAYMENT_TERM_DAYS, inv.paymentTerms) && inv.issueDate) {
        inv.dueDate = Utils.addDays(inv.issueDate, PAYMENT_TERM_DAYS[inv.paymentTerms]);
        if (edDueEl) edDueEl.value = inv.dueDate;
      }
      Editor.touch(inv);
      Editor.renderSheet(inv);
    });
  }

  bindEd('ed-manual-status', 'manualStatus');
  bindEd('ed-po-num', 'poNumber');
  const edEwayEl = document.getElementById('ed-eway');
  if (edEwayEl) edEwayEl.addEventListener('input', () => {
    const inv = Editor.active();
    if (!inv) return;
    inv.ewayBill = edEwayEl.value;
    Editor.validateHints(inv);
    Editor.touch(inv);
    Editor.renderSheet(inv);
  });
  bindEd('ed-shipping', 'shippingCharge');
  bindEd('ed-ship-method', 'shippingMethod');
  bindEd('ed-tax-label', 'taxLabel');
  bindEd('ed-resale-cert', 'resaleCert');
  bindEd('ed-biz-name', 'businessName');
  bindEd('ed-biz-addr', 'businessAddress');
  bindEd('ed-biz-email', 'businessEmail');
  bindEd('ed-biz-phone', 'businessPhone');
  const edBizPan = document.getElementById('ed-biz-pan');
  if (edBizPan) edBizPan.addEventListener('input', () => {
    const inv = Editor.active();
    if (!inv) return;
    inv.businessPan = edBizPan.value.toUpperCase();
    Editor.validateHints(inv);
    Editor.touch(inv);
    Editor.renderSheet(inv);
  });
  bindEd('ed-lut-num', 'lutNumber');
  bindEd('ed-cust-name', 'clientName');
  bindEd('ed-cust-biz', 'clientCompany');
  bindEd('ed-cust-email', 'clientEmail');
  bindEd('ed-cust-phone', 'clientPhone');
  bindEd('ed-cust-addr', 'clientAddress');
  bindEd('ed-cust-ship', 'clientShipping');
  const syncGstStateAuto = (triggerEl, key) => {
    const inv = Editor.active();
    if (!inv) return;
    inv[key] = triggerEl.value;
    if (key === 'clientGstin' && !inv.placeOfSupply) {
      const autoPos = formatPosOption(extractStateCodeFromPosOrGstin(inv.clientGstin));
      if (autoPos) {
        inv.placeOfSupply = autoPos;
        const posEl = document.getElementById('ed-pos');
        if (posEl) posEl.value = autoPos;
      }
    }
    const changed = autoDetectGstMode(inv);
    if (changed) {
      const taxSel = document.getElementById('ed-tax-mode');
      if (taxSel) taxSel.value = changed;
      UI.toast('GST mode auto-set to ' + (changed === 'cgst_sgst' ? 'CGST + SGST (Intra-state)' : 'IGST (Inter-state)'));
    }
    Editor.validateHints(inv);
    Editor.touch(inv);
    Editor.renderSheet(inv);
  };
  const edBizGstin = document.getElementById('ed-biz-gstin');
  if (edBizGstin) edBizGstin.addEventListener('input', () => syncGstStateAuto(edBizGstin, 'businessGstin'));
  const edCustGstin = document.getElementById('ed-cust-gstin');
  if (edCustGstin) edCustGstin.addEventListener('input', () => syncGstStateAuto(edCustGstin, 'clientGstin'));
  document.getElementById('ed-tax-rate').addEventListener('input', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    inv.taxRate = e.target.value === '' ? 0 : Number(e.target.value);
    document.querySelectorAll('#ed-items-container select[data-it-field="taxRate"] option[value=""]').forEach((opt) => {
      opt.textContent = 'Default (' + (inv.taxRate || 0) + '%)';
    });
    Editor.touch(inv);
    Editor.renderSheet(inv);
  });
  bindEd('ed-disc-val', 'discountValue');
  bindEd('ed-disc-mode', 'discountMode');
  bindEd('ed-pay-instr', 'payInstructions');
  bindEd('ed-bank-name', 'bankName');
  bindEd('ed-bank-holder', 'bankHolder');
  bindEd('ed-bank-acct', 'bankAcct');
  const bindHintEd = (id, key, upper) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', () => {
      const inv = Editor.active();
      if (!inv) return;
      inv[key] = upper ? el.value.toUpperCase() : el.value;
      Editor.validateHints(inv);
      Editor.touch(inv);
      Editor.renderSheet(inv);
    });
  };
  bindHintEd('ed-bank-ifsc', 'bankIfsc', true);
  bindHintEd('ed-bank-ach', 'bankAch', false);
  bindHintEd('ed-bank-swift', 'bankSwift', true);
  bindEd('ed-bank-zelle', 'bankZelle');
  bindHintEd('ed-pay-url', 'payUrl', false);
  document.getElementById('ed-template').addEventListener('change', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    inv.template = e.target.value;
    const cat = getTemplateMeta(inv.template).category;
    if (cat) {
      inv.category = cat;
      const catSel = document.getElementById('ed-category');
      if (catSel) catSel.value = cat;
    }
    Editor.touch(inv);
    Editor.renderSheet(inv);
    if (typeof ColorWheelUI !== 'undefined' && ColorWheelUI) ColorWheelUI.refresh(inv);
  });
  bindEd('ed-category', 'category');
  bindEd('ed-heading-align', 'headingAlign');
  bindEd('ed-logo-pos', 'logoPos');
  bindEd('ed-notes', 'notes');
  bindEd('ed-sig-label', 'signatoryLabel');

  document.getElementById('ed-doc-type').addEventListener('change', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    const prevType = getDocType(inv);
    const nextType = e.target.value;
    inv.docType = nextType;
    if (prevType !== nextType) {
      if (!inv.title || ['INVOICE', 'TAX INVOICE', 'QUOTATION', 'CREDIT NOTE'].includes(String(inv.title).toUpperCase())) {
        const isUsd = normalizeCurrency(inv.currency, 'INR') === 'USD';
        inv.title = nextType === 'quote' ? 'QUOTATION' : nextType === 'credit_note' ? 'CREDIT NOTE' : (isUsd ? 'INVOICE' : 'TAX INVOICE');
      }
      if (/^(INV|QT|CN)-/i.test(inv.invoiceNumber || '')) {
        inv.invoiceNumber = Calc.nextDocNumber(nextType);
      }
      if (nextType === 'quote' && !inv.quoteStatus) inv.quoteStatus = 'open';
      if (nextType === 'credit_note' && inv.qr) inv.qr.enabled = false;
    }
    Editor.touch(inv);
    Editor.syncPanel(inv);
    Editor.renderSheet(inv);
  });
  const edPosSel = document.getElementById('ed-pos');
  if (edPosSel) edPosSel.addEventListener('change', () => syncGstStateAuto(edPosSel, 'placeOfSupply'));
  const edRcmChk = document.getElementById('ed-rcm');
  if (edRcmChk) edRcmChk.addEventListener('change', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    inv.reverseCharge = e.target.checked;
    Editor.touch(inv);
    Editor.renderSheet(inv);
  });
  const edExemptChk = document.getElementById('ed-tax-exempt');
  if (edExemptChk) edExemptChk.addEventListener('change', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    inv.taxExempt = e.target.checked;
    const resaleWrap = document.getElementById('ed-resale-wrap');
    if (resaleWrap) resaleWrap.hidden = !inv.taxExempt;
    if (inv.taxExempt) {
      inv.taxMode = 'none';
    } else if (inv.taxMode === 'none') {
      inv.taxMode = 'sales_tax';
      if (!Number.isFinite(Number(inv.taxRate)) || Number(inv.taxRate) === 0) {
        const sRate = Number(state.data.settings.taxRate);
        inv.taxRate = Number.isFinite(sRate) && sRate > 0 && sRate !== 18 ? sRate : 8.25;
      }
    }
    Editor.touch(inv);
    Editor.syncPanel(inv);
    Editor.renderSheet(inv);
  });
  bindEd('ed-ref-num', 'refInvoiceNumber');
  bindEd('ed-cn-reason', 'creditReason');
  bindEd('ed-tds-rate', 'tdsRate');
  bindEd('ed-tds-label', 'tdsLabel');

  document.getElementById('ed-rec-enabled').addEventListener('change', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    inv.recurring = inv.recurring || { enabled: false, frequency: 'monthly', nextDate: Utils.addFrequency(inv.issueDate || Utils.today(0), 'monthly') };
    inv.recurring.enabled = e.target.checked;
    if (inv.recurring.enabled && !inv.recurring.nextDate) {
      inv.recurring.nextDate = Utils.addFrequency(inv.issueDate || Utils.today(0), inv.recurring.frequency || 'monthly');
    }
    document.getElementById('ed-rec-controls').hidden = !inv.recurring.enabled;
    Editor.touch(inv);
  });
  document.getElementById('ed-rec-freq').addEventListener('change', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    inv.recurring = inv.recurring || { enabled: true, frequency: 'monthly', nextDate: '' };
    inv.recurring.frequency = e.target.value;
    inv.recurring.nextDate = Utils.addFrequency(inv.issueDate || Utils.today(0), inv.recurring.frequency);
    document.getElementById('ed-rec-next').value = inv.recurring.nextDate;
    Editor.touch(inv);
  });
  document.getElementById('ed-rec-next').addEventListener('change', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    inv.recurring = inv.recurring || { enabled: true, frequency: 'monthly', nextDate: '' };
    inv.recurring.nextDate = e.target.value;
    Editor.touch(inv);
  });

  document.getElementById('ed-roundoff').addEventListener('change', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    inv.autoRoundOff = e.target.checked;
    Editor.touch(inv);
    Editor.renderSheet(inv);
  });
  document.getElementById('ed-show-words').addEventListener('change', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    inv.showAmountWords = e.target.checked;
    Editor.touch(inv);
    Editor.renderSheet(inv);
  });
  document.getElementById('ed-tds-enabled').addEventListener('change', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    inv.tdsEnabled = e.target.checked;
    document.getElementById('ed-tds-controls').hidden = !inv.tdsEnabled;
    Editor.touch(inv);
    Editor.renderSheet(inv);
  });

  document.getElementById('ed-tax-mode').addEventListener('change', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    const isUsd = normalizeCurrency(inv.currency, 'INR') === 'USD';
    inv.taxMode = e.target.value;
    const noTax = inv.taxMode === 'none' || inv.taxMode === 'export_lut';
    document.getElementById('ed-tax-rate').disabled = noTax;
    document.getElementById('ed-tax-rate').value = noTax ? '' : inv.taxRate;
    const lutWrap = document.getElementById('ed-lut-wrap');
    if (lutWrap) lutWrap.hidden = isUsd || inv.taxMode !== 'export_lut';
    if (!isUsd && inv.taxMode === 'export_lut' && !inv.lutNumber && state.data.settings.lutNumber) {
      inv.lutNumber = state.data.settings.lutNumber;
      const lutInp = document.getElementById('ed-lut-num');
      if (lutInp) lutInp.value = inv.lutNumber;
    }
    const taxLblWrap = document.getElementById('ed-tax-label-wrap');
    if (taxLblWrap) taxLblWrap.hidden = !isUsd || inv.taxMode !== 'sales_tax';
    Editor.touch(inv);
    Editor.renderPanelItems(inv);
    Editor.renderSheet(inv);
  });

  ['ed-show-sig', 'ed-show-ship', 'ed-show-bank', 'ed-show-notes', 'ed-show-decl'].forEach((id) => {
    const map = { 'ed-show-sig': 'showSig', 'ed-show-ship': 'showShip', 'ed-show-bank': 'showBank', 'ed-show-notes': 'showNotes', 'ed-show-decl': 'showDeclaration' };
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', (e) => {
      const inv = Editor.active();
      if (!inv) return;
      inv[map[id]] = e.target.checked;
      Editor.touch(inv);
      Editor.renderSheet(inv);
    });
  });

  // Customer quick-fill inside editor
  document.getElementById('ed-cust-pick').addEventListener('change', (e) => {
    const inv = Editor.active();
    const c = state.data.customers.find((x) => x.id === e.target.value);
    if (!inv || !c) return;
    inv.customerId = c.id;
    inv.clientName = c.name || '';
    inv.clientCompany = c.businessName || '';
    inv.clientEmail = c.email || '';
    inv.clientPhone = c.phone || '';
    inv.clientAddress = c.billingAddress || '';
    inv.clientShipping = c.shippingAddress || '';
    inv.clientGstin = c.gstin || '';
    if (c.shippingAddress) inv.showShip = true;
    if (normalizeCurrency(inv.currency, 'INR') === 'USD') {
      inv.taxExempt = Boolean(c.taxExempt);
      inv.resaleCert = c.resaleCert || '';
      if (inv.taxExempt) inv.taxMode = 'none';
    } else {
      if (c.gstin) {
        const autoPos = formatPosOption(extractStateCodeFromPosOrGstin(c.gstin));
        if (autoPos) inv.placeOfSupply = autoPos;
      }
      autoDetectGstMode(inv);
    }
    Editor.touch(inv);
    Editor.syncPanel(inv);
    Editor.renderSheet(inv);
    UI.toast('Customer details populated');
  });

  // Product quick-insert inside editor
  document.getElementById('ed-insert-prod').addEventListener('click', () => {
    const inv = Editor.active();
    const pid = document.getElementById('ed-prod-pick').value;
    const p = state.data.products.find((x) => x.id === pid);
    if (!inv || !p) { UI.toast('Select a product or service first.'); return; }
    const pRate = p.gstRate != null && Number.isFinite(Number(p.gstRate)) && Number(p.gstRate) !== Number(inv.taxRate) ? Number(p.gstRate) : '';
    inv.items.push({ id: Utils.uid(), description: p.name + (p.description ? ' — ' + p.description : ''), hsn: p.sku || '', unit: p.unit || '', quantity: 1, rate: Number(p.price) || 0, discount: 0, taxRate: pRate });
    Editor.touch(inv);
    Editor.renderPanelItems(inv);
    Editor.renderSheet(inv);
  });

  document.getElementById('ed-add-item').addEventListener('click', () => {
    const inv = Editor.active();
    if (!inv) return;
    inv.items.push({ id: Utils.uid(), description: '', hsn: '', unit: '', quantity: 1, rate: 0, discount: 0, taxRate: '' });
    Editor.touch(inv);
    Editor.renderPanelItems(inv);
    Editor.renderSheet(inv);
  });

  const handleItemField = (e) => {
    const input = e.target.closest('[data-it-field]');
    const card = e.target.closest('[data-item-id]');
    const inv = Editor.active();
    if (!input || !card || !inv) return;
    const item = inv.items.find((x) => x.id === card.getAttribute('data-item-id'));
    if (!item) return;
    const field = input.getAttribute('data-it-field');
    if (field === 'description' || field === 'hsn' || field === 'unit') {
      item[field] = input.value;
    } else if (field === 'taxRate') {
      item.taxRate = input.value === '' ? '' : Number(input.value);
    } else {
      item[field] = input.value === '' ? 0 : Number(input.value);
    }
    Editor.touch(inv);
    Editor.renderSheet(inv);
  };
  document.getElementById('ed-items-container').addEventListener('input', handleItemField);
  document.getElementById('ed-items-container').addEventListener('change', handleItemField);

  document.getElementById('ed-items-container').addEventListener('click', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    const up = e.target.closest('[data-it-up]');
    const dn = e.target.closest('[data-it-dn]');
    const rm = e.target.closest('[data-it-rm]');
    if (up) {
      const i = inv.items.findIndex((x) => x.id === up.getAttribute('data-it-up'));
      if (i > 0) { const tmp = inv.items[i - 1]; inv.items[i - 1] = inv.items[i]; inv.items[i] = tmp; }
    } else if (dn) {
      const i = inv.items.findIndex((x) => x.id === dn.getAttribute('data-it-dn'));
      if (i >= 0 && i < inv.items.length - 1) { const tmp = inv.items[i + 1]; inv.items[i + 1] = inv.items[i]; inv.items[i] = tmp; }
    } else if (rm) {
      const id = rm.getAttribute('data-it-rm');
      if (inv.items.length <= 1) inv.items = [{ id: Utils.uid(), description: '', hsn: '', unit: '', quantity: 1, rate: 0, discount: 0, taxRate: '' }];
      else inv.items = inv.items.filter((x) => x.id !== id);
    } else return;
    Editor.touch(inv);
    Editor.renderPanelItems(inv);
    Editor.renderSheet(inv);
  });

  // QR Studio Controls
  document.getElementById('ed-qr-switch').addEventListener('click', () => {
    const inv = Editor.active();
    if (!inv) return;
    inv.qr.enabled = !inv.qr.enabled;
    Editor.touch(inv);
    Editor.syncPanel(inv);
    Editor.renderSheet(inv);
  });
  ['ed-qr-upi', 'ed-qr-payee', 'ed-qr-payurl', 'ed-qr-cap'].forEach((id) => {
    const key = { 'ed-qr-upi': 'upiId', 'ed-qr-payee': 'payeeName', 'ed-qr-payurl': 'payUrl', 'ed-qr-cap': 'caption' }[id];
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', (e) => {
      const inv = Editor.active();
      if (!inv) return;
      inv.qr = inv.qr || { enabled: true, size: 112, zone: 'bottom-left', x: 52, y: 900 };
      inv.qr[key] = e.target.value;
      Editor.validateHints(inv);
      Editor.touch(inv);
      Editor.renderSheet(inv);
    });
  });
  document.getElementById('ed-qr-size').addEventListener('input', (e) => {
    const inv = Editor.active();
    if (!inv) return;
    const size = Math.max(80, Math.min(190, Number(e.target.value) || 112));
    inv.qr.size = size;
    const pos = inv.qr.zone === 'custom' ? Calc.clampQr(inv.qr.x, inv.qr.y, size, inv) : Calc.snapQr(inv.qr.zone, size, inv);
    inv.qr.x = pos.x;
    inv.qr.y = pos.y;
    document.getElementById('ed-qr-size-lbl').textContent = size + 'px';
    Editor.touch(inv);
    Editor.renderSheet(inv);
  });
  document.querySelectorAll('[data-ed-snap]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const inv = Editor.active();
      if (!inv) return;
      const zone = btn.getAttribute('data-ed-snap');
      inv.qr.zone = zone;
      if (zone !== 'custom') {
        const pos = Calc.snapQr(zone, inv.qr.size, inv);
        inv.qr.x = pos.x;
        inv.qr.y = pos.y;
      } else {
        UI.toast('Drag the QR code directly on the invoice preview.');
      }
      Editor.touch(inv);
      Editor.syncPanel(inv);
      Editor.renderSheet(inv);
    });
  });

  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => Editor.updateScale()).observe(document.getElementById('studio-stage'));
  }
  window.addEventListener('resize', () => {
    Editor.updateScale();
  });
}
