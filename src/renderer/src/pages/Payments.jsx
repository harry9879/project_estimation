import { useState, useEffect } from 'react'
import {
  Plus,
  Trash2,
  CreditCard,
  IndianRupee,
  CalendarDays,
  User,
  Filter,
  Download
} from 'lucide-react'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'
import SearchBar from '../components/SearchBar'

export default function Payments() {
  const [payments, setPayments] = useState([])
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [filterCustomer, setFilterCustomer] = useState('')
  const [search, setSearch] = useState('')
  const [downloadingId, setDownloadingId] = useState(null)

  // Form state
  const [formData, setFormData] = useState({
    customer_id: '',
    amount: '',
    payment_date: new Date().toISOString().split('T')[0],
    note: ''
  })
  const [customerSearch, setCustomerSearch] = useState('')
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false)

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const [paymentData, customerData] = await Promise.all([
        window.api.getAllPayments(),
        window.api.getCustomers()
      ])
      setPayments(paymentData)
      setCustomers(customerData)
    } catch (err) {
      console.error('Failed to load data:', err)
    } finally {
      setLoading(false)
    }
  }

  function openModal() {
    setFormData({
      customer_id: '',
      amount: '',
      payment_date: new Date().toISOString().split('T')[0],
      note: ''
    })
    setCustomerSearch('')
    setModalOpen(true)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!formData.customer_id || !formData.amount) return

    try {
      await window.api.addPayment({
        customer_id: Number(formData.customer_id),
        amount: Number(formData.amount),
        payment_date: formData.payment_date,
        note: formData.note
      })
      setModalOpen(false)
      loadData()
    } catch (err) {
      console.error('Failed to add payment:', err)
    }
  }

  async function handleDelete() {
    if (!deleteConfirm) return
    try {
      await window.api.deletePayment(deleteConfirm.id)
      setDeleteConfirm(null)
      loadData()
    } catch (err) {
      console.error('Failed to delete payment:', err)
    }
  }

  function formatCurrency(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
  }

  async function handleDownloadReceipt(paymentId) {
    try {
      setDownloadingId(paymentId)
      await window.api.downloadPaymentReceiptPdf(paymentId)
    } catch (err) {
      console.error('Failed to download payment receipt:', err)
    } finally {
      setDownloadingId(null)
    }
  }



  const filteredCustomersList = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
      (c.phone && c.phone.includes(customerSearch))
  )

  const filteredPayments = payments.filter((p) => {
    const matchesSearch =
      !search ||
      p.customer_name.toLowerCase().includes(search.toLowerCase()) ||
      (p.note && p.note.toLowerCase().includes(search.toLowerCase()))
    const matchesCustomer = !filterCustomer || String(p.customer_id) === filterCustomer
    return matchesSearch && matchesCustomer
  })

  const totalFiltered = filteredPayments.reduce((sum, p) => sum + p.amount, 0)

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
          <h1 className="text-2xl font-bold text-dark-50 mb-1">Payments</h1>
          <p className="text-sm text-dark-400">
            {filteredPayments.length} payments · Total: {formatCurrency(totalFiltered)}
          </p>
        </div>
        <button onClick={openModal} className="btn-primary">
          <Plus size={16} />
          Record Payment
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-6 animate-fade-in" style={{ animationDelay: '50ms' }}>
        <div className="max-w-xs">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search payments..."
          />
        </div>
        <div className="relative">
          <select
            value={filterCustomer}
            onChange={(e) => setFilterCustomer(e.target.value)}
            className="input-field pr-8 appearance-none cursor-pointer"
            style={{ minWidth: '180px' }}
          >
            <option value="">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Filter
            size={14}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-400 pointer-events-none"
          />
        </div>
      </div>

      {/* Payment List */}
      {filteredPayments.length > 0 ? (
        <div className="glass-card overflow-hidden animate-fade-in" style={{ animationDelay: '100ms' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Date</th>
                <th>Note</th>
                <th className="text-right">Amount</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.map((payment) => (
                <tr key={payment.id}>
                  <td>
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-accent-blue/15 flex items-center justify-center">
                        <User size={12} className="text-accent-blue" />
                      </div>
                      <span className="font-medium text-dark-50">
                        {payment.customer_name}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5 text-dark-300">
                      <CalendarDays size={12} />
                      {payment.payment_date}
                    </div>
                  </td>
                  <td className="text-dark-400">{payment.note || '—'}</td>
                  <td className="text-right">
                    <span className="font-semibold text-accent-green">
                      {formatCurrency(payment.amount)}
                    </span>
                  </td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => handleDownloadReceipt(payment.id)}
                        disabled={downloadingId === payment.id}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-dark-400 hover:text-accent-cyan hover:bg-accent-cyan/10 transition-colors cursor-pointer border-0 bg-transparent"
                        title="Download Receipt PDF"
                      >
                        <Download size={15} />
                      </button>
                      <button
                        onClick={() => setDeleteConfirm(payment)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-dark-400 hover:text-accent-rose hover:bg-accent-rose/10 transition-colors cursor-pointer border-0 bg-transparent"
                        title="Delete"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="glass-card empty-state animate-fade-in">
          <CreditCard size={48} />
          <h3 className="text-lg font-semibold text-dark-300 mt-2">No payments found</h3>
          <p className="text-sm text-dark-500">
            {search || filterCustomer
              ? 'Try adjusting your filters'
              : 'Record your first payment to get started'}
          </p>
        </div>
      )}

      {/* Add Payment Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Payment"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Customer Selector */}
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
                if (!e.target.value) setFormData({ ...formData, customer_id: '' })
              }}
              onFocus={() => setShowCustomerDropdown(true)}
              placeholder="Search customer..."
              className="input-field"
              required={!formData.customer_id}
            />
            {showCustomerDropdown && customerSearch && (
              <div className="absolute z-10 w-full mt-1 max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-dark-800 shadow-xl">
                {filteredCustomersList.length > 0 ? (
                  filteredCustomersList.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setFormData({ ...formData, customer_id: c.id })
                        setCustomerSearch(c.name)
                        setShowCustomerDropdown(false)
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-dark-100 hover:bg-dark-700 cursor-pointer border-0 bg-transparent transition-colors"
                    >
                      {c.name}
                      {c.phone && (
                        <span className="text-dark-400 ml-2">({c.phone})</span>
                      )}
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
              Amount <span className="text-accent-rose">*</span>
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              placeholder="Enter payment amount"
              className="input-field"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">
              Payment Date <span className="text-accent-rose">*</span>
            </label>
            <input
              type="date"
              value={formData.payment_date}
              onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
              className="input-field"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">Note</label>
            <input
              type="text"
              value={formData.note}
              onChange={(e) => setFormData({ ...formData, note: e.target.value })}
              placeholder="Optional note"
              className="input-field"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary flex-1 justify-center"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary flex-1 justify-center">
              Record Payment
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleDelete}
        title="Delete Payment"
        message="Are you sure you want to delete this payment? This action cannot be undone."
      />
    </div>
  )
}
