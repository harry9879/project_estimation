import { useState, useEffect, useRef } from 'react'
import {
  Plus,
  Trash2,
  FileText,
  CalendarDays,
  User,
  ChevronDown,
  ChevronUp,
  Download,
  Pencil,
  Check,
  X,
  Package,
  Tag
} from 'lucide-react'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'

const EMPTY_ROW = () => ({ item_name: '', qty: '', rate: '', amount: 0 })

// ── Excel-like grid helpers (defined at module level to avoid re-mounting) ──

function focusCell(rowIndex, colIndex, ref) {
  if (!ref.current) return
  const rows = ref.current.querySelectorAll('tr.item-row')
  if (!rows[rowIndex]) return
  const inputs = rows[rowIndex].querySelectorAll('input')
  if (inputs[colIndex]) {
    inputs[colIndex].focus()
    inputs[colIndex].select()
  }
}

function makeKeyDownHandler(itemsState, setItemsFn, ref) {
  return function handleCellKeyDown(e, rowIndex, colIndex, totalCols) {
    const isLastCol = colIndex === totalCols - 1
    const isLastRow = rowIndex === itemsState.length - 1

    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault()
      if (isLastCol) {
        if (isLastRow) {
          setItemsFn((prev) => {
            const updated = [...prev, EMPTY_ROW()]
            setTimeout(() => focusCell(updated.length - 1, 0, ref), 20)
            return updated
          })
        } else {
          setTimeout(() => focusCell(rowIndex + 1, 0, ref), 0)
        }
      } else {
        setTimeout(() => focusCell(rowIndex, colIndex + 1, ref), 0)
      }
    } else if (e.key === 'Tab' && e.shiftKey) {
      e.preventDefault()
      if (colIndex === 0) {
        if (rowIndex > 0) setTimeout(() => focusCell(rowIndex - 1, totalCols - 1, ref), 0)
      } else {
        setTimeout(() => focusCell(rowIndex, colIndex - 1, ref), 0)
      }
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (isLastRow) {
        setItemsFn((prev) => {
          const updated = [...prev, EMPTY_ROW()]
          setTimeout(() => focusCell(updated.length - 1, colIndex, ref), 20)
          return updated
        })
      } else {
        setTimeout(() => focusCell(rowIndex + 1, colIndex, ref), 0)
      }
    } else if (e.key === 'Backspace') {
      const row = itemsState[rowIndex]
      if (
        itemsState.length > 1 &&
        !row.item_name &&
        row.qty === '' &&
        row.rate === '' &&
        e.target.value === ''
      ) {
        e.preventDefault()
        setItemsFn((prev) => {
          const updated = prev.filter((_, i) => i !== rowIndex)
          setTimeout(() => focusCell(Math.max(0, rowIndex - 1), colIndex, ref), 20)
          return updated
        })
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (rowIndex > 0) setTimeout(() => focusCell(rowIndex - 1, colIndex, ref), 0)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (rowIndex < itemsState.length - 1) {
        setTimeout(() => focusCell(rowIndex + 1, colIndex, ref), 0)
      } else {
        setItemsFn((prev) => {
          const updated = [...prev, EMPTY_ROW()]
          setTimeout(() => focusCell(updated.length - 1, colIndex, ref), 20)
          return updated
        })
      }
    } else if (e.key === 'ArrowLeft' && e.target.type !== 'number') {
      if (e.target.selectionStart === 0 && colIndex > 0) {
        e.preventDefault()
        setTimeout(() => focusCell(rowIndex, colIndex - 1, ref), 0)
      }
    } else if (e.key === 'ArrowRight' && e.target.type !== 'number') {
      if (e.target.selectionEnd === e.target.value.length && colIndex < totalCols - 1) {
        e.preventDefault()
        setTimeout(() => focusCell(rowIndex, colIndex + 1, ref), 0)
      }
    }
  }
}

function handleItemChange(index, field, value, setItemsFn) {
  setItemsFn((prev) => {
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

function removeItemRow(index, itemsState, setItemsFn) {
  if (itemsState.length === 1) {
    setItemsFn([EMPTY_ROW()])
    return
  }
  setItemsFn((prev) => prev.filter((_, i) => i !== index))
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

// ItemsTable is defined OUTSIDE Estimates so React never re-mounts it on parent re-renders
function ItemsTable({ itemsState, setItemsFn, tableRefObj, products = [] }) {
  const [activeDropdown, setActiveDropdown] = useState(null) // rowIndex or null
  const [highlightedIdx, setHighlightedIdx] = useState(0)
  const handleKey = makeKeyDownHandler(itemsState, setItemsFn, tableRefObj)

  function getFiltered(query) {
    if (!query.trim()) return products.slice(0, 8)
    return products
      .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
      .slice(0, 8)
  }

  function selectProduct(rowIndex, product) {
    setItemsFn((prev) => {
      const updated = [...prev]
      const qty = parseFloat(updated[rowIndex].qty) || 1
      updated[rowIndex] = {
        ...updated[rowIndex],
        item_name: product.name,
        rate: String(product.rate),
        amount: qty * Number(product.rate)
      }
      return updated
    })
    setActiveDropdown(null)
  }

  function addRow() {
    setItemsFn((prev) => [...prev, EMPTY_ROW()])
    setTimeout(() => focusCell(itemsState.length, 0, tableRefObj), 20)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="text-sm font-medium text-dark-200">
          Items
          <span className="ml-2 text-xs text-dark-500 font-normal">
            ({itemsState.length} row{itemsState.length !== 1 ? 's' : ''})
          </span>
        </label>
        <span className="text-xs text-dark-500 font-normal">Tab / Enter to jump between fields</span>
      </div>

      <div className="rounded-lg border border-white/10 overflow-visible">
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
              <th className="text-xs font-semibold text-dark-400 text-center py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>#</th>
              <th className="text-xs font-semibold text-dark-400 text-left px-2 py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>Item Name</th>
              <th className="text-xs font-semibold text-dark-400 text-center px-2 py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>Qty</th>
              <th className="text-xs font-semibold text-dark-400 text-center px-2 py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>Rate (₹)</th>
              <th className="text-xs font-semibold text-dark-400 text-right px-3 py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>Amount</th>
              <th style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }} />
            </tr>
          </thead>
          <tbody ref={tableRefObj}>
            {itemsState.map((item, rowIndex) => {
              const filtered = getFiltered(item.item_name)
              const showDropdown = activeDropdown === rowIndex && filtered.length > 0
              return (
                <tr
                  key={rowIndex}
                  className="item-row group"
                  style={{
                    borderBottom: rowIndex < itemsState.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none'
                  }}
                >
                  <td className="text-center text-xs text-dark-500 py-0" style={{ padding: '0' }}>
                    {rowIndex + 1}
                  </td>
                  {/* Item name cell with autocomplete */}
                  <td style={{ padding: '1px', position: 'relative' }}>
                    <input
                      type="text"
                      value={item.item_name}
                      onChange={(e) => {
                        handleItemChange(rowIndex, 'item_name', e.target.value, setItemsFn)
                        setActiveDropdown(rowIndex)
                        setHighlightedIdx(0)
                      }}
                      onKeyDown={(e) => {
                        if (showDropdown) {
                          if (e.key === 'ArrowDown') {
                            e.preventDefault()
                            setHighlightedIdx((i) => Math.min(i + 1, filtered.length - 1))
                            return
                          }
                          if (e.key === 'ArrowUp') {
                            e.preventDefault()
                            setHighlightedIdx((i) => Math.max(i - 1, 0))
                            return
                          }
                          if (e.key === 'Enter' && filtered[highlightedIdx]) {
                            e.preventDefault()
                            selectProduct(rowIndex, filtered[highlightedIdx])
                            return
                          }
                          if (e.key === 'Escape') {
                            setActiveDropdown(null)
                            return
                          }
                        }
                        handleKey(e, rowIndex, 0, 3)
                      }}
                      onFocus={(e) => {
                        e.target.parentElement.style.background = 'rgba(6,182,212,0.06)'
                        setActiveDropdown(rowIndex)
                        setHighlightedIdx(0)
                      }}
                      onBlur={(e) => {
                        e.target.parentElement.style.background = 'transparent'
                        setTimeout(() => setActiveDropdown(null), 150)
                      }}
                      placeholder="Enter item name"
                      style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', padding: '7px 8px', fontSize: '13px', color: 'var(--color-dark-50, #f9fafb)', borderRadius: '0' }}
                    />
                    {/* Autocomplete dropdown */}
                    {showDropdown && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '100%',
                          left: 0,
                          right: 0,
                          zIndex: 100,
                          background: 'var(--color-dark-800, #1e293b)',
                          border: '1px solid rgba(255,255,255,0.12)',
                          borderRadius: '8px',
                          boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
                          overflow: 'hidden',
                          marginTop: '2px'
                        }}
                      >
                        {filtered.map((p, i) => (
                          <button
                            key={p.id}
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault()
                              selectProduct(rowIndex, p)
                            }}
                            style={{
                              width: '100%',
                              textAlign: 'left',
                              padding: '7px 10px',
                              background: i === highlightedIdx ? 'rgba(6,182,212,0.12)' : 'transparent',
                              border: 'none',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                              borderBottom: i < filtered.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none'
                            }}
                            onMouseEnter={() => setHighlightedIdx(i)}
                          >
                            <span style={{ fontSize: '13px', color: '#111827', fontWeight: 500 }}>{p.name}</span>
                            {p.rate > 0 && (
                              <span style={{ fontSize: '11px', color: '#06b6d4', fontWeight: 600, whiteSpace: 'nowrap' }}>
                                ₹{Number(p.rate).toLocaleString('en-IN')}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>
                  <td style={{ padding: '1px' }}>
                    <input
                      type="number" step="0.01" min="0"
                      value={item.qty}
                      onChange={(e) => handleItemChange(rowIndex, 'qty', e.target.value, setItemsFn)}
                      onKeyDown={(e) => handleKey(e, rowIndex, 1, 3)}
                      placeholder="0"
                      style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', padding: '7px 8px', fontSize: '13px', color: 'var(--color-dark-50, #f9fafb)', textAlign: 'center', borderRadius: '0' }}
                      onFocus={(e) => (e.target.parentElement.style.background = 'rgba(6,182,212,0.06)')}
                      onBlur={(e) => (e.target.parentElement.style.background = 'transparent')}
                    />
                  </td>
                  <td style={{ padding: '1px' }}>
                    <input
                      type="number" step="0.01" min="0"
                      value={item.rate}
                      onChange={(e) => handleItemChange(rowIndex, 'rate', e.target.value, setItemsFn)}
                      onKeyDown={(e) => handleKey(e, rowIndex, 2, 3)}
                      placeholder="0.00"
                      style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', padding: '7px 8px', fontSize: '13px', color: 'var(--color-dark-50, #f9fafb)', textAlign: 'center', borderRadius: '0' }}
                      onFocus={(e) => (e.target.parentElement.style.background = 'rgba(6,182,212,0.06)')}
                      onBlur={(e) => (e.target.parentElement.style.background = 'transparent')}
                    />
                  </td>
                  <td className="text-right text-sm font-semibold text-accent-green" style={{ padding: '7px 12px 7px 8px', whiteSpace: 'nowrap' }}>
                    {item.amount > 0 ? formatCurrency(item.amount) : '—'}
                  </td>
                  <td style={{ padding: '0', textAlign: 'center' }}>
                    <button
                      type="button"
                      onClick={() => removeItemRow(rowIndex, itemsState, setItemsFn)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity w-6 h-6 rounded flex items-center justify-center text-dark-500 hover:text-accent-rose cursor-pointer border-0 bg-transparent mx-auto"
                      tabIndex={-1}
                      title="Remove row"
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {/* ── Add Item Button ── */}
        <button
          type="button"
          onClick={addRow}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            padding: '9px 16px',
            background: 'transparent',
            border: 'none',
            borderTop: '1px dashed rgba(6,182,212,0.25)',
            borderRadius: '0 0 8px 8px',
            cursor: 'pointer',
            color: '#06b6d4',
            fontSize: '13px',
            fontWeight: 600,
            letterSpacing: '0.01em',
            transition: 'background 150ms ease, color 150ms ease',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(6,182,212,0.07)'; e.currentTarget.style.color = '#22d3ee' }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#06b6d4' }}
        >
          <Plus size={15} strokeWidth={2.5} />
          Add Item
        </button>
      </div>
    </div>
  )
}


export default function Estimates() {
  const [invoices, setInvoices] = useState([])
  const [customers, setCustomers] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingInvoice, setEditingInvoice] = useState(null)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState(null)
  const [expandedInvoice, setExpandedInvoice] = useState(null)
  const [invoiceDetails, setInvoiceDetails] = useState({})
  const [savingEdit, setSavingEdit] = useState(false)

  // Item Catalog modal state
  const [catalogOpen, setCatalogOpen] = useState(false)
  const [newProductName, setNewProductName] = useState('')
  const [newProductRate, setNewProductRate] = useState('')
  const [savingProduct, setSavingProduct] = useState(false)

  // Inline title editing state
  const [editingTitleId, setEditingTitleId] = useState(null)
  const [titleDraft, setTitleDraft] = useState('')
  const titleInputRef = useRef(null)

  // Create form state
  const [selectedCustomer, setSelectedCustomer] = useState('')
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0])
  const [items, setItems] = useState([EMPTY_ROW()])
  const [customTitle, setCustomTitle] = useState('')
  const [note, setNote] = useState('')
  const [customerSearch, setCustomerSearch] = useState('')
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false)

  // Edit form state
  const [editDate, setEditDate] = useState('')
  const [editItems, setEditItems] = useState([EMPTY_ROW()])
  const [editNote, setEditNote] = useState('')

  const tableRef = useRef(null)
  const editTableRef = useRef(null)

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const [invoiceData, customerData, productData] = await Promise.all([
        window.api.getAllInvoices(),
        window.api.getCustomers(),
        window.api.getProducts()
      ])
      setInvoices(invoiceData)
      setCustomers(customerData)
      setProducts(productData)
    } catch (err) {
      console.error('Failed to load data:', err)
    } finally {
      setLoading(false)
    }
  }

  async function loadProducts() {
    try {
      const data = await window.api.getProducts()
      setProducts(data)
    } catch (err) {
      console.error('Failed to load products:', err)
    }
  }

  async function handleAddProduct(e) {
    e.preventDefault()
    if (!newProductName.trim()) return
    setSavingProduct(true)
    try {
      await window.api.addProduct({ name: newProductName.trim(), rate: Number(newProductRate) || 0 })
      setNewProductName('')
      setNewProductRate('')
      await loadProducts()
    } catch (err) {
      console.error('Failed to add product:', err)
    } finally {
      setSavingProduct(false)
    }
  }

  async function handleDeleteProduct(id) {
    try {
      await window.api.deleteProduct(id)
      setProducts((prev) => prev.filter((p) => p.id !== id))
    } catch (err) {
      console.error('Failed to delete product:', err)
    }
  }

  function openCreateModal() {
    setSelectedCustomer('')
    setCustomerSearch('')
    setCustomTitle('')
    setNote('')
    setInvoiceDate(new Date().toISOString().split('T')[0])
    setItems([EMPTY_ROW()])
    setCreateModalOpen(true)
  }

  async function openEditModal(inv, e) {
    e.stopPropagation()
    try {
      let details = invoiceDetails[inv.id]
      if (!details) {
        details = await window.api.getInvoiceDetails(inv.id)
        setInvoiceDetails((prev) => ({ ...prev, [inv.id]: details }))
      }
      setEditingInvoice(inv)
      setEditDate(inv.date)
      setEditNote(inv.note || '')
      setEditItems(
        details.items && details.items.length > 0
          ? details.items.map((item) => ({
              item_name: item.item_name,
              qty: String(item.qty),
              rate: String(item.rate),
              amount: item.amount
            }))
          : [EMPTY_ROW()]
      )
      setEditModalOpen(true)
    } catch (err) {
      console.error('Failed to load estimate details for edit:', err)
    }
  }



  function getTotal(itemsState) {
    return itemsState.reduce((sum, item) => sum + (item.amount || 0), 0)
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
        total: getTotal(items),
        custom_title: customTitle.trim() || null,
        note: note.trim() || null,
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

  async function handleUpdateInvoice(e) {
    e.preventDefault()
    if (!editingInvoice) return

    const validItems = editItems.filter(
      (item) => item.item_name.trim() && Number(item.qty) > 0 && Number(item.rate) > 0
    )
    if (validItems.length === 0) return

    setSavingEdit(true)
    try {
      await window.api.updateInvoice({
        id: editingInvoice.id,
        date: editDate,
        note: editNote.trim() || null,
        items: validItems.map((item) => ({
          item_name: item.item_name,
          qty: Number(item.qty),
          rate: Number(item.rate),
          amount: item.amount
        }))
      })
      // Clear the cached details for this invoice so it refreshes on next expand
      setInvoiceDetails((prev) => {
        const updated = { ...prev }
        delete updated[editingInvoice.id]
        return updated
      })
      setEditModalOpen(false)
      setEditingInvoice(null)
      loadData()
    } catch (err) {
      console.error('Failed to update estimate:', err)
    } finally {
      setSavingEdit(false)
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



  function startEditingTitle(inv, e) {
    e.stopPropagation()
    setEditingTitleId(inv.id)
    setTitleDraft(inv.custom_title || '')
    setTimeout(() => titleInputRef.current?.focus(), 30)
  }

  async function saveTitle(inv, e) {
    e?.stopPropagation()
    try {
      await window.api.updateInvoiceTitle(inv.id, titleDraft.trim())
      setInvoices((prev) =>
        prev.map((i) => (i.id === inv.id ? { ...i, custom_title: titleDraft.trim() || null } : i))
      )
    } catch (err) {
      console.error('Failed to update title:', err)
    } finally {
      setEditingTitleId(null)
    }
  }

  function cancelEditTitle(e) {
    e?.stopPropagation()
    setEditingTitleId(null)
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
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCatalogOpen(true)}
            className="btn-secondary gap-2"
            title="Manage item catalog"
          >
            <Package size={15} />
            Item Catalog
          </button>
          <button onClick={openCreateModal} className="btn-primary">
            <Plus size={16} />
            Create Estimate
          </button>
        </div>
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
                    {/* Title row with inline editing */}
                    {editingTitleId === inv.id ? (
                      <div
                        className="flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          ref={titleInputRef}
                          type="text"
                          value={titleDraft}
                          onChange={(e) => setTitleDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveTitle(inv, e)
                            if (e.key === 'Escape') cancelEditTitle(e)
                          }}
                          placeholder={`Estimate #${inv.id}`}
                          className="text-sm font-semibold text-dark-50 bg-white/8 border border-accent-cyan/40 rounded-lg px-2 py-0.5 outline-none focus:border-accent-cyan w-48"
                          style={{ minWidth: '120px' }}
                        />
                        <button
                          onClick={(e) => saveTitle(inv, e)}
                          className="w-6 h-6 rounded-md flex items-center justify-center text-accent-cyan hover:bg-accent-cyan/15 transition-colors cursor-pointer border-0 bg-transparent"
                          title="Save title"
                        >
                          <Check size={13} />
                        </button>
                        <button
                          onClick={cancelEditTitle}
                          className="w-6 h-6 rounded-md flex items-center justify-center text-dark-400 hover:bg-white/8 transition-colors cursor-pointer border-0 bg-transparent"
                          title="Cancel"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 group/title">
                        <p className="text-sm font-semibold text-dark-50">
                          {inv.custom_title ? (
                            <>
                              <span className="text-accent-cyan">{inv.custom_title}</span>
                              <span className="text-dark-400 font-normal mx-1">·</span>
                              <span>Estimate #{inv.id}</span>
                            </>
                          ) : (
                            `Estimate #${inv.id}`
                          )}
                        </p>
                        <button
                          onClick={(e) => startEditingTitle(inv, e)}
                          className="opacity-0 group-hover/title:opacity-100 w-5 h-5 rounded flex items-center justify-center text-dark-500 hover:text-accent-cyan transition-all cursor-pointer border-0 bg-transparent"
                          title="Edit title"
                        >
                          <Pencil size={11} />
                        </button>
                      </div>
                    )}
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
                  {/* Edit button */}
                  <button
                    onClick={(e) => openEditModal(inv, e)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-dark-400 hover:text-accent-cyan hover:bg-accent-cyan/10 transition-colors cursor-pointer border-0 bg-transparent"
                    title="Edit Estimate"
                  >
                    <Pencil size={15} />
                  </button>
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
                  <table className="data-table mt-2" style={{ minWidth: 0 }}>
                    <colgroup>
                      <col />
                      <col style={{ width: '80px' }} />
                      <col style={{ width: '110px' }} />
                      <col style={{ width: '120px' }} />
                    </colgroup>
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th style={{ textAlign: 'right' }}>Qty</th>
                        <th style={{ textAlign: 'right' }}>Rate</th>
                        <th style={{ textAlign: 'right' }}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoiceDetails[inv.id].items?.map((item) => (
                        <tr key={item.id}>
                          <td className="text-dark-100">{item.item_name}</td>
                          <td style={{ textAlign: 'right' }}>{item.qty}</td>
                          <td style={{ textAlign: 'right' }}>{formatCurrency(item.rate)}</td>
                          <td style={{ textAlign: 'right' }} className="font-medium text-accent-green">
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
                  {/* Note */}
                  {invoiceDetails[inv.id].note && (
                    <div className="mt-3 pt-3 border-t border-white/5 flex items-start gap-2">
                      <span className="text-xs font-semibold text-dark-400 uppercase tracking-wide shrink-0 mt-0.5">Note</span>
                      <p className="text-sm text-dark-200">{invoiceDetails[inv.id].note}</p>
                    </div>
                  )}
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

          {/* Label / Title */}
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">
              Label
              <span className="ml-1.5 text-xs text-dark-500 font-normal">(optional — shown before the estimate number)</span>
            </label>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="e.g. Kitchen Renovation, Site A…"
              className="input-field"
              maxLength={80}
            />
            {customTitle.trim() && (
              <p className="text-xs text-dark-500 mt-1.5">
                Preview: <span className="text-accent-cyan font-medium">{customTitle.trim()}</span>
                <span className="text-dark-500 mx-1">·</span>
                <span className="text-dark-300">Estimate #—</span>
              </p>
            )}
          </div>

          {/* Note */}
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">
              Note
              <span className="ml-1.5 text-xs text-dark-500 font-normal">(optional — shown on the estimate)</span>
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Payment due in 7 days, Work to be done at site B…"
              className="input-field resize-none"
              rows={2}
              maxLength={300}
            />
          </div>

          <ItemsTable itemsState={items} setItemsFn={setItems} tableRefObj={tableRef} products={products} />

          {/* Total */}
          <div className="flex justify-end pt-1 border-t border-white/5">
            <div className="text-right">
              <p className="text-xs text-dark-400 mb-1">Total Amount</p>
              <p className="text-2xl font-bold gradient-text">{formatCurrency(getTotal(items))}</p>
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

      {/* Edit Estimate Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => { setEditModalOpen(false); setEditingInvoice(null) }}
        title={`Edit Estimate #${editingInvoice?.id}`}
        wide
      >
        <form onSubmit={handleUpdateInvoice} className="space-y-5">
          {/* Date */}
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">
              Date <span className="text-accent-rose">*</span>
            </label>
            <input
              type="date"
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
              className="input-field"
              required
            />
          </div>

          {/* Note */}
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">
              Note
              <span className="ml-1.5 text-xs text-dark-500 font-normal">(optional)</span>
            </label>
            <textarea
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              placeholder="e.g. Payment due in 7 days…"
              className="input-field resize-none"
              rows={2}
              maxLength={300}
            />
          </div>

          <ItemsTable itemsState={editItems} setItemsFn={setEditItems} tableRefObj={editTableRef} products={products} />

          {/* Total */}
          <div className="flex justify-end pt-1 border-t border-white/5">
            <div className="text-right">
              <p className="text-xs text-dark-400 mb-1">Total Amount</p>
              <p className="text-2xl font-bold gradient-text">{formatCurrency(getTotal(editItems))}</p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => { setEditModalOpen(false); setEditingInvoice(null) }}
              className="btn-secondary flex-1 justify-center"
            >
              Cancel
            </button>
            <button type="submit" disabled={savingEdit} className="btn-primary flex-1 justify-center">
              {savingEdit ? 'Saving...' : 'Save Changes'}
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
      {/* Item Catalog Modal */}
      <Modal
        isOpen={catalogOpen}
        onClose={() => { setCatalogOpen(false); setNewProductName(''); setNewProductRate('') }}
        title="Item Catalog"
      >
        <div className="space-y-5">
          {/* Add new product form */}
          <form onSubmit={handleAddProduct} className="space-y-3">
            <p className="text-xs text-dark-400 font-medium uppercase tracking-wide">Add New Item</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={newProductName}
                onChange={(e) => setNewProductName(e.target.value)}
                placeholder="Item name (e.g. LED Bulb 9W)"
                className="input-field flex-1"
                required
                autoFocus
              />
              <input
                type="number"
                step="0.01"
                min="0"
                value={newProductRate}
                onChange={(e) => setNewProductRate(e.target.value)}
                placeholder="Rate ₹"
                className="input-field"
                style={{ width: '110px' }}
              />
              <button
                type="submit"
                disabled={savingProduct || !newProductName.trim()}
                className="btn-primary px-4"
              >
                <Plus size={15} />
                {savingProduct ? 'Adding…' : 'Add'}
              </button>
            </div>
          </form>

          {/* Products list */}
          <div>
            <p className="text-xs text-dark-400 font-medium uppercase tracking-wide mb-2">
              {products.length} items in catalog
            </p>
            {products.length > 0 ? (
              <div className="rounded-lg border border-white/8 overflow-hidden max-h-80 overflow-y-auto">
                {products.map((p, i) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between px-3 py-2.5 hover:bg-white/4 transition-colors"
                    style={{ borderBottom: i < products.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none' }}
                  >
                    <div className="flex items-center gap-2.5">
                      <Tag size={13} className="text-dark-500 shrink-0" />
                      <span className="text-sm text-dark-100 font-medium">{p.name}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      {p.rate > 0 && (
                        <span className="text-xs font-semibold text-accent-cyan">
                          ₹{Number(p.rate).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p.id)}
                        className="w-6 h-6 rounded flex items-center justify-center text-dark-500 hover:text-accent-rose hover:bg-accent-rose/10 transition-colors cursor-pointer border-0 bg-transparent"
                        title="Remove from catalog"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-dark-500">
                <Package size={32} className="mx-auto mb-2 opacity-40" />
                <p className="text-sm">No items yet. Add your first item above.</p>
              </div>
            )}
          </div>
        </div>
      </Modal>

    </div>

  )
}
