import { ROUTE_TITLES, normalizeCurrency, formatPosOption, extractStateCodeFromPosOrGstin, autoDetectGstMode, getTemplateMeta } from './constants.js';
import { state } from './state.js';
import { Utils, replayAnim } from './utils.js';
import { Storage, FX } from './storage.js';
import { Calc, getDocTypeLabel, logActivity } from './calc.js';
import { UI } from './ui.js';
import { applyCurrencyModeUi } from './currency.js';
import { Landing, initLandingReveals } from '../screens/landing/landing.js';
import { Dashboard } from '../screens/dashboard/dashboard.js';
import { Invoices } from '../screens/invoices/invoices.js';
import { Editor, ColorWheelUI } from '../screens/editor/editor.js';
import { Customers } from '../screens/customers/customers.js';
import { Products } from '../screens/products/products.js';
import { Payments } from '../screens/payments/payments.js';
import { Templates } from '../screens/templates/templates.js';
import { Reports } from '../screens/reports/reports.js';
import { Settings } from '../screens/settings/settings.js';
import { QrStudio } from '../screens/qr/qr.js';

export const Router = {
  go(route, force) {
    if (!force && state.route === 'settings' && route !== 'settings' && state.settingsDirty) {
      UI.confirm('Unsaved Settings Changes', 'You have unsaved changes in Brand Settings. Leave without saving?', 'Discard Changes', () => {
        Settings.setDirty(false);
        this.go(route, true);
      });
      return;
    }
    if (route === 'editor' && !state.activeInvoiceId) {
      this.go('invoices', true);
      return;
    }
    if (route !== 'editor' && route !== 'landing') {
      state.prevWorkspaceRoute = route;
    }
    state.route = route;
    applyCurrencyModeUi();

    // Close mobile drawer on navigate
    document.getElementById('sidebar').classList.remove('is-mobile-open');
    document.getElementById('sidebar-backdrop').hidden = true;

    const landing = document.getElementById('screen-landing');
    const shell = document.getElementById('workspace-shell');
    const editor = document.getElementById('screen-editor');
    if (route !== 'editor' && typeof ColorWheelUI !== 'undefined' && ColorWheelUI) {
      ColorWheelUI.close();
    }
    landing.hidden = route !== 'landing';
    editor.hidden = route !== 'editor';
    shell.hidden = route === 'landing' || route === 'editor';
    const qrFab = document.getElementById('qr-floating-toggle');
    if (qrFab) qrFab.hidden = route !== 'qr';

    if (route === 'landing') {
      Landing.render();
      replayAnim(landing);
      initLandingReveals();
    } else if (route === 'editor') {
      Editor.open();
      replayAnim(editor);
    } else {
      document.getElementById('ws-breadcrumb').textContent = ROUTE_TITLES[route] || 'Overview';
      document.querySelectorAll('#sidebar .side-item[data-route]').forEach((b) => {
        b.classList.toggle('is-active', b.getAttribute('data-route') === route);
      });
      Object.keys(ROUTE_TITLES).forEach((k) => {
        const el = document.getElementById('view-' + k);
        if (el) el.hidden = k !== route;
      });
      replayAnim(document.getElementById('view-' + route));
      if (route === 'dashboard') Dashboard.render();
      else if (route === 'invoices') Invoices.render();
      else if (route === 'customers') Customers.render();
      else if (route === 'products') Products.render();
      else if (route === 'payments') Payments.render();
      else if (route === 'qr') QrStudio.open();
      else if (route === 'templates') Templates.render();
      else if (route === 'reports') Reports.render();
      else if (route === 'settings') Settings.open();
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  },
};

export function createNewInvoice(prefillCustomer, options) {
  const opts = options || {};
  const docType = opts.docType === 'quote' || opts.docType === 'credit_note' ? opts.docType : 'invoice';
  const s = state.data.settings;
  const invCur = normalizeCurrency(
    (prefillCustomer && prefillCustomer.defaultCurrency) || s.currency || 'INR',
    'INR'
  );
  const isUsd = invCur === 'USD';
  const custExempt = Boolean(isUsd && prefillCustomer && prefillCustomer.taxExempt);
  let defaultTaxMode = isUsd
    ? ((s.taxMode === 'sales_tax' || s.taxMode === 'none') ? s.taxMode : 'sales_tax')
    : ((s.taxMode === 'cgst_sgst' || s.taxMode === 'igst' || s.taxMode === 'export_lut' || s.taxMode === 'none') ? s.taxMode : 'cgst_sgst');
  if (custExempt) defaultTaxMode = 'none';
  const defaultTaxRate = (defaultTaxMode === 'none' || defaultTaxMode === 'export_lut')
    ? 0
    : (isUsd ? (s.taxMode === 'sales_tax' && Number.isFinite(Number(s.taxRate)) ? Number(s.taxRate) : 8.25) : (Number.isFinite(Number(s.taxRate)) ? Number(s.taxRate) : 18));
  const bizPhone = isUsd
    ? (s.usPhone || (/^\s*\+91/.test(String(s.phone || '')) ? '' : (s.phone || '')))
    : (s.phone || '');
  const bizAddr = isUsd
    ? (s.usAddress || (s.address === '42 Indiranagar 100ft Rd\nBengaluru 560038' ? '' : (s.address || '')))
    : (s.address || '');
  const bizEmail = isUsd
    ? (s.usEmail || (s.email === 'billing@studionorth.in' ? '' : (s.email || '')))
    : (s.email || '');
  const termsDaysVal = Math.max(0, Number(s.termsDays != null ? s.termsDays : 14));
  const termPresetMap = { 0: 'Due on Receipt', 7: 'Net 7', 14: 'Net 14', 15: 'Net 15', 30: 'Net 30', 45: 'Net 45', 60: 'Net 60' };
  const defaultPaymentTerms = termPresetMap[termsDaysVal] || ('Net ' + termsDaysVal);
  const size = 112;
  const pos = Calc.snapQr('bottom-left', size, { currency: invCur });
  const inv = {
    id: Utils.uid(),
    docType,
    invoiceNumber: Calc.nextDocNumber(docType),
    title: docType === 'quote' ? 'QUOTATION' : docType === 'credit_note' ? 'CREDIT NOTE' : (isUsd ? 'INVOICE' : 'TAX INVOICE'),
    issueDate: Utils.today(0),
    dueDate: Utils.today(termsDaysVal),
    paymentTerms: defaultPaymentTerms,
    poNumber: '',
    ewayBill: '',
    currency: invCur,
    fxRate: FX.rate(),
    placeOfSupply: (!isUsd && prefillCustomer && prefillCustomer.gstin) ? formatPosOption(extractStateCodeFromPosOrGstin(prefillCustomer.gstin)) : '',
    reverseCharge: false,
    shippingCharge: 0,
    shippingMethod: '',
    taxExempt: custExempt,
    resaleCert: (isUsd && prefillCustomer && prefillCustomer.resaleCert) ? prefillCustomer.resaleCert : '',
    lutNumber: (!isUsd && defaultTaxMode === 'export_lut') ? (s.lutNumber || '') : '',
    refInvoiceId: '',
    refInvoiceNumber: '',
    creditReason: '',
    quoteStatus: docType === 'quote' ? 'open' : '',
    taxMode: defaultTaxMode,
    taxRate: defaultTaxRate,
    taxLabel: isUsd ? (s.taxLabel || '') : '',
    discountMode: 'percent',
    discountValue: 0,
    autoRoundOff: false,
    showAmountWords: true,
    showDeclaration: !isUsd && docType === 'invoice',
    tdsEnabled: false,
    tdsRate: 10,
    tdsLabel: 'TDS u/s 194J',
    manualStatus: 'auto',
    recurring: { enabled: false, frequency: 'monthly', nextDate: Utils.addFrequency(Utils.today(0), 'monthly') },
    businessName: s.companyName || '',
    businessAddress: bizAddr,
    businessEmail: bizEmail,
    businessPhone: bizPhone,
    businessGstin: isUsd ? (s.ein || '') : (s.gstin || ''),
    businessPan: isUsd ? '' : (s.regInfo || ''),
    logoDataUrl: s.logoDataUrl || '',
    signatureDataUrl: s.signatureDataUrl || '',
    customerId: prefillCustomer ? prefillCustomer.id : '',
    clientName: prefillCustomer ? prefillCustomer.name : '',
    clientCompany: prefillCustomer ? (prefillCustomer.businessName || '') : '',
    clientEmail: prefillCustomer ? (prefillCustomer.email || '') : '',
    clientPhone: prefillCustomer ? (prefillCustomer.phone || '') : '',
    clientAddress: prefillCustomer ? (prefillCustomer.billingAddress || '') : '',
    clientShipping: prefillCustomer ? (prefillCustomer.shippingAddress || '') : '',
    clientGstin: prefillCustomer ? (prefillCustomer.gstin || '') : '',
    items: [{ id: Utils.uid(), description: '', hsn: '', unit: '', quantity: 1, rate: 0, discount: 0, taxRate: '' }],
    notes: s.defaultNotes || '',
    signatoryLabel: 'Authorized Signatory',
    payInstructions: isUsd ? (s.usdPayInstructions || '') : (s.payInstructions || ''),
    payUrl: isUsd ? (s.usdPayUrl || '') : '',
    bankName: isUsd ? (s.usdBankName || '') : (s.bankName || ''),
    bankHolder: isUsd ? (s.usdBankHolder || s.companyName || '') : (s.bankHolder || ''),
    bankAcct: isUsd ? (s.usdBankAcct || '') : (s.bankAcct || ''),
    bankIfsc: isUsd ? '' : (s.bankIfsc || ''),
    bankAch: isUsd ? (s.usdAchRouting || '') : '',
    bankSwift: isUsd ? (s.usdSwiftBic || '') : '',
    bankZelle: isUsd ? (s.usdZelle || '') : '',
    template: s.template || 'modern',
    category: getTemplateMeta(s.template || 'modern').category || 'business',
    headingAlign: s.headingAlign || 'right',
    logoPos: s.logoPos || 'left',
    showSig: s.showSigDefault !== false,
    showShip: Boolean(prefillCustomer && prefillCustomer.shippingAddress),
    showBank: Boolean(s.showBankDefault || (isUsd && (s.usdBankAcct || s.usdAchRouting || s.usdSwiftBic || s.usdZelle || s.usdPayUrl))),
    showNotes: true,
    qr: {
      enabled: !isUsd && docType === 'invoice' && s.showQrDefault !== false,
      upiId: isUsd ? '' : (s.upiId || ''),
      payeeName: s.payeeName || s.companyName || '',
      payUrl: '',
      size,
      caption: 'Scan to pay via UPI',
      zone: 'bottom-left',
      x: pos.x,
      y: pos.y,
    },
    updatedAt: new Date().toISOString(),
  };
  autoDetectGstMode(inv);
  state.data.invoices.unshift(inv);
  logActivity('invoice', inv.id, getDocTypeLabel(docType, invCur) + ' created', inv.invoiceNumber + (inv.clientName ? ' · ' + inv.clientName : ''), 0);
  Storage.save();
  state.activeInvoiceId = inv.id;
  Router.go('editor');
}
