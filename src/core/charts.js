import { normalizeCurrency } from './constants.js';
import { getBaseCurrency } from './currency.js';
import { state } from './state.js';
import { Utils } from './utils.js';
import { FX } from './storage.js';
import { Calc, getDocType } from './calc.js';

export function renderBarChart(container, series) {
  if (!container) return;
  if (!series.length) {
    container.innerHTML = '<div style="margin:auto;font-size:13px;color:var(--dark-50)">No revenue data yet.</div>';
    return;
  }
  const maxVal = Math.max(100, ...series.map((s) => Math.max(s.billed, s.paid)));
  const W = 560, H = 210, padL = 48, padR = 16, padT = 18, padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const slotW = plotW / series.length;
  const barW = Math.min(22, Math.max(10, slotW * 0.28));

  let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">';
  for (let i = 0; i <= 3; i++) {
    const y = padT + (plotH * i) / 3;
    const val = Math.round(maxVal * (1 - i / 3));
    const lbl = val >= 1000 ? (val / 1000).toFixed(val >= 10000 ? 0 : 1) + 'k' : val;
    svg += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="#E5E5E5" stroke-width="1" />';
    svg += '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="10" fill="rgba(34,34,34,0.45)" font-family="IBM Plex Mono, monospace">' + lbl + '</text>';
  }

  series.forEach((pt, idx) => {
    const cx = padL + slotW * idx + slotW / 2;
    const hB = (pt.billed / maxVal) * plotH;
    const hP = (pt.paid / maxVal) * plotH;
    const yB = padT + plotH - hB;
    const yP = padT + plotH - hP;
    svg += '<g class="chart-grp" data-idx="' + idx + '" style="cursor:pointer">';
    svg += '<rect class="chart-bar-rect" style="animation-delay:' + (idx * 55) + 'ms" x="' + (cx - barW - 2) + '" y="' + yB + '" width="' + barW + '" height="' + Math.max(2, hB) + '" rx="3" fill="#CDEBDD" />';
    svg += '<rect class="chart-bar-rect" style="animation-delay:' + (idx * 55 + 45) + 'ms" x="' + (cx + 2) + '" y="' + yP + '" width="' + barW + '" height="' + Math.max(2, hP) + '" rx="3" fill="#14A44A" />';
    svg += '<text x="' + cx + '" y="' + (H - 12) + '" text-anchor="middle" font-size="10.5" fill="rgba(34,34,34,0.65)" font-family="Plus Jakarta Sans, sans-serif">' + Utils.esc(pt.label) + '</text>';
    svg += '</g>';
  });
  svg += '</svg><div class="chart-tooltip" hidden></div>';
  container.innerHTML = svg;

  const tip = container.querySelector('.chart-tooltip');
  const readout = container.id === 'dash-chart' ? document.getElementById('dash-chart-readout') : null;
  const showPoint = (pt) => {
    if (!readout || !pt) return;
    const open = Math.max(0, pt.billed - pt.paid);
    readout.innerHTML =
      '<span><strong style="color:var(--dark)">' + Utils.esc(pt.label) + '</strong></span>' +
      '<span class="mono">Billed ' + Utils.esc(Utils.money(pt.billed)) + ' · <strong class="text-green">Collected ' + Utils.esc(Utils.money(pt.paid)) + '</strong> · Open ' + Utils.esc(Utils.money(open)) + '</span>';
  };
  container.querySelectorAll('.chart-grp').forEach((grp) => {
    grp.addEventListener('mouseenter', (ev) => {
      const pt = series[Number(grp.getAttribute('data-idx'))];
      if (!pt) return;
      tip.textContent = pt.label + ' · Billed ' + Utils.money(pt.billed) + ' · Paid ' + Utils.money(pt.paid);
      tip.hidden = false;
      showPoint(pt);
      const rect = container.getBoundingClientRect();
      tip.style.left = Math.min(rect.width - 110, Math.max(110, ev.clientX - rect.left)) + 'px';
      tip.style.top = Math.max(28, ev.clientY - rect.top - 10) + 'px';
    });
    grp.addEventListener('mousemove', (ev) => {
      const rect = container.getBoundingClientRect();
      tip.style.left = Math.min(rect.width - 110, Math.max(110, ev.clientX - rect.left)) + 'px';
      tip.style.top = Math.max(28, ev.clientY - rect.top - 10) + 'px';
    });
    grp.addEventListener('click', () => {
      const pt = series[Number(grp.getAttribute('data-idx'))];
      if (pt) showPoint(pt);
    });
    grp.addEventListener('mouseleave', () => { tip.hidden = true; });
  });
}

export function buildMonthlySeries(invoices, count, baseCur) {
  const targetCur = normalizeCurrency(baseCur || (state.data && state.data.settings && state.data.settings.baseCurrency) || 'INR', 'INR');
  const map = {};
  const out = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const label = d.toLocaleDateString('en-US', { month: 'short' });
    const pt = { key, label, billed: 0, paid: 0 };
    map[key] = pt;
    out.push(pt);
  }
  invoices.forEach((inv) => {
    const dt = getDocType(inv);
    if (dt === 'quote') return;
    const key = String(inv.issueDate || '').slice(0, 7);
    if (map[key]) {
      const t = Calc.invoice(inv);
      const sign = dt === 'credit_note' ? -1 : 1;
      const conv = (v) => FX.convert(v, inv.currency, targetCur, inv.fxRate);
      map[key].billed += sign * conv(t.grandTotal);
      if (dt === 'invoice') map[key].paid += conv(t.paidAmount);
    }
  });
  return out;
}
