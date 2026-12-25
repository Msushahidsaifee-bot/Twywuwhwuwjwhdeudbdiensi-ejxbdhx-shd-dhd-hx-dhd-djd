import { getWorkspaceCurrency, isUsdWorkspace } from './currency.js';

export const A4_W = 794;
export const A4_H = 1123;
export const PAPER_DIMS = {
  a4: { w: 794, h: 1123, label: 'A4 (210×297 mm)', shortLabel: 'A4', jsPdfFormat: 'a4' },
  letter: { w: 816, h: 1056, label: 'US Letter (8.5×11 in)', shortLabel: 'US Letter', jsPdfFormat: 'letter' },
};
export function getSheetDims(inv) {
  const cur = inv && inv.currency ? normalizeCurrency(inv.currency, 'INR') : getWorkspaceCurrency();
  return cur === 'USD' ? PAPER_DIMS.letter : PAPER_DIMS.a4;
}
export function syncPrintPageSize(forceUsd) {
  const usd = typeof forceUsd === 'boolean' ? forceUsd : isUsdWorkspace();
  document.body.classList.toggle('paper-letter', usd);
  let dynStyle = document.getElementById('mint-dynamic-page-style');
  if (!dynStyle) {
    dynStyle = document.createElement('style');
    dynStyle.id = 'mint-dynamic-page-style';
    document.head.appendChild(dynStyle);
  }
  dynStyle.textContent = usd
    ? '@media print { @page { size: 8.5in 11in; margin: 0; } }'
    : '@media print { @page { size: A4 portrait; margin: 0; } }';
}

export const INDIA_STATES = [
  { code: '01', name: 'Jammu & Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '26', name: 'Dadra & Nagar Haveli and Daman & Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman & Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
  { code: '97', name: 'Other Territory' },
];
export const US_STATES = [
  'AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME',
  'MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI',
  'SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY',
];
export function extractStateCodeFromPosOrGstin(str) {
  const m = String(str || '').trim().match(/^(\d{2})/);
  return m ? m[1] : '';
}
export function formatPosOption(code) {
  const hit = INDIA_STATES.find((s) => s.code === code);
  return hit ? (hit.code + '-' + hit.name) : '';
}
export function autoDetectGstMode(inv) {
  if (!inv || normalizeCurrency(inv.currency, 'INR') === 'USD') return null;
  if (inv.taxMode === 'none' || inv.taxMode === 'export_lut') return null;
  const bizCode = extractStateCodeFromPosOrGstin(inv.businessGstin);
  const posCode = extractStateCodeFromPosOrGstin(inv.placeOfSupply) || extractStateCodeFromPosOrGstin(inv.clientGstin);
  if (!bizCode || !posCode) return null;
  const nextMode = bizCode === posCode ? 'cgst_sgst' : 'igst';
  if (inv.taxMode !== nextMode) {
    inv.taxMode = nextMode;
    return nextMode;
  }
  return null;
}

export const KEYS = {
  store: 'mintbill_studio_v2',
  legacyInvoices: 'mintbill_invoices_v1',
  legacyDefaults: 'mintbill_defaults_v1',
  fx: 'mintbill_fx_v1',
};

export const CURRENCIES = {
  INR: { symbol: '₹', locale: 'en-IN', name: 'Indian Rupee' },
  USD: { symbol: '$', locale: 'en-US', name: 'US Dollar' },
};
export const SUPPORTED_CURRENCIES = ['INR', 'USD'];
export const normalizeCurrency = (cur, fallback) => {
  const c = String(cur || '').toUpperCase();
  if (c === 'INR' || c === 'USD') return c;
  return fallback === 'USD' ? 'USD' : 'INR';
};

export const ROUTE_TITLES = {
  dashboard: 'Overview',
  invoices: 'All Invoices',
  customers: 'Customers',
  products: 'Products & Services',
  payments: 'Payment Records',
  qr: 'Custom Payment QR',
  templates: 'Templates',
  reports: 'Reports & Analytics',
  settings: 'Brand Settings',
  help: 'Help & Support',
};

export const TEMPLATE_CATEGORIES = [
  { id: 'all', label: 'All Categories' },
  { id: 'business', label: 'Business & GST' },
  { id: 'freelancing', label: 'Freelancing' },
  { id: 'fashion', label: 'Fashion & Apparel' },
  { id: 'furniture', label: 'Furniture & Interiors' },
  { id: 'agency', label: 'Agency & Tech' },
  { id: 'hospitality', label: 'Food & Hospitality' },
  { id: 'retail', label: 'Retail & Store' },
  { id: 'health', label: 'Health & Wellness' },
  { id: 'events', label: 'Events & Photo' },
];

export const TEMPLATES = [
  {
    id: 'modern',
    name: 'Modern Minimal',
    category: 'business',
    desc: 'Cerulean Cobalt accents with geometric Outfit typography, airy dividers, and sky-tinted payable box.',
  },
  {
    id: 'corporate',
    name: 'Corporate Professional',
    category: 'business',
    desc: 'Midnight Navy masthead with warm Amber Gold trim, Public Sans hierarchy, and gold-tinted table headers.',
  },
  {
    id: 'classic',
    name: 'Classic Business',
    category: 'business',
    desc: 'Crimson Heritage editorial grid in Source Serif 4 with bordered line items and deep wine headings.',
  },
  {
    id: 'compact',
    name: 'Compact GST Invoice',
    category: 'business',
    desc: 'Deep Teal palette with crisp DM Sans typography and tighter vertical rhythm for multi-item billing.',
  },
  {
    id: 'executive',
    name: 'Executive Sapphire',
    category: 'business',
    tier: 'premium',
    desc: 'Sky-to-Sapphire header band in Manrope, high-contrast navy payable card, and ice-blue totals box.',
  },
  {
    id: 'obsidian',
    name: 'Obsidian Edge',
    category: 'business',
    tier: 'premium',
    desc: 'Charcoal & Tangerine architectural spine in bold Archivo type with solid ink header and amber summary.',
  },
  {
    id: 'editorial',
    name: 'Editorial Clean',
    category: 'freelancing',
    tier: 'premium',
    desc: 'Burnt Sienna & Champagne Gold on ivory paper pairing Cormorant Garamond headings with Lora body copy.',
  },
  {
    id: 'fintech',
    name: 'Indigo Fintech',
    category: 'agency',
    tier: 'premium',
    desc: 'Electric Indigo & Cyan cards in Plus Jakarta Sans with JetBrains Mono badges and gradient total bar.',
  },
  {
    id: 'freelance26',
    name: 'Freelance Flow',
    category: 'freelancing',
    tier: 'premium',
    desc: 'Coral & Sunset Rose dot-grid canvas in Bricolage Grotesque with rose-capped header and burgundy badge.',
  },
  {
    id: 'creator26',
    name: 'Solo Creator Pro',
    category: 'freelancing',
    tier: 'premium',
    desc: 'Royal Violet & Magenta diagonal split header in Urbanist with lavender hatch backdrop and floating cards.',
  },
  {
    id: 'fashion26',
    name: 'Atelier Runway',
    category: 'fashion',
    tier: 'premium',
    desc: 'Espresso & Warm Gold couture frame on silk-stripe paper set in high-contrast Cormorant Garamond.',
  },
  {
    id: 'boutique26',
    name: 'Boutique Lookbook',
    category: 'fashion',
    tier: 'premium',
    desc: 'Roseberry & Blush aura backdrop pairing Playfair Display titles with DM Sans details and frosted cards.',
  },
  {
    id: 'furniture26',
    name: 'Timber & Form',
    category: 'furniture',
    tier: 'premium',
    desc: 'Walnut & Amber drafting-grid layout in Archivo with heavy timber top beam and warm modular SKU grid.',
  },
  {
    id: 'interior26',
    name: 'Interior Blueprint',
    category: 'furniture',
    tier: 'premium',
    desc: 'Architectural Cyan drafting grid pairing Manrope with Space Mono specs and cobalt summary panels.',
  },
  {
    id: 'saas26',
    name: 'SaaS Velocity',
    category: 'agency',
    tier: 'premium',
    desc: 'Indigo & Aqua mesh backdrop in Outfit with floating header card and vivid gradient grand total.',
  },
  {
    id: 'studio26',
    name: 'Digital Studio Grid',
    category: 'agency',
    tier: 'premium',
    desc: 'Neo-brutalist Sunburst Yellow, Cobalt & Coral offset shadows pairing Syne display type with Space Mono.',
  },
  {
    id: 'bistro26',
    name: 'Bistro Reserve',
    category: 'hospitality',
    tier: 'premium',
    desc: 'Burgundy & Ochre dotted menu canvas pairing Fraunces display typography with warm double-ruled borders.',
  },
  {
    id: 'retail26',
    name: 'Retail Prime',
    category: 'retail',
    tier: 'premium',
    desc: 'Tangerine, Cobalt & Mint storefront tri-band in Bricolage Grotesque with dashed receipt dividers.',
  },
  {
    id: 'clinic26',
    name: 'Clinic Serenity',
    category: 'health',
    tier: 'premium',
    desc: 'Sky Blue & Soft Lavender corner aura in clean Urbanist typography with gentle rounded care panels.',
  },
  {
    id: 'gallery26',
    name: 'Prism Gallery',
    category: 'events',
    tier: 'premium',
    desc: 'Fuchsia & Deep Plum geometric corner washes pairing expressive Syne headings with DM Sans clarity.',
  },
  {
    id: 'cb-modern-studio',
    name: 'Modern Studio',
    category: 'business',
    tier: 'premium',
    desc: 'Emerald Mint rounded cards in Plus Jakarta Sans with split panels, green table header, and total bar.',
  },
  {
    id: 'cb-corporate-ocean',
    name: 'Corporate Two-Column',
    category: 'business',
    tier: 'premium',
    desc: 'Bold Slate Ocean banner header in Public Sans with pill badges, blue summary cards, and two-column flow.',
  },
  {
    id: 'cb-editorial-serif',
    name: 'Editorial Serif',
    category: 'freelancing',
    tier: 'premium',
    desc: 'Lora & Playfair Display serif typography with Rose Editorial accents, clean rules, and sharp frame.',
  },
  {
    id: 'cb-obsidian-minimal',
    name: 'Obsidian Minimal',
    category: 'business',
    tier: 'premium',
    desc: 'Obsidian Ink & Cyan monochrome cards pairing Manrope with JetBrains Mono figures and dark total bar.',
  },
  {
    id: 'cb-freelance-plum',
    name: 'Soft Rounded Freelance',
    category: 'freelancing',
    tier: 'premium',
    desc: 'Royal Plum soft-rounded header in Outfit with tinted lavender cards, pill headings, and purple total bar.',
  },
];

export function getTemplateMeta(id) {
  return TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
}
export function getTemplateDisplayName(tpl) {
  if (!tpl) return '';
  if (tpl.id === 'compact' && isUsdWorkspace()) return 'Compact Business Invoice';
  return tpl.name;
}

export const TEMPLATE_PALETTES = {
  modern: { primary: '#0284C7', secondary: '#0C4A6E', tertiary: '#E0F2FE', tint: '#F0F9FF', border: '#BAE6FD', ink: '#0F172A', paper: '#FFFFFF' },
  corporate: { primary: '#1E3A8A', secondary: '#F59E0B', tertiary: '#FDE68A', tint: '#FEF3C7', border: '#F59E0B', ink: '#0F172A', paper: '#FFFFFF' },
  classic: { primary: '#9F1239', secondary: '#881337', tertiary: '#FFE4E6', tint: '#FFF1F2', border: '#FECDD3', ink: '#1C1917', paper: '#FFFFFF' },
  compact: { primary: '#0D9488', secondary: '#134E4A', tertiary: '#CCFBF1', tint: '#F0FDFA', border: '#5EEAD4', ink: '#134E4A', paper: '#FFFFFF' },
  executive: { primary: '#0369A1', secondary: '#0284C7', tertiary: '#7DD3FC', tint: '#E0F2FE', border: '#BAE6FD', ink: '#0C4A6E', paper: '#FFFFFF' },
  obsidian: { primary: '#EA580C', secondary: '#18181B', tertiary: '#FDBA74', tint: '#FFF7ED', border: '#E4E4E7', ink: '#18181B', paper: '#FFFFFF' },
  editorial: { primary: '#9A3412', secondary: '#D97706', tertiary: '#B45309', tint: '#FFFBEB', border: '#FDE68A', ink: '#292524', paper: '#FFFDF9' },
  fintech: { primary: '#4F46E5', secondary: '#06B6D4', tertiary: '#0891B2', tint: '#EEF2FF', border: '#C7D2FE', ink: '#1E1B4B', paper: '#FFFFFF' },
  freelance26: { primary: '#E11D48', secondary: '#881337', tertiary: '#FECDD3', tint: '#FFE4E6', border: '#FDA4AF', ink: '#1F172A', paper: '#FFFFFF' },
  creator26: { primary: '#4C1D95', secondary: '#DB2777', tertiary: '#7C3AED', tint: '#F5F3FF', border: '#DDD6FE', ink: '#1E1B4B', paper: '#FFFFFF' },
  fashion26: { primary: '#92400E', secondary: '#D97706', tertiary: '#FDE68A', tint: '#FFFBEB', border: '#FCD34D', ink: '#451A03', paper: '#FFFDF8' },
  boutique26: { primary: '#BE185D', secondary: '#F472B6', tertiary: '#F5D0FE', tint: '#FDF2F8', border: '#F9A8D4', ink: '#500724', paper: '#FFFFFF' },
  furniture26: { primary: '#7C2D12', secondary: '#D97706', tertiary: '#FDE68A', tint: '#FFEDD5', border: '#FED7AA', ink: '#431407', paper: '#FFFFFF' },
  interior26: { primary: '#0284C7', secondary: '#0C4A6E', tertiary: '#38BDF8', tint: '#E0F2FE', border: '#7DD3FC', ink: '#0C4A6E', paper: '#F8FCFF' },
  saas26: { primary: '#4338CA', secondary: '#0D9488', tertiary: '#CCFBF1', tint: '#EEF2FF', border: '#C7D2FE', ink: '#1E1B4B', paper: '#FFFFFF' },
  studio26: { primary: '#1D4ED8', secondary: '#FEF08A', tertiary: '#F43F5E', tint: '#FEF9C3', border: '#111827', ink: '#111827', paper: '#FFFFFF' },
  bistro26: { primary: '#7F1D1D', secondary: '#D97706', tertiary: '#B45309', tint: '#FEF3C7', border: '#D97706', ink: '#450A0A', paper: '#FFFDF5' },
  retail26: { primary: '#EA580C', secondary: '#1D4ED8', tertiary: '#10B981', tint: '#FFEDD5', border: '#FDBA74', ink: '#1E293B', paper: '#FFFFFF' },
  clinic26: { primary: '#0284C7', secondary: '#C4B5FD', tertiary: '#7DD3FC', tint: '#E0F2FE', border: '#BAE6FD', ink: '#0F172A', paper: '#FFFFFF' },
  gallery26: { primary: '#A21CAF', secondary: '#3B0764', tertiary: '#D946EF', tint: '#FAE8FF', border: '#F0ABFC', ink: '#1F172A', paper: '#FFFFFF' },
  'cb-modern-studio': { primary: '#14A44A', secondary: '#15803D', tertiary: '#CDEBDD', tint: '#F2FAF5', border: '#D7E7DD', ink: '#222222', paper: '#FFFFFF' },
  'cb-corporate-ocean': { primary: '#1D4ED8', secondary: '#1E40AF', tertiary: '#93C5FD', tint: '#EFF6FF', border: '#BFDBFE', ink: '#0F172A', paper: '#FFFFFF' },
  'cb-editorial-serif': { primary: '#BE123C', secondary: '#9F1239', tertiary: '#FDA4AF', tint: '#FFF1F2', border: '#FECDD3', ink: '#1F1720', paper: '#FFFFFF' },
  'cb-obsidian-minimal': { primary: '#0891B2', secondary: '#18181B', tertiary: '#67E8F9', tint: '#F4F4F5', border: '#E4E4E7', ink: '#18181B', paper: '#FFFFFF' },
  'cb-freelance-plum': { primary: '#6D28D9', secondary: '#4C1D95', tertiary: '#C4B5FD', tint: '#F5F3FF', border: '#DDD6FE', ink: '#1E1B4B', paper: '#FFFFFF' },
};

export const COLOR_ROLES = [
  { key: 'primary', label: 'Primary', fullLabel: 'Primary Colour' },
  { key: 'secondary', label: 'Secondary', fullLabel: 'Secondary Colour' },
  { key: 'tertiary', label: 'Tertiary', fullLabel: 'Tertiary Colour' },
  { key: 'tint', label: 'Surface', fullLabel: 'Surface Tint' },
  { key: 'border', label: 'Border', fullLabel: 'Border & Lines' },
  { key: 'ink', label: 'Ink / Text', fullLabel: 'Ink & Text' },
  { key: 'paper', label: 'Paper', fullLabel: 'Paper Background' },
];

export function normalizeHex(raw) {
  const s = String(raw || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(s)) {
    return ('#' + s[0] + s[0] + s[1] + s[1] + s[2] + s[2]).toUpperCase();
  }
  if (/^[0-9a-f]{6}$/i.test(s)) {
    return ('#' + s).toUpperCase();
  }
  return '';
}

export function hexToRgbObj(hex) {
  const norm = normalizeHex(hex) || '#000000';
  const n = parseInt(norm.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function hexToRgbStr(hex) {
  const { r, g, b } = hexToRgbObj(hex);
  return r + ', ' + g + ', ' + b;
}

export function hsvToRgb(h, s, v) {
  const hue = ((Number(h) % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, Number(s))) / 100;
  const val = Math.max(0, Math.min(100, Number(v))) / 100;
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let rp = 0, gp = 0, bp = 0;
  if (hue < 60) { rp = c; gp = x; }
  else if (hue < 120) { rp = x; gp = c; }
  else if (hue < 180) { gp = c; bp = x; }
  else if (hue < 240) { gp = x; bp = c; }
  else if (hue < 300) { rp = x; bp = c; }
  else { rp = c; bp = x; }
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
  };
}

export function hsvToHex(h, s, v) {
  const { r, g, b } = hsvToRgb(h, s, v);
  const toHex = (n) => n.toString(16).padStart(2, '0').toUpperCase();
  return '#' + toHex(r) + toHex(g) + toHex(b);
}

export function hexToHsv(hex) {
  const { r, g, b } = hexToRgbObj(hex);
  const rp = r / 255;
  const gp = g / 255;
  const bp = b / 255;
  const max = Math.max(rp, gp, bp);
  const min = Math.min(rp, gp, bp);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rp) h = 60 * (((gp - bp) / d) % 6);
    else if (max === gp) h = 60 * ((bp - rp) / d + 2);
    else h = 60 * ((rp - gp) / d + 4);
  }
  if (h < 0) h += 360;
  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return { h: Math.round(h), s: Math.round(s), v: Math.round(v) };
}

export function getDefaultTemplatePalette(templateId) {
  return Object.assign({}, TEMPLATE_PALETTES[templateId] || TEMPLATE_PALETTES.modern);
}

export function getResolvedInvoiceColors(inv) {
  const base = getDefaultTemplatePalette((inv && inv.template) || 'modern');
  if (inv && inv.colors && typeof inv.colors === 'object') {
    COLOR_ROLES.forEach(({ key }) => {
      const hex = normalizeHex(inv.colors[key]);
      if (hex) base[key] = hex;
    });
  }
  return base;
}

export function getResolvedInvoiceTransparency(inv) {
  const out = {};
  const src = (inv && inv.colorTransparency && typeof inv.colorTransparency === 'object') ? inv.colorTransparency : null;
  COLOR_ROLES.forEach(({ key }) => {
    const raw = src ? Number(src[key]) : 0;
    out[key] = Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw))) : 0;
  });
  return out;
}

export function getCssColorValue(hex, transparencyPct) {
  const norm = normalizeHex(hex) || '#000000';
  const tPct = Math.max(0, Math.min(100, Math.round(Number(transparencyPct) || 0)));
  if (tPct <= 0) return norm;
  const alpha = Number((1 - tPct / 100).toFixed(2));
  return 'rgba(' + hexToRgbStr(norm) + ', ' + alpha + ')';
}

export function applyInvoiceColorVars(sheet, inv) {
  if (!sheet) return;
  const base = getDefaultTemplatePalette((inv && inv.template) || 'modern');
  const custom = (inv && inv.colors && typeof inv.colors === 'object') ? inv.colors : null;
  const trans = getResolvedInvoiceTransparency(inv);
  COLOR_ROLES.forEach(({ key }) => {
    const hex = custom ? normalizeHex(custom[key]) : '';
    const tPct = trans[key] || 0;
    const alpha = Number((1 - tPct / 100).toFixed(2));
    if (hex || tPct > 0) {
      const effHex = hex || base[key];
      const rgb = hexToRgbStr(effHex);
      const cssVal = alpha < 1 ? ('rgba(' + rgb + ', ' + alpha + ')') : effHex;
      sheet.style.setProperty('--tpl-' + key, cssVal);
      sheet.style.setProperty('--tpl-' + key + '-rgb', rgb);
      if (alpha < 1) {
        sheet.style.setProperty('--tpl-' + key + '-a', String(alpha));
      } else {
        sheet.style.removeProperty('--tpl-' + key + '-a');
      }
      if (key === 'ink') {
        sheet.style.setProperty('--tpl-muted', 'rgba(' + rgb + ', ' + Number((0.66 * alpha).toFixed(3)) + ')');
      }
    } else {
      sheet.style.removeProperty('--tpl-' + key);
      sheet.style.removeProperty('--tpl-' + key + '-rgb');
      sheet.style.removeProperty('--tpl-' + key + '-a');
      if (key === 'ink') {
        sheet.style.removeProperty('--tpl-muted');
      }
    }
  });
}
export function getTemplateDisplayDesc(tpl) {
  if (!tpl) return '';
  if (tpl.id === 'compact' && isUsdWorkspace()) {
    return 'Tighter vertical rhythm built for multi-item US Sales Tax billing on a single crisp page.';
  }
  return tpl.desc;
}
