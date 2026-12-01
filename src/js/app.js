document.addEventListener('DOMContentLoaded', () => {
  // Tab navigation
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + tab).classList.add('active');
      if (tab === 'report') window.loadReport?.();
      if (tab === 'purchase') window.loadProducts?.();
    });
  });

  // Open customer window
  document.getElementById('btn-open-customer').addEventListener('click', () => {
    window.api.openCustomerWindow();
  });

  // Initial load
  window.loadProducts?.();
  document.getElementById('barcode-input').focus();
});
