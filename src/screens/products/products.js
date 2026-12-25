import { normalizeCurrency } from '../../core/constants.js';
import { getWorkspaceCurrency, isUsdWorkspace, applyCurrencyModeUi } from '../../core/currency.js';
import { state } from '../../core/state.js';
import { Utils, iconSvg } from '../../core/utils.js';
import { Storage } from '../../core/storage.js';
import { UI } from '../../core/ui.js';

export const Products = {
  render() {
    applyCurrencyModeUi();
    const usd = isUsdWorkspace();
    const wsCur = getWorkspaceCurrency();
    const taxLbl = usd ? 'Sales Tax' : 'GST';
    const q = state.prodFilter.search.trim().toLowerCase();
    const cat = state.prodFilter.category || 'all';
    const list = state.data.products.filter((p) => {
      const pCat = p.category || 'service';
      if (cat !== 'all' && pCat !== cat) return false;
      if (!q) return true;
      return [p.name, p.description, p.sku].some((f) => String(f || '').toLowerCase().includes(q));
    });
    document.getElementById('prod-count-label').textContent = '(' + list.length + ')';

    const isGrid = state.prodFilter.view === 'grid';
    document.getElementById('prod-table-card').hidden = isGrid;
    document.getElementById('prod-grid-wrap').hidden = !isGrid;

    if (!isGrid) {
      const tbody = document.getElementById('prod-table-tbody');
      const tableWrap = tbody.closest('.table-wrap');
      if (tableWrap) tableWrap.classList.toggle('is-empty', !list.length);
      if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="6"><div class="empty-state"><div class="empty-title">No items in library</div><div class="empty-desc">Save reusable products and services for one-click invoice entry.</div><button type="button" class="btn btn-primary btn-sm" id="prod-empty-add">Add Product / Service</button></div></td></tr>';
        const btn = document.getElementById('prod-empty-add');
        if (btn) btn.onclick = () => this.openForm();
        return;
      }
      tbody.innerHTML = list.map((p) =>
        '<tr>' +
          '<td><div class="fw-600">' + Utils.esc(p.name) + ' <span class="text-subtle mono" style="font-size:10.5px;font-weight:500">· ' + (p.category === 'product' ? 'Product' : 'Service') + '</span></div><div class="text-subtle" style="font-size:12px">' + Utils.esc(p.description || '') + '</div></td>' +
          '<td class="mono text-muted">' + Utils.esc(p.sku || '—') + '</td>' +
          '<td>' + Utils.esc(p.unit || 'unit') + '</td>' +
          '<td class="right mono fw-600">' + Utils.esc(Utils.money(p.price, wsCur)) + '<div class="text-subtle" style="font-size:10.5px;font-weight:400">' + (p.taxInclusive ? 'incl. ' + taxLbl : 'excl. ' + taxLbl) + '</div></td>' +
          '<td class="right mono text-muted">' + (Number(p.gstRate) || 0) + '%</td>' +
          '<td class="right"><div class="row-actions">' +
            '<button type="button" class="btn-icon sm" data-edit-prod="' + Utils.esc(p.id) + '" title="Edit">' + iconSvg('edit') + '</button>' +
            '<button type="button" class="btn-icon sm" data-del-prod="' + Utils.esc(p.id) + '" title="Delete">' + iconSvg('trash') + '</button>' +
          '</div></td>' +
        '</tr>'
      ).join('');
    } else {
      const wrap = document.getElementById('prod-grid-wrap');
      if (!list.length) {
        wrap.innerHTML = '<div class="card" style="grid-column:1/-1"><div class="empty-state"><div class="empty-title">No items in library</div><button type="button" class="btn btn-primary btn-sm" id="prod-empty-add2">Add Product / Service</button></div></div>';
        const btn = document.getElementById('prod-empty-add2');
        if (btn) btn.onclick = () => this.openForm();
        return;
      }
      wrap.innerHTML = list.map((p) =>
        '<article class="product-card card-hover">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">' +
            '<div><div class="fw-700" style="font-size:15px">' + Utils.esc(p.name) + '</div><div class="mono text-subtle" style="font-size:11.5px">' + (p.category === 'product' ? 'Product' : 'Service') + ' · ' + Utils.esc(p.sku || '—') + ' · ' + Utils.esc(p.unit || 'unit') + '</div></div>' +
            '<div class="row-actions"><button type="button" class="btn-icon sm" data-edit-prod="' + Utils.esc(p.id) + '">' + iconSvg('edit') + '</button><button type="button" class="btn-icon sm" data-del-prod="' + Utils.esc(p.id) + '">' + iconSvg('trash') + '</button></div>' +
          '</div>' +
          '<div class="text-muted" style="font-size:12.5px;min-height:34px">' + Utils.esc(p.description || '') + '</div>' +
          '<div style="display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid var(--grey);padding-top:10px">' +
            '<span class="product-price">' + Utils.esc(Utils.money(p.price, wsCur)) + '</span>' +
            '<span class="mono text-subtle" style="font-size:11.5px">' + taxLbl + ' ' + (Number(p.gstRate) || 0) + '% · ' + (p.taxInclusive ? 'Incl.' : 'Excl.') + '</span>' +
          '</div>' +
        '</article>'
      ).join('');
    }
  },
  openForm(existing) {
    const usd = isUsdWorkspace();
    const taxLbl = usd ? 'Sales Tax' : 'GST';
    const p = existing || { name: '', description: '', sku: '', unit: 'pcs', price: 0, gstRate: usd ? 0 : 18, category: 'service', taxInclusive: false };
    UI.openModal({
      title: existing ? 'Edit Product / Service' : 'Add Product / Service',
      bodyHtml:
        '<div class="grid-2">' +
          '<div class="field"><label class="field-label">Name *</label><input id="mp-name" class="input" value="' + Utils.esc(p.name) + '" placeholder="Product or service name" /><div class="field-error" id="mp-name-err" hidden></div></div>' +
          '<div class="field"><label class="field-label">Type</label><select id="mp-cat" class="select"><option value="service"' + (p.category !== 'product' ? ' selected' : '') + '>Service</option><option value="product"' + (p.category === 'product' ? ' selected' : '') + '>Product</option></select></div>' +
        '</div>' +
        '<div class="field"><label class="field-label">Description</label><textarea id="mp-desc" class="textarea" rows="2">' + Utils.esc(p.description) + '</textarea></div>' +
        '<div class="grid-2">' +
          '<div class="field"><label class="field-label">' + (usd ? 'SKU / Item Code' : 'SKU / HSN / SAC Code') + '</label><input id="mp-sku" class="input mono" value="' + Utils.esc(p.sku) + '" placeholder="SRV-01" /></div>' +
          '<div class="field"><label class="field-label">Unit</label><input id="mp-unit" class="input" value="' + Utils.esc(p.unit) + '" placeholder="pcs / hrs / project" /></div>' +
        '</div>' +
        '<div class="grid-2">' +
          '<div class="field"><label class="field-label">Selling Price *</label><input id="mp-price" type="number" min="0" step="any" class="input mono" value="' + Utils.esc(p.price) + '" /><div class="field-error" id="mp-price-err" hidden></div></div>' +
          '<div class="field"><label class="field-label">' + taxLbl + ' Rate (%)</label><input id="mp-gst" type="number" min="0" max="100" step="0.25" class="input mono" value="' + Utils.esc(p.gstRate) + '" /><div class="field-error" id="mp-gst-err" hidden></div></div>' +
        '</div>' +
        '<label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;color:var(--dark-70);cursor:pointer"><input type="checkbox" id="mp-incl"' + (p.taxInclusive ? ' checked' : '') + ' /> Price is inclusive of ' + taxLbl + '</label>',
      footHtml:
        '<button type="button" class="btn btn-secondary btn-sm" id="mp-cancel">Cancel</button>' +
        '<button type="button" class="btn btn-primary btn-sm" id="mp-save">Save Item</button>',
    });
    document.getElementById('mp-cancel').onclick = () => UI.closeModal();
    const saveRec = (rec) => {
      if (existing) {
        state.data.products = state.data.products.map((x) => (x.id === existing.id ? rec : x));
      } else {
        state.data.products.unshift(rec);
      }
      Storage.save();
      UI.closeModal();
      this.render();
      UI.toast(existing ? 'Item updated (past invoices unchanged)' : 'Item added to library');
    };
    document.getElementById('mp-save').onclick = () => {
      const name = document.getElementById('mp-name').value.trim();
      const rawPrice = document.getElementById('mp-price').value;
      const rawGst = document.getElementById('mp-gst').value;
      const price = Number(rawPrice);
      const gstRate = Number(rawGst);
      const okName = Utils.setFieldErr('mp-name', 'mp-name-err', name ? '' : 'Item name is required.');
      const okPrice = Utils.setFieldErr('mp-price', 'mp-price-err', rawPrice !== '' && Number.isFinite(price) && price >= 0 ? '' : 'Enter a valid non-negative price.');
      const okGst = Utils.setFieldErr('mp-gst', 'mp-gst-err', Number.isFinite(gstRate) && gstRate >= 0 && gstRate <= 100 ? '' : taxLbl + ' rate must be between 0% and 100%.');
      if (!okName || !okPrice || !okGst) return;
      const sku = document.getElementById('mp-sku').value.trim();
      const rec = {
        id: existing ? existing.id : Utils.uid(),
        name,
        category: document.getElementById('mp-cat').value,
        description: document.getElementById('mp-desc').value.trim(),
        sku,
        unit: document.getElementById('mp-unit').value.trim() || 'unit',
        price,
        gstRate,
        currency: getWorkspaceCurrency(),
        taxInclusive: document.getElementById('mp-incl').checked,
      };
      const dup = state.data.products.find((x) => {
        if (existing && x.id === existing.id) return false;
        return x.name && x.name.toLowerCase() === name.toLowerCase();
      });
      if (dup) {
        UI.confirm('Duplicate Item Name', 'An item named "' + dup.name + '" already exists in your library. Save this item anyway?', 'Save Anyway', () => saveRec(rec));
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
        UI.toast('CSV appears empty or missing header row (need at least Name and Price).');
        return;
      }
      const wsCur = getWorkspaceCurrency();
      const defRate = wsCur === 'USD' ? 8.25 : 18;
      let added = 0, skipped = 0;
      rows.forEach((r) => {
        const name = (r.name || r.item || r.itemname || r.product || r.service || '').trim();
        if (!name) { skipped++; return; }
        const dup = state.data.products.some((x) => x.name && x.name.toLowerCase() === name.toLowerCase());
        if (dup) { skipped++; return; }
        const rawPrice = Number(String(r.price || r.rate || r.sellingprice || r.amount || '0').replace(/[^0-9.\-]/g, ''));
        const price = Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 0;
        const rawTax = r.gstrate != null && r.gstrate !== '' ? r.gstrate : (r.salestax != null && r.salestax !== '' ? r.salestax : (r.taxrate != null && r.taxrate !== '' ? r.taxrate : r.tax));
        const parsedTax = rawTax != null && rawTax !== '' ? Number(String(rawTax).replace(/[^0-9.\-]/g, '')) : defRate;
        const gstRate = Number.isFinite(parsedTax) && parsedTax >= 0 && parsedTax <= 100 ? parsedTax : defRate;
        const catRaw = String(r.category || r.type || '').toLowerCase();
        state.data.products.unshift({
          id: Utils.uid(),
          name,
          category: catRaw.includes('prod') ? 'product' : 'service',
          description: (r.description || r.desc || '').trim(),
          sku: (r.sku || r.hsn || r.sac || r.code || '').trim(),
          unit: (r.unit || r.uom || 'pcs').trim() || 'pcs',
          price,
          gstRate,
          currency: wsCur,
          taxInclusive: /^(true|yes|1|incl)$/i.test(String(r.taxinclusive || r.inclusive || '')),
        });
        added++;
      });
      if (added > 0) {
        Storage.save();
        this.render();
      }
      UI.toast(added > 0
        ? 'Imported ' + added + ' item(s)' + (skipped ? ' (' + skipped + ' skipped/duplicate)' : '')
        : 'No new items imported (' + skipped + ' skipped/duplicate).');
    };
    reader.readAsText(file);
  },
};


export function initProductsEvents() {
  // Products events
  document.getElementById('btn-add-product').addEventListener('click', () => Products.openForm());
  const btnImpProd = document.getElementById('btn-import-products');
  const prodCsvInp = document.getElementById('prod-csv-input');
  if (btnImpProd && prodCsvInp) {
    btnImpProd.addEventListener('click', () => prodCsvInp.click());
    prodCsvInp.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) Products.importCsv(file);
      e.target.value = '';
    });
  }
  document.getElementById('prod-search').addEventListener('input', (e) => { state.prodFilter.search = e.target.value; Products.render(); });
  document.getElementById('prod-cat-filter').addEventListener('change', (e) => { state.prodFilter.category = e.target.value; Products.render(); });
  document.getElementById('prod-view-toggle').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pview]');
    if (!b) return;
    state.prodFilter.view = b.getAttribute('data-pview');
    document.querySelectorAll('#prod-view-toggle .seg-btn').forEach((x) => x.classList.toggle('is-active', x === b));
    Products.render();
  });
  document.getElementById('view-products').addEventListener('click', (e) => {
    const ed = e.target.closest('[data-edit-prod]');
    if (ed) {
      const p = state.data.products.find((x) => x.id === ed.getAttribute('data-edit-prod'));
      if (p) Products.openForm(p);
      return;
    }
    const del = e.target.closest('[data-del-prod]');
    if (del) {
      const id = del.getAttribute('data-del-prod');
      UI.confirm('Delete Item', 'Remove this product or service from your library?', 'Delete', () => {
        state.data.products = state.data.products.filter((x) => x.id !== id);
        Storage.save();
        Products.render();
        UI.toast('Item removed');
      });
    }
  });
}
