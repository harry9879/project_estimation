import { BrowserWindow, ipcMain, dialog } from 'electron'
import { readFile, writeFile } from 'fs/promises'
import { join } from 'path'
import {
  getCustomers,
  searchCustomers,
  addCustomer,
  updateCustomer,
  deleteCustomer,
  getCustomerById,
  createInvoice,
  updateInvoice,
  updateInvoiceTitle,
  getInvoicesByCustomer,
  getInvoiceDetails,
  getAllInvoices,
  deleteInvoice,
  addPayment,
  getPaymentsByCustomer,
  getAllPayments,
  deletePayment,
  getEmployees,
  addEmployee,
  updateEmployee,
  deleteEmployee,
  addEmployeePayment,
  getEmployeePayments,
  getAllEmployeePayments,
  deleteEmployeePayment,
  getEmployeeStatement,
  getDashboardStats,
  getCustomerSummary,
  exportAllData,
  importAllData,
  getProducts,
  searchProducts,
  addProduct,
  updateProduct,
  deleteProduct
} from './database'
import { downloadEmployeeStatementPdf } from './employeeStatementPdf'
import { createInvoicePdfFile, downloadInvoicePdf } from './invoicePdf'
import { createCustomerHistoryPdfFile, downloadCustomerHistoryPdf } from './customerHistoryPdf'
import { createPaymentReceiptPdfFile, downloadPaymentReceiptPdf } from './paymentReceiptPdf'
import { sendWhatsAppDocument } from './whatsappSender'

export function registerIpcHandlers() {
  // ─── Customer Handlers ──────────────────────────────────────────
  ipcMain.handle('db:customers:getAll', () => getCustomers())
  ipcMain.handle('db:customers:search', (_, query) => searchCustomers(query))
  ipcMain.handle('db:customers:add', (_, data) => addCustomer(data))
  ipcMain.handle('db:customers:update', (_, data) => updateCustomer(data))
  ipcMain.handle('db:customers:delete', (_, id) => deleteCustomer(id))
  ipcMain.handle('db:customers:getById', (_, id) => getCustomerById(id))

  // ─── Invoice Handlers ──────────────────────────────────────────
  ipcMain.handle('db:invoices:create', (_, data) => createInvoice(data))
  ipcMain.handle('db:invoices:getByCustomer', (_, customerId) => getInvoicesByCustomer(customerId))
  ipcMain.handle('db:invoices:getDetails', (_, invoiceId) => getInvoiceDetails(invoiceId))
  ipcMain.handle('db:invoices:getAll', () => getAllInvoices())
  ipcMain.handle('db:invoices:update', (_, data) => updateInvoice(data))
  ipcMain.handle('db:invoices:updateTitle', (_, id, customTitle) => updateInvoiceTitle(id, customTitle))
  ipcMain.handle('db:invoices:delete', (_, id) => deleteInvoice(id))
  ipcMain.handle('db:invoices:downloadPdf', (event, id) =>
    downloadInvoicePdf(id, BrowserWindow.fromWebContents(event.sender))
  )
  ipcMain.handle('db:invoices:sendPdfWhatsApp', async (_, id) => {
    const pdf = await createInvoicePdfFile(id)
    return sendWhatsAppDocument(pdf)
  })
  ipcMain.handle('db:customers:downloadHistory', (event, id) =>
    downloadCustomerHistoryPdf(id, BrowserWindow.fromWebContents(event.sender))
  )
  ipcMain.handle('db:customers:sendHistoryWhatsApp', async (_, id) => {
    const pdf = await createCustomerHistoryPdfFile(id)
    return sendWhatsAppDocument(pdf)
  })

  // ─── Payment Handlers ──────────────────────────────────────────
  ipcMain.handle('db:payments:add', (_, data) => addPayment(data))
  ipcMain.handle('db:payments:getByCustomer', (_, customerId) => getPaymentsByCustomer(customerId))
  ipcMain.handle('db:payments:getAll', () => getAllPayments())
  ipcMain.handle('db:payments:delete', (_, id) => deletePayment(id))
  ipcMain.handle('db:payments:downloadReceiptPdf', (event, id) =>
    downloadPaymentReceiptPdf(id, BrowserWindow.fromWebContents(event.sender))
  )
  ipcMain.handle('db:payments:sendReceiptPdfWhatsApp', async (_, id) => {
    const pdf = await createPaymentReceiptPdfFile(id)
    return sendWhatsAppDocument(pdf)
  })

  // Employee Handlers
  ipcMain.handle('db:employees:getAll', () => getEmployees())
  ipcMain.handle('db:employees:add', (_, data) => addEmployee(data))
  ipcMain.handle('db:employees:update', (_, data) => updateEmployee(data))
  ipcMain.handle('db:employees:delete', (_, id) => deleteEmployee(id))
  ipcMain.handle('db:employeePayments:add', (_, data) => addEmployeePayment(data))
  ipcMain.handle('db:employeePayments:getByEmployee', (_, employeeId) =>
    getEmployeePayments(employeeId)
  )
  ipcMain.handle('db:employeePayments:getAll', () => getAllEmployeePayments())
  ipcMain.handle('db:employeePayments:delete', (_, id) => deleteEmployeePayment(id))
  ipcMain.handle('db:employees:statement', (_, employeeId) => getEmployeeStatement(employeeId))
  ipcMain.handle('db:employees:downloadStatementPdf', (event, id) =>
    downloadEmployeeStatementPdf(id, BrowserWindow.fromWebContents(event.sender))
  )

  // ─── Dashboard & Summary ──────────────────────────────
  ipcMain.handle('db:dashboard:stats', () => getDashboardStats())
  ipcMain.handle('db:customers:summary', (_, customerId) => getCustomerSummary(customerId))

  // ─── Product Catalog ───────────────────────────────────
  ipcMain.handle('db:products:getAll', () => getProducts())
  ipcMain.handle('db:products:search', (_, query) => searchProducts(query))
  ipcMain.handle('db:products:add', (_, data) => addProduct(data))
  ipcMain.handle('db:products:update', (_, data) => updateProduct(data))
  ipcMain.handle('db:products:delete', (_, id) => deleteProduct(id))

  // ─── Export / Import ─────────────────────────────────────────────
  ipcMain.handle('db:data:export', async (event) => {
    const parentWindow = BrowserWindow.fromWebContents(event.sender)
    const defaultPath = join(
      process.env.USERPROFILE || process.env.HOME || '',
      'Downloads',
      `shopmanager-backup-${new Date().toISOString().slice(0, 10)}.json`
    )
    const { canceled, filePath } = await dialog.showSaveDialog(parentWindow, {
      title: 'Export App Data',
      defaultPath,
      filters: [{ name: 'JSON Backup', extensions: ['json'] }]
    })
    if (canceled || !filePath) return { canceled: true }
    const data = exportAllData()
    await writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8')
    return { canceled: false, filePath }
  })

  ipcMain.handle('db:data:import', async (event) => {
    const parentWindow = BrowserWindow.fromWebContents(event.sender)
    const { canceled, filePaths } = await dialog.showOpenDialog(parentWindow, {
      title: 'Import App Data',
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
      properties: ['openFile']
    })
    if (canceled || !filePaths[0]) return { canceled: true }
    const raw = await readFile(filePaths[0], 'utf-8')
    const data = JSON.parse(raw)
    return importAllData(data)
  })
}
