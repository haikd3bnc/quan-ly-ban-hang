const fmt = (n) => new Intl.NumberFormat('vi-VN').format(Math.round(n || 0)) + ' đ';
const now = () => new Date().toLocaleString('vi-VN');

function printHTML(html) {
  const c = document.getElementById('print-container');
  c.innerHTML = html;
  setTimeout(() => { window.print(); }, 100);
}

window.addEventListener('afterprint', () => {
  document.getElementById('print-container').innerHTML = '';
});

// Render 1 label tem sản phẩm (SVG barcode) vào 1 svg element
function renderBarcode(svgEl, value) {
  try {
    JsBarcode(svgEl, value, {
      format: 'CODE128',
      width: 1.6,
      height: 50,
      displayValue: true,
      fontSize: 14,
      margin: 2
    });
  } catch (e) {
    console.error('Barcode render error', e);
  }
}

// Tạo HTML cho 1 label
function labelHTML(product, qty) {
  let html = '';
  for (let i = 0; i < qty; i++) {
    html += `
      <div class="label">
        <div class="label-title">${escapeHTML(product.name || product.code)}</div>
        <svg class="label-barcode" data-value="${escapeHTML(product.barcode)}"></svg>
        <div class="label-price">${fmt(product.sale_price)}</div>
      </div>`;
  }
  return html;
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
