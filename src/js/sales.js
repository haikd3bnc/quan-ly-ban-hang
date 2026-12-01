let cart = [];
let customerWindowOpened = false;

const barcodeInput = document.getElementById('barcode-input');
const paidInput = document.getElementById('paid-input');

/* -------- BARCODE SCAN -------- */
barcodeInput.addEventListener('keydown', async (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    const val = barcodeInput.value.trim();
    if (!val) return;
    await addProductByBarcode(val);
    barcodeInput.value = '';
    barcodeInput.focus();
  }
});

async function addProductByBarcode(val) {
  const p = await window.api.findByBarcode(val);
  if (!p) {
    alert(`❌ Không tìm thấy sản phẩm với mã: ${val}`);
    return;
  }
  const existing = cart.find(it => it.product_id === p.id);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({
      product_id: p.id,
      code: p.code,
      name: p.name,
      barcode: p.barcode,
      unit_price: p.sale_price,
      import_price: p.import_price,
      quantity: 1
    });
  }
  renderCart();
}

/* -------- RENDER CART -------- */
function renderCart() {
  const tbody = document.querySelector('#cart-table tbody');
  const emptyMsg = document.getElementById('empty-cart');
  tbody.innerHTML = '';
  let total = 0;

  if (cart.length === 0) {
    emptyMsg.style.display = 'block';
  } else {
    emptyMsg.style.display = 'none';
  }

  cart.forEach((it, idx) => {
    const sub = it.unit_price * it.quantity;
    total += sub;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${it.code}</td>
      <td>${it.name || ''}</td>
      <td>
        <button class="qty-btn" data-idx="${idx}" data-delta="-1">−</button>
        <span class="qty">${it.quantity}</span>
        <button class="qty-btn" data-idx="${idx}" data-delta="1">+</button>
      </td>
      <td>${fmt(it.unit_price)}</td>
      <td>${fmt(sub)}</td>
      <td><button class="remove-btn" data-idx="${idx}">✕</button></td>
    `;
    tbody.appendChild(tr);
  });

  document.getElementById('total-amount').textContent = fmt(total);
  updateChange();
  pushCustomerDisplay();
}

document.querySelector('#cart-table').addEventListener('click', (e) => {
  const t = e.target;
  if (t.classList.contains('qty-btn')) {
    const idx = +t.dataset.idx;
    const delta = +t.dataset.delta;
    cart[idx].quantity += delta;
    if (cart[idx].quantity <= 0) cart.splice(idx, 1);
    renderCart();
  }
  if (t.classList.contains('remove-btn')) {
    cart.splice(+t.dataset.idx, 1);
    renderCart();
  }
});

/* -------- CHANGE -------- */
function updateChange() {
  const total = cart.reduce((s, it) => s + it.unit_price * it.quantity, 0);
  const paid = +paidInput.value || 0;
  const change = paid - total;
  const el = document.getElementById('change-amount');
  el.textContent = fmt(change);
  el.style.color = change < 0 ? '#dc2626' : '#059669';
}
paidInput.addEventListener('input', updateChange);

/* -------- CUSTOMER DISPLAY -------- */
function pushCustomerDisplay() {
  if (!customerWindowOpened) return;
  const total = cart.reduce((s, it) => s + it.unit_price * it.quantity, 0);
  window.api.updateCustomerDisplay({
    items: cart.map(it => ({
      code: it.code, name: it.name,
      quantity: it.quantity, unit_price: it.unit_price
    })),
    total
  });
}

// Open customer display (also ensures main pushes current state)
document.getElementById('btn-open-customer').addEventListener('click', () => {
  customerWindowOpened = true;
});

/* -------- CHECKOUT -------- */
async function checkout(shouldPrint) {
  if (cart.length === 0) return alert('Giỏ hàng trống!');
  const total = cart.reduce((s, it) => s + it.unit_price * it.quantity, 0);
  const paid = +paidInput.value || 0;
  if (paid < total) {
    if (!confirm('Khách đưa chưa đủ tiền. Vẫn chốt đơn?')) return;
  }

  const order = await window.api.createOrder({ items: cart, paid });
  const change = paid - total;

  if (shouldPrint) printBill(order, cart.slice(), total, paid, change);

  cart = [];
  paidInput.value = 0;
  renderCart();
  barcodeInput.focus();
}

document.getElementById('btn-checkout').addEventListener('click', () => checkout(false));
document.getElementById('btn-checkout-print').addEventListener('click', () => checkout(true));
document.getElementById('btn-clear-cart').addEventListener('click', () => {
  if (cart.length && confirm('Xoá toàn bộ giỏ hàng?')) {
    cart = [];
    renderCart();
  }
});

/* -------- PRINT BILL -------- */
function printBill(order, items, total, paid, change) {
  const rows = items.map(it => `
    <tr>
      <td>${escapeHTML(it.name || it.code)}</td>
      <td class="r">${it.quantity}</td>
      <td class="r">${fmt(it.unit_price)}</td>
      <td class="r">${fmt(it.unit_price * it.quantity)}</td>
    </tr>`).join('');

  const html = `
    <div class="bill">
      <h2>HOÁ ĐƠN</h2>
      <div class="meta">
        Mã: ${order.order_code}<br>
        ${now()}
      </div>
      <table>
        <thead>
          <tr><th>Sản phẩm</th><th class="r">SL</th><th class="r">Giá</th><th class="r">T.Tiền</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="summary">
        <div class="row total"><span>TỔNG:</span><span>${fmt(total)}</span></div>
        <div class="row"><span>Khách đưa:</span><span>${fmt(paid)}</span></div>
        <div class="row"><span>Tiền thối:</span><span>${fmt(change)}</span></div>
      </div>
      <div class="thanks">Cảm ơn quý khách!</div>
    </div>`;
  printHTML(html);
}
