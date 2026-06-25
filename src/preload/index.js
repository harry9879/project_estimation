import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer — all database operations exposed securely
const api = {
  // ─── Customer Operations ──────────────────────────────────────
  getCustomers: () => ipcRenderer.invoke('db:customers:getAll'),
  searchCustomers: (query) => ipcRenderer.invoke('db:customers:search', query),
  addCustomer: (data) => ipcRenderer.invoke('db:customers:add', data),
  updateCustomer: (data) => ipcRenderer.invoke('db:customers:update', data),
  deleteCustomer: (id) => ipcRenderer.invoke('db:customers:delete', id),
  getCustomerById: (id) => ipcRenderer.invoke('db:customers:getById', id),
  downloadCustomerHistory: (id) => ipcRenderer.invoke('db:customers:downloadHistory', id),
  sendCustomerHistoryOnWhatsApp: (id) => ipcRenderer.invoke('db:customers:sendHistoryWhatsApp', id),

  // ─── Invoice Operations ───────────────────────────────────────
  createInvoice: (data) => ipcRenderer.invoke('db:invoices:create', data),
  updateInvoice: (data) => ipcRenderer.invoke('db:invoices:update', data),
  updateInvoiceTitle: (id, customTitle) => ipcRenderer.invoke('db:invoices:updateTitle', id, customTitle),
  getInvoicesByCustomer: (customerId) =>
    ipcRenderer.invoke('db:invoices:getByCustomer', customerId),
  getInvoiceDetails: (invoiceId) => ipcRenderer.invoke('db:invoices:getDetails', invoiceId),
  getAllInvoices: () => ipcRenderer.invoke('db:invoices:getAll'),
  deleteInvoice: (id) => ipcRenderer.invoke('db:invoices:delete', id),
  downloadInvoicePdf: (id) => ipcRenderer.invoke('db:invoices:downloadPdf', id),
  sendInvoicePdfOnWhatsApp: (id) => ipcRenderer.invoke('db:invoices:sendPdfWhatsApp', id),

  // ─── Payment Operations ───────────────────────────────────────
  addPayment: (data) => ipcRenderer.invoke('db:payments:add', data),
  getPaymentsByCustomer: (customerId) =>
    ipcRenderer.invoke('db:payments:getByCustomer', customerId),
  getAllPayments: () => ipcRenderer.invoke('db:payments:getAll'),
  deletePayment: (id) => ipcRenderer.invoke('db:payments:delete', id),
  downloadPaymentReceiptPdf: (id) => ipcRenderer.invoke('db:payments:downloadReceiptPdf', id),
  sendPaymentReceiptPdfOnWhatsApp: (id) =>
    ipcRenderer.invoke('db:payments:sendReceiptPdfWhatsApp', id),

  // Employee Operations
  getEmployees: () => ipcRenderer.invoke('db:employees:getAll'),
  addEmployee: (data) => ipcRenderer.invoke('db:employees:add', data),
  updateEmployee: (data) => ipcRenderer.invoke('db:employees:update', data),
  deleteEmployee: (id) => ipcRenderer.invoke('db:employees:delete', id),
  addEmployeePayment: (data) => ipcRenderer.invoke('db:employeePayments:add', data),
  getEmployeePayments: (employeeId) =>
    ipcRenderer.invoke('db:employeePayments:getByEmployee', employeeId),
  getAllEmployeePayments: () => ipcRenderer.invoke('db:employeePayments:getAll'),
  deleteEmployeePayment: (id) => ipcRenderer.invoke('db:employeePayments:delete', id),
  getEmployeeStatement: (employeeId) => ipcRenderer.invoke('db:employees:statement', employeeId),
  downloadEmployeeStatementPdf: (id) => ipcRenderer.invoke('db:employees:downloadStatementPdf', id),

  // ─── Dashboard & Summary ──────────────────────────────────────
  getDashboardStats: () => ipcRenderer.invoke('db:dashboard:stats'),
  getCustomerSummary: (customerId) => ipcRenderer.invoke('db:customers:summary', customerId),

  // ─── Export / Import ───────────────────────────────
  exportData: () => ipcRenderer.invoke('db:data:export'),
  importData: () => ipcRenderer.invoke('db:data:import'),

  // ─── Product Catalog ───────────────────────────────
  getProducts: () => ipcRenderer.invoke('db:products:getAll'),
  searchProducts: (query) => ipcRenderer.invoke('db:products:search', query),
  addProduct: (data) => ipcRenderer.invoke('db:products:add', data),
  updateProduct: (data) => ipcRenderer.invoke('db:products:update', data),
  deleteProduct: (id) => ipcRenderer.invoke('db:products:delete', id)
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  window.electron = electronAPI
  window.api = api
}
