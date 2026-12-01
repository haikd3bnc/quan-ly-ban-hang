window.loadReport = async function () {
  const { products, profitStats, recentOrders } = await window.api.getReport();

  // Stats
  document.getElementById('stats-grid').innerHTML = `
    <div class="stat-card">
      <div class="label">Doanh thu</div>
      <div class="value blue">${fmt(profitStats.revenue)}</div>
    </div>
    <div class="stat-card">
      <div class="label">Vốn (giá nhập)</div>
      <div class="value">${fmt(profitStats.cost)}</div>
    </div>
    <div class="stat-card">
      <div class="label">Lợi nhuận</div>
      <div class="value green">${fmt(profitStats.profit)}</div>
    </div>
    <div class="stat-card">
      <div class="label">SP đã bán</div>
      <div class="value">${profitStats.items_sold}</div>
    </div>
  `;

  // Stock
  const stockTbody = document.querySelector('#stock-table tbody');
  stockTbody.innerHTML = '';
  products.forEach(p => {
    const tr = document.createElement('tr');
    const color = p.stock <= 0 ? 'color:#dc2626;font-weight:bold;' :
                  p.stock < 5  ? 'color:#ea580c;' : '';
    tr.innerHTML = `
      <td>${p.code}</td>
      <td>${p.barcode}</td>
      <td>${p.name || ''}</td>
      <td style="${color}">${p.stock}</td>
      <td>${fmt(p.import_price)}</td>
      <td>${fmt(p.sale_price)}</td>`;
    stockTbody.appendChild(tr);
  });

  // Recent orders
  const orderTbody = document.querySelector('#orders-table tbody');
  orderTbody.innerHTML = '';
  recentOrders.forEach(o => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${o.order_code}</td>
      <td>${o.created_at}</td>
      <td>${o.items_desc}</td>
      <td>${fmt(o.total)}</td>`;
    orderTbody.appendChild(tr);
  });
};

document.getElementById('btn-refresh-report').addEventListener('click', () => {
  window.loadReport?.();
});
