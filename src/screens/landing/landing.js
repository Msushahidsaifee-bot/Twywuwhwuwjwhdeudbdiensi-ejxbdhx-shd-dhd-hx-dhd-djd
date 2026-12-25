import { getWorkspaceCurrency, isUsdWorkspace, getBaseCurrency, applyCurrencyModeUi } from '../../core/currency.js';
import { state } from '../../core/state.js';
import { Utils } from '../../core/utils.js';
import { Calc, computeOverviewStats } from '../../core/calc.js';
import { statCardHtml } from '../../core/ui.js';

let landingObserver = null;
export function initLandingReveals() {
  const sections = document.querySelectorAll('#screen-landing .reveal-on-scroll');
  if (!sections.length) return;
  if (typeof IntersectionObserver !== 'function') {
    sections.forEach((s) => s.classList.add('is-visible'));
    return;
  }
  if (landingObserver) landingObserver.disconnect();
  landingObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        landingObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -24px 0px' });
  sections.forEach((s) => {
    s.classList.remove('is-visible');
    landingObserver.observe(s);
  });
  // Guarantee above-the-fold sections appear right away even on tall viewports
  requestAnimationFrame(() => {
    const vh = window.innerHeight || 800;
    sections.forEach((s) => {
      const rect = s.getBoundingClientRect();
      if (rect.top < vh * 0.96) s.classList.add('is-visible');
    });
  });
}

export const Landing = {
  render() {
    applyCurrencyModeUi();
    const s = state.data.settings;
    const usd = isUsdWorkspace();
    const isSample = !s.companyName || s.companyName === 'Studio North';
    const demoTag = document.getElementById('mock-demo-tag');
    if (demoTag) demoTag.hidden = !isSample;
    document.getElementById('mock-biz-name').textContent = s.companyName || 'Your Business Name';

    const heroCopy = document.getElementById('hero-copy-text');
    const feat1Title = document.getElementById('hero-feat1-title');
    const feat1Desc = document.getElementById('hero-feat1-desc');
    const feat2Icon = document.getElementById('hero-feat2-icon');
    const feat2Title = document.getElementById('hero-feat2-title');
    const feat2Desc = document.getElementById('hero-feat2-desc');
    const feat3Desc = document.getElementById('hero-feat3-desc');
    const mockGstin = document.getElementById('mock-biz-gstin');
    const mockAmt1 = document.getElementById('mock-amt-1');
    const mockAmt2 = document.getElementById('mock-amt-2');
    const mockTaxLbl = document.getElementById('mock-tax-lbl');
    const mockAmt3 = document.getElementById('mock-amt-3');
    const mockTotal = document.getElementById('mock-total-val');
    const mockQrBox = document.getElementById('mock-qr-box');
    const mockQrCap = document.getElementById('mock-qr-cap');
    const mockUsPayBox = document.getElementById('mock-us-pay-box');
    const qrBox = document.getElementById('hero-qr-svg');

    if (usd) {
      if (heroCopy) heroCopy.textContent = 'Create US-ready US Letter invoices with EIN, Sales Tax, Shipping, and ACH / Wire banking details — 100% open source, no login, no database.';
      if (feat1Title) feat1Title.textContent = 'Instant Invoice Creation';
      if (feat1Desc) feat1Desc.textContent = 'Switch between 20 crisp US Letter (8.5×11 in) templates, CSV-import customers and SKUs, and calculate US Sales Tax live.';
      if (feat2Icon) feat2Icon.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/></svg>';
      if (feat2Title) feat2Title.textContent = 'US Bank & ACH Ready';
      if (feat2Desc) feat2Desc.textContent = 'Include 9-digit ACH routing numbers, SWIFT / BIC codes, Zelle, PO numbers, and tax exemption certificates on every invoice.';
      if (feat3Desc) feat3Desc.textContent = 'Download pixel-clean US Letter (8.5×11 in) PDFs directly from your browser with sharp vector typography and US tax breakdowns.';
      if (mockGstin) mockGstin.textContent = s.ein ? 'EIN: ' + s.ein : 'US Sales Tax Ready Invoice';
      if (mockAmt1) mockAmt1.textContent = '$1,200.00';
      if (mockAmt2) mockAmt2.textContent = '$800.00';
      if (mockTaxLbl) mockTaxLbl.textContent = 'Sales Tax (8.25%)';
      if (mockAmt3) mockAmt3.textContent = '$165.00';
      if (mockTotal) mockTotal.textContent = '$2,165.00';
      if (mockQrBox) mockQrBox.hidden = false;
      if (mockQrCap) mockQrCap.textContent = 'Scan to pay online';
      if (mockUsPayBox) mockUsPayBox.hidden = true;

      const usdUri = (s.usdZelle && /^https?:\/\//i.test(s.usdZelle.trim()))
        ? s.usdZelle.trim()
        : (s.website && /^https?:\/\//i.test(s.website.trim()) ? s.website.trim() : 'https://paypal.me/studionorth/2165');
      if (window.__MintQR && qrBox) {
        window.__MintQR.toString(usdUri, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#222222', light: '#FFFFFF' } }, (err, svg) => {
          if (!err && svg) qrBox.innerHTML = svg;
        });
      }
    } else {
      if (heroCopy) heroCopy.textContent = 'Create GST-ready invoices, manage customers, track partial payments, and generate scannable UPI QR codes — all directly in your browser.';
      if (feat1Title) feat1Title.textContent = 'Instant Invoice Creation';
      if (feat1Desc) feat1Desc.textContent = 'Switch between 20 polished A4 templates, insert saved customers and products in one click, and calculate GST splits live.';
      if (feat2Icon) feat2Icon.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/><path d="M21 16h-3a2 2 0 0 0-2 2v3"/><path d="M21 21v.01"/><path d="M12 7v3a2 2 0 0 1-2 2H7"/><path d="M12 16v.01"/><path d="M16 12h1"/></svg>';
      if (feat2Title) feat2Title.textContent = 'Smart UPI Payments';
      if (feat2Desc) feat2Desc.textContent = 'Generate instant scannable UPI QR codes locked to the payable total. Resize, customize captions, snap to zones, or drag anywhere.';
      if (feat3Desc) feat3Desc.textContent = 'Print pixel-clean borderless A4 invoices directly from your browser with sharp vector typography and scannable QR codes.';
      if (mockGstin) mockGstin.textContent = s.gstin ? 'GSTIN: ' + s.gstin : 'GST Ready Invoice';
      if (mockAmt1) mockAmt1.textContent = '₹45,000.00';
      if (mockAmt2) mockAmt2.textContent = '₹30,000.00';
      if (mockTaxLbl) mockTaxLbl.textContent = 'GST (CGST 9% + SGST 9%)';
      if (mockAmt3) mockAmt3.textContent = '₹13,500.00';
      if (mockTotal) mockTotal.textContent = '₹88,500.00';
      if (mockQrBox) mockQrBox.hidden = false;
      if (mockQrCap) mockQrCap.textContent = 'Scan to pay via UPI';
      if (mockUsPayBox) mockUsPayBox.hidden = true;

      const uri = Calc.upiUri({ upiId: s.upiId || 'studionorth@upi', payeeName: s.companyName || 'Studio North' }, 'Studio North', 88500, 'INV-001');
      if (window.__MintQR && uri && qrBox) {
        window.__MintQR.toString(uri, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#222222', light: '#FFFFFF' } }, (err, svg) => {
          if (!err && svg) qrBox.innerHTML = svg;
        });
      }
    }

    const baseCur = getBaseCurrency();
    const st = computeOverviewStats(state.data.invoices, baseCur);
    const statsEl = document.getElementById('landing-stats');
    if (!st.count) {
      statsEl.innerHTML =
        '<div class="card" style="grid-column:1/-1"><div class="empty-state" style="padding:28px 20px">' +
        '<div class="empty-title">No billing records yet</div>' +
        '<div class="empty-desc">Create your first ' + (usd ? 'USD' : 'INR') + ' invoice to track revenue, payments, and taxes locally.</div>' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="create-invoice">Create First Invoice</button>' +
        '</div></div>';
    } else {
      statsEl.innerHTML =
        statCardHtml('Total Invoices', String(st.count), 'Stored locally', false) +
        statCardHtml('Total Revenue (' + baseCur + ')', Utils.money(st.totalRev, baseCur), 'All billed invoices', true) +
        statCardHtml('Pending Payments', Utils.money(st.outstanding, baseCur), (st.unpaidCount + st.partialCount + st.overdueCount) + ' open', false) +
        statCardHtml('Paid Invoices', String(st.paidCount), 'Settled in full', true);
    }

    const tbody = document.getElementById('landing-recent-tbody');
    const recent = state.data.invoices.slice(0, 5);
    const wrap = tbody.closest('.table-wrap');
    if (wrap) wrap.classList.toggle('is-empty', !recent.length);
    if (!recent.length) {
      tbody.innerHTML = '<tr><td colspan="5"><div class="empty-state"><div class="empty-title">No invoices yet</div><div class="empty-desc">Click below to generate your first ' + (usd ? 'US-ready' : 'GST-ready') + ' invoice.</div><button class="btn btn-primary btn-sm" data-action="create-invoice">Create New Invoice</button></div></td></tr>';
      return;
    }
    tbody.innerHTML = recent.map((inv) => {
      const t = Calc.invoice(inv);
      const status = Calc.status(inv);
      return (
        '<tr class="clickable" data-open-inv="' + Utils.esc(inv.id) + '">' +
          '<td class="mono fw-600">' + Utils.esc(inv.invoiceNumber) + '</td>' +
          '<td class="fw-500">' + Utils.esc(inv.clientName || '—') + '</td>' +
          '<td class="mono text-muted">' + Utils.esc(Utils.fmtDate(inv.issueDate)) + '</td>' +
          '<td class="right mono fw-600">' + Utils.esc(Utils.money(t.grandTotal, inv.currency)) + '</td>' +
          '<td class="center">' + Calc.statusPill(status) + '</td>' +
        '</tr>'
      );
    }).join('');
  },
};
