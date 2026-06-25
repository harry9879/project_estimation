import Database from 'better-sqlite3'
import { app } from 'electron'
import { join } from 'path'

let db

export function initDatabase() {
  const dbPath = join(app.getPath('userData'), 'shop-management.db')
  db = new Database(dbPath)

  // Enable WAL mode for better performance
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')

  // Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      total REAL DEFAULT 0,
      custom_title TEXT,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL,
      item_name TEXT NOT NULL,
      qty REAL NOT NULL,
      rate REAL NOT NULL,
      amount REAL NOT NULL,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      payment_date TEXT NOT NULL,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT,
      role TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS employee_payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      payment_date TEXT NOT NULL,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      rate REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `)

  // Migration: add custom_title if it doesn't exist yet (for existing DBs)
  const cols = db.pragma('table_info(invoices)').map((c) => c.name)
  if (!cols.includes('custom_title')) {
    db.prepare('ALTER TABLE invoices ADD COLUMN custom_title TEXT').run()
  }
  if (!cols.includes('note')) {
    db.prepare('ALTER TABLE invoices ADD COLUMN note TEXT').run()
  }

  return db
}

// ─── Customer Operations ───────────────────────────────────────────

export function getCustomers() {
  return db
    .prepare(
      `SELECT c.*,
        COALESCE((SELECT SUM(total) FROM invoices WHERE customer_id = c.id), 0) as total_purchases,
        COALESCE((SELECT SUM(amount) FROM payments WHERE customer_id = c.id), 0) as total_payments
      FROM customers c
      ORDER BY c.created_at DESC`
    )
    .all()
}

export function searchCustomers(query) {
  return db
    .prepare(
      `SELECT c.*,
        COALESCE((SELECT SUM(total) FROM invoices WHERE customer_id = c.id), 0) as total_purchases,
        COALESCE((SELECT SUM(amount) FROM payments WHERE customer_id = c.id), 0) as total_payments
      FROM customers c
      WHERE c.name LIKE ? OR c.phone LIKE ?
      ORDER BY c.created_at DESC`
    )
    .all(`%${query}%`, `%${query}%`)
}

export function addCustomer(data) {
  const stmt = db.prepare('INSERT INTO customers (name, phone) VALUES (?, ?)')
  const result = stmt.run(data.name, data.phone || null)
  return { id: result.lastInsertRowid, ...data }
}

export function updateCustomer(data) {
  db.prepare('UPDATE customers SET name = ?, phone = ? WHERE id = ?').run(
    data.name,
    data.phone || null,
    data.id
  )
  return data
}

export function deleteCustomer(id) {
  db.prepare('DELETE FROM customers WHERE id = ?').run(id)
  return { success: true }
}

export function getCustomerById(id) {
  return db
    .prepare(
      `SELECT c.*,
        COALESCE((SELECT SUM(total) FROM invoices WHERE customer_id = c.id), 0) as total_purchases,
        COALESCE((SELECT SUM(amount) FROM payments WHERE customer_id = c.id), 0) as total_payments
      FROM customers c
      WHERE c.id = ?`
    )
    .get(id)
}

// ─── Invoice Operations ───────────────────────────────────────────

export function createInvoice(data) {
  const createInvoiceTx = db.transaction((invoiceData) => {
    // Insert invoice
    const invoiceResult = db
      .prepare('INSERT INTO invoices (customer_id, date, total, custom_title, note) VALUES (?, ?, ?, ?, ?)')
      .run(invoiceData.customer_id, invoiceData.date, invoiceData.total, invoiceData.custom_title || null, invoiceData.note || null)

    const invoiceId = invoiceResult.lastInsertRowid

    // Insert items
    const itemStmt = db.prepare(
      'INSERT INTO invoice_items (invoice_id, item_name, qty, rate, amount) VALUES (?, ?, ?, ?, ?)'
    )

    for (const item of invoiceData.items) {
      itemStmt.run(invoiceId, item.item_name, item.qty, item.rate, item.amount)
    }

    return { id: invoiceId, ...invoiceData }
  })

  return createInvoiceTx(data)
}

export function updateInvoiceTitle(id, customTitle) {
  db.prepare('UPDATE invoices SET custom_title = ? WHERE id = ?').run(customTitle || null, id)
  return { success: true }
}

export function getInvoicesByCustomer(customerId) {
  return db
    .prepare(
      `SELECT i.*, c.name as customer_name, c.phone as customer_phone
      FROM invoices i
      JOIN customers c ON c.id = i.customer_id
      WHERE i.customer_id = ?
      ORDER BY i.date DESC, i.created_at DESC`
    )
    .all(customerId)
}

export function getInvoiceDetails(invoiceId) {
  const invoice = db
    .prepare(
      `SELECT i.*, c.name as customer_name, c.phone as customer_phone
      FROM invoices i
      JOIN customers c ON c.id = i.customer_id
      WHERE i.id = ?`
    )
    .get(invoiceId)

  if (!invoice) return null

  const items = db.prepare('SELECT * FROM invoice_items WHERE invoice_id = ?').all(invoiceId)

  return { ...invoice, items }
}

export function getAllInvoices() {
  return db
    .prepare(
      `SELECT i.*, c.name as customer_name, c.phone as customer_phone
      FROM invoices i
      JOIN customers c ON c.id = i.customer_id
      ORDER BY i.date DESC, i.created_at DESC`
    )
    .all()
}

export function deleteInvoice(id) {
  db.prepare('DELETE FROM invoices WHERE id = ?').run(id)
  return { success: true }
}

export function updateInvoice(data) {
  const updateInvoiceTx = db.transaction((invoiceData) => {
    // Recalculate total from items
    const total = invoiceData.items.reduce((sum, item) => sum + (item.amount || 0), 0)

    // Update invoice header
    db.prepare('UPDATE invoices SET date = ?, total = ? WHERE id = ?').run(
      invoiceData.date,
      total,
      invoiceData.id
    )
    // Preserve custom_title and note if provided
    if ('custom_title' in invoiceData) {
      db.prepare('UPDATE invoices SET custom_title = ? WHERE id = ?').run(invoiceData.custom_title || null, invoiceData.id)
    }
    if ('note' in invoiceData) {
      db.prepare('UPDATE invoices SET note = ? WHERE id = ?').run(invoiceData.note || null, invoiceData.id)
    }

    // Replace all items: delete old, insert new
    db.prepare('DELETE FROM invoice_items WHERE invoice_id = ?').run(invoiceData.id)

    const itemStmt = db.prepare(
      'INSERT INTO invoice_items (invoice_id, item_name, qty, rate, amount) VALUES (?, ?, ?, ?, ?)'
    )
    for (const item of invoiceData.items) {
      itemStmt.run(invoiceData.id, item.item_name, item.qty, item.rate, item.amount)
    }

    return { id: invoiceData.id, ...invoiceData, total }
  })

  return updateInvoiceTx(data)
}

// ─── Payment Operations ───────────────────────────────────────────

export function addPayment(data) {
  const stmt = db.prepare(
    'INSERT INTO payments (customer_id, amount, payment_date, note) VALUES (?, ?, ?, ?)'
  )
  const result = stmt.run(data.customer_id, data.amount, data.payment_date, data.note || null)
  return { id: result.lastInsertRowid, ...data }
}

export function getPaymentsByCustomer(customerId) {
  return db
    .prepare(
      `SELECT p.*, c.name as customer_name, c.phone as customer_phone
      FROM payments p
      JOIN customers c ON c.id = p.customer_id
      WHERE p.customer_id = ?
      ORDER BY p.payment_date DESC, p.created_at DESC`
    )
    .all(customerId)
}

export function getAllPayments() {
  return db
    .prepare(
      `SELECT p.*, c.name as customer_name, c.phone as customer_phone
      FROM payments p
      JOIN customers c ON c.id = p.customer_id
      ORDER BY p.payment_date DESC, p.created_at DESC`
    )
    .all()
}

export function deletePayment(id) {
  db.prepare('DELETE FROM payments WHERE id = ?').run(id)
  return { success: true }
}

export function getPaymentById(id) {
  return db
    .prepare(
      `SELECT p.*, c.name as customer_name, c.phone as customer_phone
      FROM payments p
      JOIN customers c ON c.id = p.customer_id
      WHERE p.id = ?`
    )
    .get(id)
}

// Employee Operations

export function getEmployees() {
  return db
    .prepare(
      `SELECT e.*,
        COALESCE((SELECT SUM(amount) FROM employee_payments WHERE employee_id = e.id), 0) as total_payments
      FROM employees e
      ORDER BY e.created_at DESC`
    )
    .all()
}

export function addEmployee(data) {
  const stmt = db.prepare('INSERT INTO employees (name, phone, role) VALUES (?, ?, ?)')
  const result = stmt.run(data.name, data.phone || null, data.role || null)
  return { id: result.lastInsertRowid, ...data }
}

export function updateEmployee(data) {
  db.prepare('UPDATE employees SET name = ?, phone = ?, role = ? WHERE id = ?').run(
    data.name,
    data.phone || null,
    data.role || null,
    data.id
  )
  return data
}

export function deleteEmployee(id) {
  db.prepare('DELETE FROM employees WHERE id = ?').run(id)
  return { success: true }
}

export function addEmployeePayment(data) {
  const stmt = db.prepare(
    'INSERT INTO employee_payments (employee_id, amount, payment_date, note) VALUES (?, ?, ?, ?)'
  )
  const result = stmt.run(data.employee_id, data.amount, data.payment_date, data.note || null)
  return { id: result.lastInsertRowid, ...data }
}

export function getEmployeePayments(employeeId) {
  return db
    .prepare(
      `SELECT ep.*, e.name as employee_name, e.phone as employee_phone, e.role as employee_role
      FROM employee_payments ep
      JOIN employees e ON e.id = ep.employee_id
      WHERE ep.employee_id = ?
      ORDER BY ep.payment_date DESC, ep.created_at DESC`
    )
    .all(employeeId)
}

export function getAllEmployeePayments() {
  return db
    .prepare(
      `SELECT ep.*, e.name as employee_name, e.phone as employee_phone, e.role as employee_role
      FROM employee_payments ep
      JOIN employees e ON e.id = ep.employee_id
      ORDER BY ep.payment_date DESC, ep.created_at DESC`
    )
    .all()
}

export function deleteEmployeePayment(id) {
  db.prepare('DELETE FROM employee_payments WHERE id = ?').run(id)
  return { success: true }
}

// ─── Product / Item Catalog ────────────────────────────────────────

export function getProducts() {
  return db.prepare('SELECT * FROM products ORDER BY name ASC').all()
}

export function searchProducts(query) {
  return db
    .prepare('SELECT * FROM products WHERE name LIKE ? ORDER BY name ASC LIMIT 15')
    .all(`%${query}%`)
}

export function addProduct(data) {
  const stmt = db.prepare('INSERT OR REPLACE INTO products (name, rate) VALUES (?, ?)')
  const result = stmt.run(data.name.trim(), Number(data.rate) || 0)
  return { id: result.lastInsertRowid, name: data.name.trim(), rate: Number(data.rate) || 0 }
}

export function updateProduct(data) {
  db.prepare('UPDATE products SET name = ?, rate = ? WHERE id = ?').run(
    data.name.trim(),
    Number(data.rate) || 0,
    data.id
  )
  return data
}

export function deleteProduct(id) {
  db.prepare('DELETE FROM products WHERE id = ?').run(id)
  return { success: true }
}

export function getEmployeeStatement(employeeId) {
  const employee = db
    .prepare(
      `SELECT e.*,
        COALESCE((SELECT SUM(amount) FROM employee_payments WHERE employee_id = e.id), 0) as total_payments
      FROM employees e
      WHERE e.id = ?`
    )
    .get(employeeId)

  if (!employee) return null

  const payments = getEmployeePayments(employeeId)

  return {
    employee,
    payments,
    totalPayments: employee.total_payments || 0
  }
}

// ─── Dashboard & Summary ──────────────────────────────────────────

export function getDashboardStats() {
  const totalCustomers = db.prepare('SELECT COUNT(*) as count FROM customers').get().count
  const totalRevenue = db
    .prepare('SELECT COALESCE(SUM(total), 0) as total FROM invoices')
    .get().total
  const totalPayments = db
    .prepare('SELECT COALESCE(SUM(amount), 0) as total FROM payments')
    .get().total
  const totalInvoices = db.prepare('SELECT COUNT(*) as count FROM invoices').get().count

  const recentInvoices = db
    .prepare(
      `SELECT i.*, c.name as customer_name, c.phone as customer_phone
      FROM invoices i
      JOIN customers c ON c.id = i.customer_id
      ORDER BY i.created_at DESC
      LIMIT 5`
    )
    .all()

  const topCustomers = db
    .prepare(
      `SELECT c.id, c.name, c.phone,
        COALESCE(SUM(i.total), 0) as total_purchases
      FROM customers c
      LEFT JOIN invoices i ON i.customer_id = c.id
      GROUP BY c.id
      ORDER BY total_purchases DESC
      LIMIT 5`
    )
    .all()

  return {
    totalCustomers,
    totalRevenue,
    totalPayments,
    totalDues: totalRevenue - totalPayments,
    totalInvoices,
    recentInvoices,
    topCustomers
  }
}

export function getCustomerSummary(customerId) {
  const customer = getCustomerById(customerId)
  const invoices = getInvoicesByCustomer(customerId)
  const payments = getPaymentsByCustomer(customerId)

  return {
    customer,
    invoices,
    payments,
    totalPurchases: customer?.total_purchases || 0,
    totalPayments: customer?.total_payments || 0,
    dueAmount: (customer?.total_purchases || 0) - (customer?.total_payments || 0)
  }
}

// ─── Export / Import ──────────────────────────────────────────────

export function exportAllData() {
  const customers = db.prepare('SELECT * FROM customers ORDER BY id').all()
  const invoices = db.prepare('SELECT * FROM invoices ORDER BY id').all()
  const invoiceItems = db.prepare('SELECT * FROM invoice_items ORDER BY id').all()
  const payments = db.prepare('SELECT * FROM payments ORDER BY id').all()
  const employees = db.prepare('SELECT * FROM employees ORDER BY id').all()
  const employeePayments = db.prepare('SELECT * FROM employee_payments ORDER BY id').all()

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    customers,
    invoices,
    invoiceItems,
    payments,
    employees,
    employeePayments
  }
}

export function importAllData(data) {
  if (!data || data.version !== 1) {
    throw new Error('Invalid or unsupported backup file format.')
  }

  const doImport = db.transaction(() => {
    // Clear all existing data (order respects foreign keys)
    db.prepare('DELETE FROM employee_payments').run()
    db.prepare('DELETE FROM invoice_items').run()
    db.prepare('DELETE FROM payments').run()
    db.prepare('DELETE FROM invoices').run()
    db.prepare('DELETE FROM employees').run()
    db.prepare('DELETE FROM customers').run()

    // Reset auto-increment counters
    db.prepare("DELETE FROM sqlite_sequence WHERE name IN ('customers','invoices','invoice_items','payments','employees','employee_payments')").run()

    // Re-insert with original IDs
    for (const r of (data.customers || [])) {
      db.prepare('INSERT INTO customers (id, name, phone, created_at) VALUES (?, ?, ?, ?)').run(r.id, r.name, r.phone, r.created_at)
    }
    for (const r of (data.employees || [])) {
      db.prepare('INSERT INTO employees (id, name, phone, role, created_at) VALUES (?, ?, ?, ?, ?)').run(r.id, r.name, r.phone, r.role, r.created_at)
    }
    for (const r of (data.invoices || [])) {
      db.prepare('INSERT INTO invoices (id, customer_id, date, total, created_at) VALUES (?, ?, ?, ?, ?)').run(r.id, r.customer_id, r.date, r.total, r.created_at)
    }
    for (const r of (data.invoiceItems || [])) {
      db.prepare('INSERT INTO invoice_items (id, invoice_id, item_name, qty, rate, amount) VALUES (?, ?, ?, ?, ?, ?)').run(r.id, r.invoice_id, r.item_name, r.qty, r.rate, r.amount)
    }
    for (const r of (data.payments || [])) {
      db.prepare('INSERT INTO payments (id, customer_id, amount, payment_date, note, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(r.id, r.customer_id, r.amount, r.payment_date, r.note, r.created_at)
    }
    for (const r of (data.employeePayments || [])) {
      db.prepare('INSERT INTO employee_payments (id, employee_id, amount, payment_date, note, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(r.id, r.employee_id, r.amount, r.payment_date, r.note, r.created_at)
    }
  })

  doImport()
  return { success: true }
}
