import { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  Phone,
  IndianRupee,
  FileText,
  CreditCard,
  Plus,
  Trash2,
  Download,
  ChevronDown,
  ChevronUp,
  User,
  History,
  Pencil,
  Tag,
  Check,
  X,
  CalendarDays
} from 'lucide-react'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'


const EMPTY_ROW = () => ({ item_name: '', qty: '', rate: '', amount: 0 })

export default function CustomerDetail({ customerId, onBack }) {
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('history')
  const [expandedInvoice, setExpandedInvoice] = useState(null)
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState(null)
  const [downloadingHistory, setDownloadingHistory] = useState(false)
  const [downloadingPaymentId, setDownloadingPaymentId] = useState(null)

  const [invoiceDetails, setInvoiceDetails] = useState({})
  const [products, setProducts] = useState([])
  const [itemDropdown, setItemDropdown] = useState({ rowIndex: null, highlighted: 0 })
  // Inline title editing
  const [editingTitleId, setEditingTitleId] = useState(null)
  const [titleDraft, setTitleDraft] = useState('')
  const titleInputRef = useRef(null)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    payment_date: new Date().toISOString().split('T')[0],
    note: ''
  })
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [deleteType, setDeleteType] = useState(null)

  // Edit estimate state
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editingInvoice, setEditingInvoice] = useState(null)
  const [editDate, setEditDate] = useState('')
  const [editNote, setEditNote] = useState('')
  const [editItems, setEditItems] = useState([EMPTY_ROW()])
  const [savingEdit, setSavingEdit] = useState(false)
  const editTableRef = useRef(null)

  useEffect(() => {
    loadSummary()
    window.api.getProducts().then(setProducts).catch(console.error)
  }, [customerId])

  async function loadSummary() {
    try {
      const data = await window.api.getCustomerSummary(customerId)
      setSummary(data)
    } catch (err) {
      console.error('Failed to load customer summary:', err)
    } finally {
      setLoading(false)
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

  async function handleAddPayment(e) {
    e.preventDefault()
    if (!paymentForm.amount || Number(paymentForm.amount) <= 0) return
    try {
      await window.api.addPayment({
        customer_id: customerId,
        amount: Number(paymentForm.amount),
        payment_date: paymentForm.payment_date,
        note: paymentForm.note
      })
      setPaymentModalOpen(false)
      setPaymentForm({
        amount: '',
        payment_date: new Date().toISOString().split('T')[0],
        note: ''
      })
      loadSummary()
    } catch (err) {
      console.error('Failed to add payment:', err)
    }
  }

  async function handleDelete() {
    if (!deleteConfirm) return
    try {
      if (deleteType === 'invoice') {
        await window.api.deleteInvoice(deleteConfirm.id)
      } else {
        await window.api.deletePayment(deleteConfirm.id)
      }
      setDeleteConfirm(null)
      setDeleteType(null)
      loadSummary()
    } catch (err) {
      console.error('Failed to delete:', err)
    }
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

  function focusEditCell(rowIndex, colIndex) {
    if (!editTableRef.current) return
    const rows = editTableRef.current.querySelectorAll('tr.item-row')
    if (!rows[rowIndex]) return
    const inputs = rows[rowIndex].querySelectorAll('input')
    if (inputs[colIndex]) {
      inputs[colIndex].focus()
      inputs[colIndex].select()
    }
  }

  function handleEditItemChange(index, field, value) {
    setEditItems((prev) => {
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

  function removeEditItemRow(index) {
    if (editItems.length === 1) { setEditItems([EMPTY_ROW()]); return }
    setEditItems((prev) => prev.filter((_, i) => i !== index))
  }

  function handleEditCellKeyDown(e, rowIndex, colIndex) {
    const totalCols = 3
    const isLastCol = colIndex === totalCols - 1
    const isLastRow = rowIndex === editItems.length - 1
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault()
      if (isLastCol) {
        if (isLastRow) {
          setEditItems((prev) => { const u = [...prev, EMPTY_ROW()]; setTimeout(() => focusEditCell(u.length - 1, 0), 20); return u })
        } else { setTimeout(() => focusEditCell(rowIndex + 1, 0), 0) }
      } else { setTimeout(() => focusEditCell(rowIndex, colIndex + 1), 0) }
    } else if (e.key === 'Tab' && e.shiftKey) {
      e.preventDefault()
      if (colIndex === 0) { if (rowIndex > 0) setTimeout(() => focusEditCell(rowIndex - 1, totalCols - 1), 0) }
      else { setTimeout(() => focusEditCell(rowIndex, colIndex - 1), 0) }
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (isLastRow) {
        setEditItems((prev) => { const u = [...prev, EMPTY_ROW()]; setTimeout(() => focusEditCell(u.length - 1, colIndex), 20); return u })
      } else { setTimeout(() => focusEditCell(rowIndex + 1, colIndex), 0) }
    } else if (e.key === 'Backspace') {
      const row = editItems[rowIndex]
      if (editItems.length > 1 && !row.item_name && row.qty === '' && row.rate === '' && e.target.value === '') {
        e.preventDefault()
        setEditItems((prev) => { const u = prev.filter((_, i) => i !== rowIndex); setTimeout(() => focusEditCell(Math.max(0, rowIndex - 1), colIndex), 20); return u })
      }
    }
  }

  function getEditTotal() {
    return editItems.reduce((sum, item) => sum + (item.amount || 0), 0)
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
      setInvoiceDetails((prev) => { const u = { ...prev }; delete u[editingInvoice.id]; return u })
      setEditModalOpen(false)
      setEditingInvoice(null)
      setEditNote('')
      loadSummary()
    } catch (err) {
      console.error('Failed to update estimate:', err)
    } finally {
      setSavingEdit(false)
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

  async function handleDownloadHistory() {
    try {
      setDownloadingHistory(true)
      await window.api.downloadCustomerHistory(customerId)
    } catch (err) {
      console.error('Failed to download customer history:', err)
    } finally {
      setDownloadingHistory(false)
    }
  }

  async function handleDownloadPaymentReceipt(paymentId) {
    try {
      setDownloadingPaymentId(paymentId)
      await window.api.downloadPaymentReceiptPdf(paymentId)
    } catch (err) {
      console.error('Failed to download payment receipt:', err)
    } finally {
      setDownloadingPaymentId(null)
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
      // update local summary invoices
      setSummary((prev) => ({
        ...prev,
        invoices: prev.invoices.map((i) =>
          i.id === inv.id ? { ...i, custom_title: titleDraft.trim() || null } : i
        )
      }))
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

  function formatCurrency(amount) {
    return (
      '₹' +
      Number(amount || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })
    )
  }

  function formatDate(d) {
    if (!d) return '—'
    return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-accent-cyan/30 border-t-accent-cyan rounded-full animate-spin" />
      </div>
    )
  }

  if (!summary?.customer) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-dark-400">Customer not found</p>
      </div>
    )
  }

  const { customer, invoices, payments, totalPurchases, totalPayments, dueAmount } = summary

  // Build sorted timeline (oldest first) for running balance
  const sortedTimeline = [
    ...invoices.map((inv) => ({ ...inv, _type: 'estimate', _date: inv.date })),
    ...payments.map((p) => ({ ...p, _type: 'payment', _date: p.payment_date }))
  ].sort((a, b) => new Date(a._date) - new Date(b._date))

  // Compute running balance
  let runningBal = 0
  const ledger = sortedTimeline.map((entry) => {
    if (entry._type === 'estimate') {
      const debit = Number(entry.total || 0)
      runningBal += debit
      return { ...entry, debit, credit: 0, balance: runningBal }
    } else {
      const credit = Number(entry.amount || 0)
      runningBal -= credit
      return { ...entry, debit: 0, credit, balance: runningBal }
    }
  })

  const tabs = [
    { id: 'history', label: 'History', icon: History },
    { id: 'estimates', label: `Estimates (${invoices?.length || 0})`, icon: FileText },
    { id: 'payments', label: `Payments (${payments?.length || 0})`, icon: CreditCard }
  ]

  return (
    <div className="p-8 overflow-y-auto h-full">
      {/* Back button */}
      <div className="animate-fade-in">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm text-dark-400 hover:text-dark-100 mb-4 cursor-pointer bg-transparent border-0 font-medium transition-colors"
        >
          <ArrowLeft size={16} />
          Back to Customers
        </button>

        {/* Customer Info Card */}
        <div className="glass-card p-6 mb-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-accent-cyan/20 to-accent-purple/20 flex items-center justify-center">
                <User size={24} className="text-accent-cyan" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-dark-50">{customer.name}</h1>
                <div className="flex items-center gap-1.5 text-dark-300 text-sm mt-1">
                  <Phone size={13} />
                  {customer.phone || 'No phone number'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Download History PDF */}
              <button
                onClick={handleDownloadHistory}
                disabled={downloadingHistory}
                className="btn-secondary gap-2"
                title="Download full customer history as PDF"
              >
                <Download size={15} />
                {downloadingHistory ? 'Generating...' : 'Download History'}
              </button>
              <button onClick={() => setPaymentModalOpen(true)} className="btn-primary">
                <Plus size={16} />
                Record Payment
              </button>
            </div>
          </div>

          {/* Summary Stats */}
          <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-white/5">
            <div className="text-center">
              <p className="text-xs text-dark-400 mb-1">Total Purchases</p>
              <p className="text-lg font-bold text-accent-green">{formatCurrency(totalPurchases)}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-dark-400 mb-1">Total Payments</p>
              <p className="text-lg font-bold text-accent-blue">{formatCurrency(totalPayments)}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-dark-400 mb-1">Due Amount</p>
              <p className={`text-lg font-bold ${dueAmount > 0 ? 'text-accent-rose' : 'text-accent-green'}`}>
                {formatCurrency(dueAmount)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 animate-fade-in" style={{ animationDelay: '100ms' }}>
        {tabs.map((tab) => {
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer border-0
                ${activeTab === tab.id
                  ? 'bg-accent-cyan/15 text-accent-cyan'
                  : 'bg-transparent text-dark-400 hover:text-dark-200'}`}
            >
              <div className="flex items-center gap-2">
                <Icon size={15} />
                {tab.label}
              </div>
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      <div className="animate-fade-in" style={{ animationDelay: '150ms' }}>

        {/* ── HISTORY TAB ── */}
        {activeTab === 'history' && (
          <div>
            {ledger.length > 0 ? (
              <div className="glass-card overflow-hidden">
                <table className="w-full" style={{ borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.04)', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                      <th className="text-left text-xs font-semibold text-dark-400 px-4 py-3" style={{ width: '110px' }}>Date</th>
                      <th className="text-left text-xs font-semibold text-dark-400 px-4 py-3">Narration</th>
                      <th className="text-right text-xs font-semibold text-dark-400 px-4 py-3" style={{ width: '120px' }}>Debit</th>
                      <th className="text-right text-xs font-semibold text-dark-400 px-4 py-3" style={{ width: '120px' }}>Credit</th>
                      <th className="text-right text-xs font-semibold text-dark-400 px-4 py-3" style={{ width: '120px' }}>Balance</th>
                      <th className="text-center text-xs font-semibold text-dark-400 px-3 py-3" style={{ width: '45px' }}>D/C</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.map((entry, idx) => (
                      <tr
                        key={`${entry._type}-${entry.id}`}
                        style={{ borderBottom: idx < ledger.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none' }}
                        className="hover:bg-dark-700/20 transition-colors"
                      >
                        <td className="px-4 py-3 text-sm text-dark-300">{formatDate(entry._date)}</td>
                        <td className="px-4 py-3 text-sm text-dark-100 font-medium">
                          {entry._type === 'estimate'
                            ? `To B.No.${entry.id}`
                            : entry.note ? `By ${entry.note}` : 'By Cash'}
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-semibold">
                          {entry.debit > 0
                            ? <span className="text-accent-rose">{formatCurrency(entry.debit)}</span>
                            : <span className="text-dark-500"></span>}
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-semibold">
                          {entry.credit > 0
                            ? <span className="text-accent-green">{formatCurrency(entry.credit)}</span>
                            : <span className="text-dark-500"></span>}
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-semibold text-dark-100">
                          {formatCurrency(Math.abs(entry.balance))}
                        </td>
                        <td className="px-3 py-3 text-center text-xs font-bold text-dark-300">
                          {entry.balance >= 0 ? 'Dr' : 'Cr'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {/* Totals row */}
                  <tfoot>
                    <tr style={{ borderTop: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.03)' }}>
                      <td className="px-4 py-3 text-sm font-bold text-dark-200"></td>
                      <td className="px-4 py-3 text-sm font-bold text-dark-200">Total</td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-accent-rose">{formatCurrency(totalPurchases)}</td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-accent-green">{formatCurrency(totalPayments)}</td>
                      <td className="px-4 py-3 text-right text-sm font-bold text-dark-100">{formatCurrency(Math.abs(dueAmount))}</td>
                      <td className="px-3 py-3 text-center text-xs font-bold text-dark-300">{dueAmount >= 0 ? 'Dr' : 'Cr'}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className="glass-card empty-state">
                <History size={40} />
                <p className="text-sm text-dark-400 mt-2">No transactions yet for this customer</p>
              </div>
            )}
          </div>
        )}

        {/* ── ESTIMATES TAB ── */}
        {activeTab === 'estimates' && (
          <div className="space-y-3">
            {invoices?.length > 0 ? (
              invoices.map((inv) => (
                <div key={inv.id} className="glass-card overflow-hidden">
                  <div
                    onClick={() => toggleInvoiceDetails(inv.id)}
                    className="flex items-center justify-between p-4 cursor-pointer hover:bg-dark-700/30 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-accent-purple/15 flex items-center justify-center">
                        <FileText size={16} className="text-accent-purple" />
                      </div>
                      <div>
                        {/* Inline title editing */}
                        {editingTitleId === inv.id ? (
                          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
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
                              className="text-sm font-semibold text-dark-50 bg-white/8 border border-accent-cyan/40 rounded-lg px-2 py-0.5 outline-none focus:border-accent-cyan w-44"
                            />
                            <button onClick={(e) => saveTitle(inv, e)} className="w-6 h-6 rounded-md flex items-center justify-center text-accent-cyan hover:bg-accent-cyan/15 transition-colors cursor-pointer border-0 bg-transparent" title="Save">
                              <Check size={13} />
                            </button>
                            <button onClick={cancelEditTitle} className="w-6 h-6 rounded-md flex items-center justify-center text-dark-400 hover:bg-white/8 transition-colors cursor-pointer border-0 bg-transparent" title="Cancel">
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 group/title">
                            <p className="text-sm font-medium text-dark-100">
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
                              title="Edit label"
                            >
                              <Pencil size={11} />
                            </button>
                          </div>
                        )}
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs text-dark-400 flex items-center gap-1">
                            <CalendarDays size={11} />
                            {formatDate(inv.date)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-accent-green">{formatCurrency(inv.total)}</span>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDownloadInvoice(inv.id) }}
                        disabled={downloadingInvoiceId === inv.id}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-dark-400 hover:text-accent-cyan hover:bg-accent-cyan/10 transition-colors cursor-pointer border-0 bg-transparent"
                        title="Download Estimate PDF"
                      >
                        <Download size={14} />
                      </button>
                      <button
                        onClick={(e) => openEditModal(inv, e)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-dark-400 hover:text-accent-cyan hover:bg-accent-cyan/10 transition-colors cursor-pointer border-0 bg-transparent"
                        title="Edit Estimate"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); setDeleteType('invoice'); setDeleteConfirm(inv) }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-dark-400 hover:text-accent-rose hover:bg-accent-rose/10 transition-colors cursor-pointer border-0 bg-transparent"
                      >
                        <Trash2 size={14} />
                      </button>
                      {expandedInvoice === inv.id
                        ? <ChevronUp size={16} className="text-dark-400" />
                        : <ChevronDown size={16} className="text-dark-400" />}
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
                              <td className="text-right font-medium text-accent-green">{formatCurrency(item.amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {invoiceDetails[inv.id].note && (
                        <div className="mt-3 pt-3 border-t border-white/5 flex items-start gap-2">
                          <span className="text-xs font-semibold text-dark-400 uppercase tracking-wide shrink-0 mt-0.5">Note</span>
                          <p className="text-sm text-dark-200">{invoiceDetails[inv.id].note}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="glass-card empty-state">
                <FileText size={40} />
                <p className="text-sm text-dark-400 mt-2">No estimates for this customer</p>
              </div>
            )}
          </div>
        )}

        {/* ── PAYMENTS TAB ── */}
        {activeTab === 'payments' && (
          <div className="space-y-3">
            {payments?.length > 0 ? (
              payments.map((payment) => (
                <div key={payment.id} className="glass-card p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-accent-blue/15 flex items-center justify-center">
                      <IndianRupee size={16} className="text-accent-blue" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-dark-100">{formatCurrency(payment.amount)}</p>
                      <p className="text-xs text-dark-400">
                        {formatDate(payment.payment_date)}
                        {payment.note && ` · ${payment.note}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleDownloadPaymentReceipt(payment.id)}
                      disabled={downloadingPaymentId === payment.id}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-dark-400 hover:text-accent-cyan hover:bg-accent-cyan/10 transition-colors cursor-pointer border-0 bg-transparent"
                      title="Download Receipt PDF"
                    >
                      <Download size={14} />
                    </button>
                    <button
                      onClick={() => { setDeleteType('payment'); setDeleteConfirm(payment) }}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-dark-400 hover:text-accent-rose hover:bg-accent-rose/10 transition-colors cursor-pointer border-0 bg-transparent"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="glass-card empty-state">
                <CreditCard size={40} />
                <p className="text-sm text-dark-400 mt-2">No payments recorded</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Payment Modal */}
      <Modal isOpen={paymentModalOpen} onClose={() => setPaymentModalOpen(false)} title="Record Payment">
        <form onSubmit={handleAddPayment} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">
              Amount <span className="text-accent-rose">*</span>
            </label>
            <input
              type="number" step="0.01" min="0.01"
              value={paymentForm.amount}
              onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
              placeholder="Enter payment amount"
              className="input-field" autoFocus required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">
              Payment Date <span className="text-accent-rose">*</span>
            </label>
            <input
              type="date"
              value={paymentForm.payment_date}
              onChange={(e) => setPaymentForm({ ...paymentForm, payment_date: e.target.value })}
              className="input-field" required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">Note</label>
            <input
              type="text"
              value={paymentForm.note}
              onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })}
              placeholder="Optional note"
              className="input-field"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => setPaymentModalOpen(false)} className="btn-secondary flex-1 justify-center">
              Cancel
            </button>
            <button type="submit" className="btn-primary flex-1 justify-center">
              Record Payment
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Estimate Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => { setEditModalOpen(false); setEditingInvoice(null); setEditNote('') }}
        title={`Edit Estimate #${editingInvoice?.id}`}
        wide
      >
        <form onSubmit={handleUpdateInvoice} className="space-y-5">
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

          {/* Items table */}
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
                onClick={() => { setEditItems((prev) => [...prev, EMPTY_ROW()]); setTimeout(() => focusEditCell(editItems.length, 0), 20) }}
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
                    <th className="text-xs font-semibold text-dark-400 text-center py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>#</th>
                    <th className="text-xs font-semibold text-dark-400 text-left px-2 py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>Item Name</th>
                    <th className="text-xs font-semibold text-dark-400 text-center px-2 py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>Qty</th>
                    <th className="text-xs font-semibold text-dark-400 text-center px-2 py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>Rate (₹)</th>
                    <th className="text-xs font-semibold text-dark-400 text-right px-3 py-2" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>Amount</th>
                    <th style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }} />
                  </tr>
                </thead>
                <tbody ref={editTableRef}>
                  {editItems.map((item, rowIndex) => (
                    <tr key={rowIndex} className="item-row group" style={{ borderBottom: rowIndex < editItems.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none' }}>
                      <td className="text-center text-xs text-dark-500" style={{ padding: '0' }}>{rowIndex + 1}</td>
                      <td style={{ padding: '1px', position: 'relative' }}>
                        <input type="text" value={item.item_name}
                          onChange={(e) => {
                            handleEditItemChange(rowIndex, 'item_name', e.target.value)
                            setItemDropdown({ rowIndex, highlighted: 0 })
                          }}
                          onKeyDown={(e) => {
                            const filtered = products.filter(p =>
                              p.name.toLowerCase().includes(item.item_name.toLowerCase())
                            ).slice(0, 8)
                            const showDrop = itemDropdown.rowIndex === rowIndex && filtered.length > 0
                            if (showDrop) {
                              if (e.key === 'ArrowDown') { e.preventDefault(); setItemDropdown(d => ({ ...d, highlighted: Math.min(d.highlighted + 1, filtered.length - 1) })); return }
                              if (e.key === 'ArrowUp') { e.preventDefault(); setItemDropdown(d => ({ ...d, highlighted: Math.max(d.highlighted - 1, 0) })); return }
                              if (e.key === 'Enter' && filtered[itemDropdown.highlighted]) {
                                e.preventDefault()
                                const p = filtered[itemDropdown.highlighted]
                                handleEditItemChange(rowIndex, 'item_name', p.name)
                                handleEditItemChange(rowIndex, 'rate', String(p.rate))
                                setItemDropdown({ rowIndex: null, highlighted: 0 })
                                return
                              }
                              if (e.key === 'Escape') { setItemDropdown({ rowIndex: null, highlighted: 0 }); return }
                            }
                            handleEditCellKeyDown(e, rowIndex, 0)
                          }}
                          onFocus={(e) => {
                            e.target.parentElement.style.background = 'rgba(6,182,212,0.06)'
                            setItemDropdown({ rowIndex, highlighted: 0 })
                          }}
                          onBlur={(e) => {
                            e.target.parentElement.style.background = 'transparent'
                            setTimeout(() => setItemDropdown({ rowIndex: null, highlighted: 0 }), 150)
                          }}
                          placeholder="Enter item name"
                          style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', padding: '7px 8px', fontSize: '13px', color: 'var(--color-dark-50, #f9fafb)', borderRadius: '0' }}
                        />
                        {/* Autocomplete dropdown */}
                        {(() => {
                          const filtered = products.filter(p =>
                            p.name.toLowerCase().includes(item.item_name.toLowerCase())
                          ).slice(0, 8)
                          const showDrop = itemDropdown.rowIndex === rowIndex && filtered.length > 0
                          if (!showDrop) return null
                          return (
                            <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100, background: '#1e293b', border: '1px solid rgba(255,255,255,0.12)', borderRadius: '8px', boxShadow: '0 8px 24px rgba(0,0,0,0.4)', overflow: 'hidden', marginTop: '2px' }}>
                              {filtered.map((p, i) => (
                                <button key={p.id} type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault()
                                    handleEditItemChange(rowIndex, 'item_name', p.name)
                                    handleEditItemChange(rowIndex, 'rate', String(p.rate))
                                    setItemDropdown({ rowIndex: null, highlighted: 0 })
                                  }}
                                  onMouseEnter={() => setItemDropdown(d => ({ ...d, highlighted: i }))}
                                  style={{ width: '100%', textAlign: 'left', padding: '7px 10px', background: i === itemDropdown.highlighted ? 'rgba(6,182,212,0.12)' : 'transparent', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', borderBottom: i < filtered.length - 1 ? '1px solid rgba(255,255,255,0.05)' : 'none' }}
                                >
                                  <span style={{ fontSize: '13px', color: '#111827', fontWeight: 500 }}>{p.name}</span>
                                  {p.rate > 0 && <span style={{ fontSize: '11px', color: '#06b6d4', fontWeight: 600, whiteSpace: 'nowrap' }}>₹{Number(p.rate).toLocaleString('en-IN')}</span>}
                                </button>
                              ))}
                            </div>
                          )
                        })()}
                      </td>
                      <td style={{ padding: '1px' }}>
                        <input type="number" step="0.01" min="0" value={item.qty}
                          onChange={(e) => handleEditItemChange(rowIndex, 'qty', e.target.value)}
                          onKeyDown={(e) => handleEditCellKeyDown(e, rowIndex, 1)}
                          placeholder="0"
                          style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', padding: '7px 8px', fontSize: '13px', color: 'var(--color-dark-50, #f9fafb)', textAlign: 'center', borderRadius: '0' }}
                          onFocus={(e) => (e.target.parentElement.style.background = 'rgba(6,182,212,0.06)')}
                          onBlur={(e) => (e.target.parentElement.style.background = 'transparent')} />
                      </td>
                      <td style={{ padding: '1px' }}>
                        <input type="number" step="0.01" min="0" value={item.rate}
                          onChange={(e) => handleEditItemChange(rowIndex, 'rate', e.target.value)}
                          onKeyDown={(e) => handleEditCellKeyDown(e, rowIndex, 2)}
                          placeholder="0.00"
                          style={{ width: '100%', background: 'transparent', border: 'none', outline: 'none', padding: '7px 8px', fontSize: '13px', color: 'var(--color-dark-50, #f9fafb)', textAlign: 'center', borderRadius: '0' }}
                          onFocus={(e) => (e.target.parentElement.style.background = 'rgba(6,182,212,0.06)')}
                          onBlur={(e) => (e.target.parentElement.style.background = 'transparent')} />
                      </td>
                      <td className="text-right text-sm font-semibold text-accent-green" style={{ padding: '7px 12px 7px 8px', whiteSpace: 'nowrap' }}>
                        {item.amount > 0 ? formatCurrency(item.amount) : '—'}
                      </td>
                      <td style={{ padding: '0', textAlign: 'center' }}>
                        <button type="button" onClick={() => removeEditItemRow(rowIndex)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity w-6 h-6 rounded flex items-center justify-center text-dark-500 hover:text-accent-rose cursor-pointer border-0 bg-transparent mx-auto"
                          tabIndex={-1} title="Remove row">
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">Note <span className="text-dark-500 font-normal">(optional)</span></label>
            <textarea
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              placeholder="Add a note to this estimate…"
              rows={2}
              className="input-field"
              style={{ resize: 'vertical', minHeight: '60px' }}
            />
          </div>

          {/* Total */}
          <div className="flex justify-end pt-1 border-t border-white/5">
            <div className="text-right">
              <p className="text-xs text-dark-400 mb-1">Total Amount</p>
              <p className="text-2xl font-bold gradient-text">{formatCurrency(getEditTotal())}</p>
            </div>
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => { setEditModalOpen(false); setEditingInvoice(null) }} className="btn-secondary flex-1 justify-center">Cancel</button>
            <button type="submit" disabled={savingEdit} className="btn-primary flex-1 justify-center">{savingEdit ? 'Saving...' : 'Save Changes'}</button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => { setDeleteConfirm(null); setDeleteType(null) }}
        onConfirm={handleDelete}
        title={`Delete ${deleteType === 'invoice' ? 'Estimate' : 'Payment'}`}
        message={`Are you sure you want to delete this ${deleteType === 'invoice' ? 'estimate' : 'payment'}? This action cannot be undone.`}
      />
    </div>
  )
}
