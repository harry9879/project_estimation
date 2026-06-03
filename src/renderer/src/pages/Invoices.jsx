import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Plus,
  Trash2,
  FileText,
  CalendarDays,
  User,
  ChevronDown,
  ChevronUp,
  Download
} from 'lucide-react'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'

const EMPTY_ROW = () => ({ item_name: '', qty: '', rate: '', amount: 0 })

export default function Estimates() {
  const [invoices, setInvoices] = useState([])
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState(null)
  const [expandedInvoice, setExpandedInvoice] = useState(null)
  const [invoiceDetails, setInvoiceDetails] = useState({})

  // Form state
  const [selectedCustomer, setSelectedCustomer] = useState('')
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0])
  const [items, setItems] = useState([EMPTY_ROW()])
  const [customerSearch, setCustomerSearch] = useState('')
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false)

  const tableRef = useRef(null)

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const [invoiceData, customerData] = await Promise.all([
        window.api.getAllInvoices(),
        window.api.getCustomers()
      ])
      setInvoices(invoiceData)
      setCustomers(customerData)
    } catch (err) {
      console.error('Failed to load data:', err)
    } finally {
      setLoading(false)
    }
  }

  function openCreateModal() {
    setSelectedCustomer('')
    setCustomerSearch('')
    setInvoiceDate(new Date().toISOString().split('T')[0])
    setItems([EMPTY_ROW()])
    setCreateModalOpen(true)
  }

  // ── Excel-like grid helpers ──────────────────────────────────────

  function focusCell(rowIndex, colIndex) {
    if (!tableRef.current) return
    const rows = tableRef.current.querySelectorAll('tr.item-row')
    if (!rows[rowIndex]) return
    const inputs = rows[rowIndex].querySelectorAll('input')
    if (inputs[colIndex]) {
      inputs[colIndex].focus()
      inputs[colIndex].select()
    }
  }

  const addRow = useCallback(() => {
    setItems((prev) => [...prev, EMPTY_ROW()])
    return true
  }, [])

  function handleCellKeyDown(e, rowIndex, colIndex, totalCols) {
    const isLastCol = colIndex === totalCols - 1
    const isLastRow = rowIndex === items.length - 1

    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault()
      if (isLastCol) {
        if (isLastRow) {
          // Add new row and focus first cell of it
          setItems((prev) => {
            const updated = [...prev, EMPTY_ROW()]
            setTimeout(() => focusCell(updated.length - 1, 0), 20)
            return updated
          })
        } else {
          setTimeout(() => focusCell(rowIndex + 1, 0), 0)
        }
      } else {
        setTimeout(() => focusCell(rowIndex, colIndex + 1), 0)
      }
    } else if (e.key === 'Tab' && e.shiftKey) {
      e.preventDefault()
      if (colIndex === 0) {
        if (rowIndex > 0) setTimeout(() => focusCell(rowIndex - 1, totalCols - 1), 0)
      } else {
        setTimeout(() => focusCell(rowIndex, colIndex - 1), 0)
      }
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (isLastRow) {
        setItems((prev) => {
          const updated = [...prev, EMPTY_ROW()]
          setTimeout(() => focusCell(updated.length - 1, colIndex), 20)
          return updated
        })
      } else {
        setTimeout(() => focusCell(rowIndex + 1, colIndex), 0)
      }
    } else if (e.key === 'Backspace') {
      // Delete empty row on backspace if all fields empty
      const row = items[rowIndex]
      if (
        items.length > 1 &&
        !row.item_name &&
        row.qty === '' &&
        row.rate === '' &&
        e.target.value === ''
      ) {
        e.preventDefault()
        setItems((prev) => {
          const updated = prev.filter((_, i) => i !== rowIndex)
          setTimeout(() => focusCell(Math.max(0, rowIndex - 1), colIndex), 20)
          return updated
        })
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (rowIndex > 0) setTimeout(() => focusCell(rowIndex - 1, colIndex), 0)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (rowIndex < items.length - 1) {
        setTimeout(() => focusCell(rowIndex + 1, colIndex), 0)
      } else {
        setItems((prev) => {
          const updated = [...prev, EMPTY_ROW()]
          setTimeout(() => focusCell(updated.length - 1, colIndex), 20)
          return updated
        })
      }
    } else if (e.key === 'ArrowLeft' && e.target.type !== 'number') {
      if (e.target.selectionStart === 0 && colIndex > 0) {
        e.preventDefault()
        setTimeout(() => focusCell(rowIndex, colIndex - 1), 0)
      }
    } else if (e.key === 'ArrowRight' && e.target.type !== 'number') {
      if (e.target.selectionEnd === e.target.value.length && colIndex < totalCols - 1) {
        e.preventDefault()
        setTimeout(() => focusCell(rowIndex, colIndex + 1), 0)
      }
    }
  }

  function handleItemChange(index, field, value) {
    setItems((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [field]: value }
      if (field === 'qty' || field === 'rate') {
        const qty = parseFloat(field === 'qty' ? value : updated[index].qty) || 0
        const rate = parseFloat(field === 'rate' ? value : updated[index].rate) || 0
        updated[index].amount = qty * rate
      }
      return updated
    })
  }

  function removeItemRow(index) {
    if (items.length === 1) {
      setItems([EMPTY_ROW()])
      return
    }
    setItems((prev) => prev.filter((_, i) => i !== index))
  }

  function getTotal() {
    return items.reduce((sum, item) => sum + (item.amount || 0), 0)
  }

  async function handleCreateInvoice(e) {
    e.preventDefault()
    if (!selectedCustomer) return

    const validItems = items.filter(
      (item) => item.item_name.trim() && Number(item.qty) > 0 && Number(item.rate) > 0
    )
    if (validItems.length === 0) return

    try {
      await window.api.createInvoice({
        customer_id: Number(selectedCustomer),
        date: invoiceDate,
        total: getTotal(),
        items: validItems.map((item) => ({
          item_name: item.item_name,
          qty: Number(item.qty),
          rate: Number(item.rate),
          amount: item.amount
        }))
      })
      setCreateModalOpen(false)
      loadData()
    } catch (err) {
      console.error('Failed to create estimate:', err)
    }
  }

  async function toggleInvoiceDetails(invoiceId) {
    if (expandedInvoice === invoiceId) {
      setExpandedInvoice(null)
      return
    }
    if (!invoiceDetails[invoiceId]) {
      try {
        const details = await window.api.getInvoiceDetails(invoiceId)
        setInvoiceDetails((prev) => ({ ...prev, [invoiceId]: details }))
      } catch (err) {
        console.error('Failed to load estimate details:', err)
      }
    }
    setExpandedInvoice(invoiceId)
  }

  async function handleDelete() {
    if (!deleteConfirm) return
    try {
      await window.api.deleteInvoice(deleteConfirm.id)
      setDeleteConfirm(null)
      loadData()
    } catch (err) {
      console.error('Failed to delete estimate:', err)
    }
  }

  async function handleDownloadInvoice(invoiceId) {
    try {
      setDownloadingInvoiceId(invoiceId)
      await window.api.downloadInvoicePdf(invoiceId)
    } catch (err) {
      console.error('Failed to download estimate PDF:', err)
    } finally {
      setDownloadingInvoiceId(null)
    }
  }

  function formatCurrency(amount) {
    return (
      '₹' +
      Number(amount || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })
    )
  }

  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
      (c.phone && c.phone.includes(customerSearch))
  )

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-accent-cyan/30 border-t-accent-cyan rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="p-8 overflow-y-auto h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 animate-fade-in">
        <div>
          <h1 className="text-2xl font-bold text-dark-50 mb-1">Estimates</h1>
          <p className="text-sm text-dark-400">{invoices.length} total estimates</p>
        </div>
        <button onClick={openCreateModal} className="btn-primary">
          <Plus size={16} />
          Create Estimate
        </button>
      </div>

      {/* Estimate List */}
      {invoices.length > 0 ? (
        <div className="space-y-3 animate-fade-in" style={{ animationDelay: '100ms' }}>
          {invoices.map((inv) => (
            <div key={inv.id} className="glass-card overflow-hidden">
              <div
                onClick={() => toggleInvoiceDetails(inv.id)}
                className="flex items-center justify-between p-4 cursor-pointer hover:bg-dark-700/30 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-accent-purple/15 flex items-center justify-center">
                    <FileText size={18} className="text-accent-purple" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-dark-50">Estimate #{inv.id}</p>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-xs text-dark-400 flex items-center gap-1">
                        <User size={11} />
                        {inv.customer_name}
                      </span>
                      <span className="text-xs text-dark-400 flex items-center gap-1">
                        <CalendarDays size={11} />
                        {inv.date}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-base font-bold text-accent-green">
                    {formatCurrency(inv.total)}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleDownloadInvoice(inv.id)
                    }}
                    disabled={downloadingInvoiceId === inv.id}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-dark-400 hover:text-accent-cyan hover:bg-accent-cyan/10 transition-colors cursor-pointer border-0 bg-transparent"
                    title="Download Estimate PDF"
                  >
                    <Download size={15} />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setDeleteConfirm(inv)
                    }}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-dark-400 hover:text-accent-rose hover:bg-accent-rose/10 transition-colors cursor-pointer border-0 bg-transparent"
                  >
                    <Trash2 size={15} />
                  </button>
                  {expandedInvoice === inv.id ? (
                    <ChevronUp size={16} className="text-dark-400" />
                  ) : (
                    <ChevronDown size={16} className="text-dark-400" />
                  )}
                </div>
              </div>

              {expandedInvoice === inv.id && invoiceDetails[inv.id] && (
                <div className="px-4 pb-4 border-t border-white/5">
                  <table className="data-table mt-2">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th className="text-right">Qty</th>
                        <th className="text-right">Rate</th>
                        <th className="text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoiceDetails[inv.id].items?.map((item) => (
                        <tr key={item.id}>
                          <td className="text-dark-100">{item.item_name}</td>
                          <td className="text-right">{item.qty}</td>
                          <td className="text-right">{formatCurrency(item.rate)}</td>
                          <td className="text-right font-medium text-accent-green">
                            {formatCurrency(item.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={3} className="text-right font-semibold text-dark-200">
                          Total
                        </td>
                        <td className="text-right font-bold text-accent-green text-base">
                          {formatCurrency(invoiceDetails[inv.id].total)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="glass-card empty-state animate-fade-in">
          <FileText size={48} />
          <h3 className="text-lg font-semibold text-dark-300 mt-2">No estimates yet</h3>
          <p className="text-sm text-dark-500">Create your first estimate to get started</p>
        </div>
      )}

      {/* Create Estimate Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Create Estimate"
        wide
      >
        <form onSubmit={handleCreateInvoice} className="space-y-5">
          {/* Customer + Date */}
          <div className="grid grid-cols-2 gap-4">
            <div className="relative">
              <label className="block text-sm font-medium text-dark-200 mb-1.5">
                Customer <span className="text-accent-rose">*</span>
              </label>
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => {
                  setCustomerSearch(e.target.value)
                  setShowCustomerDropdown(true)
                  if (!e.target.value) setSelectedCustomer('')
                }}
                onFocus={() => setShowCustomerDropdown(true)}
                placeholder="Search customer..."
                className="input-field"
                required={!selectedCustomer}
              />
              {showCustomerDropdown && customerSearch && (
                <div className="absolute z-10 w-full mt-1 max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-dark-800 shadow-xl">
                  {filteredCustomers.length > 0 ? (
                    filteredCustomers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedCustomer(c.id)
                          setCustomerSearch(c.name)
                          setShowCustomerDropdown(false)
                        }}
                        className="w-full text-left px-3 py-2 text-sm text-dark-100 hover:bg-dark-700 cursor-pointer border-0 bg-transparent transition-colors"
                      >
                        {c.name}
                        {c.phone && <span className="text-dark-400 ml-2">({c.phone})</span>}
                      </button>
                    ))
                  ) : (
                    <p className="px-3 py-2 text-sm text-dark-400">No customers found</p>
                  )}
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-dark-200 mb-1.5">
                Date <span className="text-accent-rose">*</span>
              </label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="input-field"
                required
              />
            </div>
          </div>

          {/* Excel-like Items Table */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-dark-200">
                Items
                <span className="ml-2 text-xs text-dark-500 font-normal">
                  Tab / Enter to add rows · Backspace on empty row to remove
                </span>
              </label>
              <button
                type="button"
                onClick={() => {
                  addRow()
                  setTimeout(() => focusCell(items.length, 0), 20)
                }}
                className="text-xs text-accent-cyan hover:text-accent-cyan/80 flex items-center gap-1 cursor-pointer bg-transparent border-0 font-medium"
              >
                <Plus size={12} />
                Add Row
              </button>
            </div>

            <div className="rounded-lg border border-white/10 overflow-hidden">
              <table className="w-full border-collapse" style={{ tableLayout: 'fixed' }}>
                <colgroup>
                  <col style={{ width: '32px' }} />
                  <col style={{ width: '45%' }} />
                  <col style={{ width: '15%' }} />
                  <col style={{ width: '20%' }} />
                  <col style={{ width: '20%' }} />
                  <col style={{ width: '32px' }} />
                </colgroup>
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.04)' }}>
                    <th
                      className="text-xs font-semibold text-dark-400 text-center py-2"
                      style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}
                    >
                      #
                    </th>
                    <th
                      className="text-xs font-semibold text-dark-400 text-left px-2 py-2"
                      style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}
                    >
                      Item Name
                    </th>
                    <th
                      className="text-xs font-semibold text-dark-400 text-center px-2 py-2"
                      style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}
                    >
                      Qty
                    </th>
                    <th
                      className="text-xs font-semibold text-dark-400 text-center px-2 py-2"
                      style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}
                    >
                      Rate (₹)
                    </th>
                    <th
                      className="text-xs font-semibold text-dark-400 text-right px-3 py-2"
                      style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}
                    >
                      Amount
                    </th>
                    <th
                      style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}
                    />
                  </tr>
                </thead>
                <tbody ref={tableRef}>
                  {items.map((item, rowIndex) => (
                    <tr
                      key={rowIndex}
                      className="item-row group"
                      style={{
                        borderBottom:
                          rowIndex < items.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none'
                      }}
                    >
                      {/* Row number */}
                      <td className="text-center text-xs text-dark-500 py-0" style={{ padding: '0' }}>
                        {rowIndex + 1}
                      </td>

                      {/* Item Name */}
                      <td style={{ padding: '1px' }}>
                        <input
                          type="text"
                          value={item.item_name}
                          onChange={(e) => handleItemChange(rowIndex, 'item_name', e.target.value)}
                          onKeyDown={(e) => handleCellKeyDown(e, rowIndex, 0, 3)}
                          placeholder="Enter item name"
                          style={{
                            width: '100%',
                            background: 'transparent',
                            border: 'none',
                            outline: 'none',
                            padding: '7px 8px',
                            fontSize: '13px',
                            color: 'var(--color-dark-50, #f9fafb)',
                            borderRadius: '0'
                          }}
                          onFocus={(e) => (e.target.parentElement.style.background = 'rgba(6,182,212,0.06)')}
                          onBlur={(e) => (e.target.parentElement.style.background = 'transparent')}
                        />
                      </td>

                      {/* Qty */}
                      <td style={{ padding: '1px' }}>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.qty}
                          onChange={(e) => handleItemChange(rowIndex, 'qty', e.target.value)}
                          onKeyDown={(e) => handleCellKeyDown(e, rowIndex, 1, 3)}
                          placeholder="0"
                          style={{
                            width: '100%',
                            background: 'transparent',
                            border: 'none',
                            outline: 'none',
                            padding: '7px 8px',
                            fontSize: '13px',
                            color: 'var(--color-dark-50, #f9fafb)',
                            textAlign: 'center',
                            borderRadius: '0'
                          }}
                          onFocus={(e) => (e.target.parentElement.style.background = 'rgba(6,182,212,0.06)')}
                          onBlur={(e) => (e.target.parentElement.style.background = 'transparent')}
                        />
                      </td>

                      {/* Rate */}
                      <td style={{ padding: '1px' }}>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.rate}
                          onChange={(e) => handleItemChange(rowIndex, 'rate', e.target.value)}
                          onKeyDown={(e) => handleCellKeyDown(e, rowIndex, 2, 3)}
                          placeholder="0.00"
                          style={{
                            width: '100%',
                            background: 'transparent',
                            border: 'none',
                            outline: 'none',
                            padding: '7px 8px',
                            fontSize: '13px',
                            color: 'var(--color-dark-50, #f9fafb)',
                            textAlign: 'center',
                            borderRadius: '0'
                          }}
                          onFocus={(e) => (e.target.parentElement.style.background = 'rgba(6,182,212,0.06)')}
                          onBlur={(e) => (e.target.parentElement.style.background = 'transparent')}
                        />
                      </td>

                      {/* Amount (read-only) */}
                      <td
                        className="text-right text-sm font-semibold text-accent-green"
                        style={{ padding: '7px 12px 7px 8px', whiteSpace: 'nowrap' }}
                      >
                        {item.amount > 0 ? formatCurrency(item.amount) : '—'}
                      </td>

                      {/* Delete row */}
                      <td style={{ padding: '0', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => removeItemRow(rowIndex)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity w-6 h-6 rounded flex items-center justify-center text-dark-500 hover:text-accent-rose cursor-pointer border-0 bg-transparent mx-auto"
                          tabIndex={-1}
                          title="Remove row"
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Total */}
          <div className="flex justify-end pt-1 border-t border-white/5">
            <div className="text-right">
              <p className="text-xs text-dark-400 mb-1">Total Amount</p>
              <p className="text-2xl font-bold gradient-text">{formatCurrency(getTotal())}</p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setCreateModalOpen(false)}
              className="btn-secondary flex-1 justify-center"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary flex-1 justify-center">
              Create Estimate
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleDelete}
        title="Delete Estimate"
        message={`Are you sure you want to delete Estimate #${deleteConfirm?.id}? This will remove all items associated with this estimate.`}
      />
    </div>
  )
}
