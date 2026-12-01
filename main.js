const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const Database = require('better-sqlite3');

let mainWindow = null;
let customerWindow = null;
let db = null;
let customerDisplayState = { items: [], total: 0 };

/* ---------- DATABASE ---------- */
function getDB() {
  if (db) return db;
  const dbPath = path.join(app.getPath('userData'), 'shop.db');
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      barcode TEXT UNIQUE,
      name TEXT,
      import_price REAL NOT NULL DEFAULT 0,
      sale_price REAL NOT NULL DEFAULT 0,
      stock INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS imports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      import_price REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      FOREIGN KEY(product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT UNIQUE NOT NULL,
      total REAL NOT NULL DEFAULT 0,
      paid REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      import_price REAL NOT NULL,
      FOREIGN KEY(order_id) REFERENCES orders(id),
      FOREIGN KEY(product_id) REFERENCES products(id)
    );
  `);
  return db;
}

/* ---------- WINDOWS ---------- */
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'Quản Lý Bán Hàng',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
}

function createCustomerWindow() {
  if (customerWindow && !customerWindow.isDestroyed()) {
    customerWindow.focus();
    return;
  }
  customerWindow = new BrowserWindow({
    width: 900,
    height: 700,
    title: 'Màn hình khách hàng',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  customerWindow.loadFile(path.join(__dirname, 'src', 'customer.html'));
  customerWindow.webContents.on('did-finish-load', () => {
    customerWindow.webContents.send('customer:update', customerDisplayState);
  });
  customerWindow.on('closed', () => { customerWindow = null; });
}

/* ---------- IPC: PRODUCTS ---------- */
ipcMain.handle('product:add', (e, data) => {
  const db = getDB();
  const { code, name, import_price, sale_price, quantity } = data;

  const tx = db.transaction(() => {
    const existing = db.prepare('SELECT * FROM products WHERE code = ?').get(code);
    let productId;

    if (existing) {
      productId = existing.id;
      db.prepare(`UPDATE products
                  SET stock = stock + ?, import_price = ?, sale_price = ?,
                      name = COALESCE(NULLIF(?, ''), name)
                  WHERE id = ?`)
        .run(quantity, import_price, sale_price, name || '', productId);
    } else {
      const res = db.prepare(`INSERT INTO products (code, barcode, name, import_price, sale_price, stock)
                              VALUES (?, '', ?, ?, ?, ?)`)
        .run(code, name || '', import_price, sale_price, quantity);
      productId = res.lastInsertRowid;
      const barcode = 'SP' + String(productId).padStart(6, '0');
      db.prepare('UPDATE products SET barcode = ? WHERE id = ?').run(barcode, productId);
    }

    db.prepare('INSERT INTO imports (product_id, quantity, import_price) VALUES (?, ?, ?)')
      .run(productId, quantity, import_price);

    return db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  });

  return tx();
});

ipcMain.handle('product:list', () => {
  return getDB().prepare('SELECT * FROM products ORDER BY created_at DESC').all();
});

ipcMain.handle('product:findByBarcode', (e, val) => {
  const d = getDB();
  const byBarcode = d.prepare('SELECT * FROM products WHERE barcode = ?').get(val);
  if (byBarcode) return byBarcode;
  return d.prepare('SELECT * FROM products WHERE code = ?').get(val);
});

/* ---------- IPC: ORDERS ---------- */
ipcMain.handle('order:create', (e, data) => {
  const db = getDB();
  const { items, paid } = data;
  const total = items.reduce((s, it) => s + it.unit_price * it.quantity, 0);
  const orderCode = 'HD' + Date.now();

  const tx = db.transaction(() => {
    const res = db.prepare('INSERT INTO orders (order_code, total, paid) VALUES (?, ?, ?)')
      .run(orderCode, total, paid);
    const orderId = res.lastInsertRowid;

    const insItem = db.prepare(`INSERT INTO order_items
      (order_id, product_id, quantity, unit_price, import_price) VALUES (?,?,?,?,?)`);
    const updStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');

    for (const it of items) {
      insItem.run(orderId, it.product_id, it.quantity, it.unit_price, it.import_price);
      updStock.run(it.quantity, it.product_id);
    }

    return db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  });

  return tx();
});

/* ---------- IPC: REPORT ---------- */
ipcMain.handle('report:get', () => {
  const db = getDB();
  const products = db.prepare('SELECT * FROM products ORDER BY stock ASC, code ASC').all();

  const profitStats = db.prepare(`
    SELECT
      COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS revenue,
      COALESCE(SUM(oi.quantity * oi.import_price), 0) AS cost,
      COALESCE(SUM(oi.quantity * (oi.unit_price - oi.import_price)), 0) AS profit,
      COALESCE(SUM(oi.quantity), 0) AS items_sold
    FROM order_items oi
  `).get();

  const recentOrders = db.prepare(`
    SELECT o.*, GROUP_CONCAT(p.code || ' x' || oi.quantity, ', ') AS items_desc
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p ON p.id = oi.product_id
    GROUP BY o.id
    ORDER BY o.id DESC
    LIMIT 50
  `).all();

  return { products, profitStats, recentOrders };
});

/* ---------- IPC: WINDOWS / PRINT / CUSTOMER ---------- */
ipcMain.handle('window:openCustomer', () => { createCustomerWindow(); });

ipcMain.on('customer:update', (e, data) => {
  customerDisplayState = data;
  if (customerWindow && !customerWindow.isDestroyed()) {
    customerWindow.webContents.send('customer:update', data);
  }
});

ipcMain.on('window:print', (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  if (win) win.webContents.print({ silent: false, printBackground: true });
});

/* ---------- APP LIFECYCLE ---------- */
app.whenReady().then(() => {
  getDB();
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
