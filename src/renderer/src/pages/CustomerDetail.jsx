import { useState, useEffect } from 'react'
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
  User
} from 'lucide-react'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'

export default function CustomerDetail({ customerId, onBack }) {
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('invoices')
  const [expandedInvoice, setExpandedInvoice] = useState(null)
  const [downloadingInvoiceId, setDownloadingInvoiceId] = useState(null)
  const [invoiceDetails, setInvoiceDetails] = useState({})
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    payment_date: new Date().toISOString().split('T')[0],
    note: ''
  })
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [deleteType, setDeleteType] = useState(null)

  useEffect(() => {
    loadSummary()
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
        console.error('Failed to load invoice details:', err)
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

  async function handleDownloadInvoice(invoiceId) {
    try {
      setDownloadingInvoiceId(invoiceId)
      await window.api.downloadInvoicePdf(invoiceId)
    } catch (err) {
      console.error('Failed to download invoice PDF:', err)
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

  return (
    <div className="p-8 overflow-y-auto h-full">
      {/* Back button + Header */}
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

            <button onClick={() => setPaymentModalOpen(true)} className="btn-primary">
              <Plus size={16} />
              Record Payment
            </button>
          </div>

          {/* Summary Stats */}
          <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-white/5">
            <div className="text-center">
              <p className="text-xs text-dark-400 mb-1">Total Purchases</p>
              <p className="text-lg font-bold text-accent-green">
                {formatCurrency(totalPurchases)}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs text-dark-400 mb-1">Total Payments</p>
              <p className="text-lg font-bold text-accent-blue">{formatCurrency(totalPayments)}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-dark-400 mb-1">Due Amount</p>
              <p
                className={`text-lg font-bold ${
                  dueAmount > 0 ? 'text-accent-rose' : 'text-accent-green'
                }`}
              >
                {formatCurrency(dueAmount)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 animate-fade-in" style={{ animationDelay: '100ms' }}>
        <button
          onClick={() => setActiveTab('invoices')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer border-0
            ${
              activeTab === 'invoices'
                ? 'bg-accent-cyan/15 text-accent-cyan'
                : 'bg-transparent text-dark-400 hover:text-dark-200'
            }`}
        >
          <div className="flex items-center gap-2">
            <FileText size={15} />
            Estimates ({invoices?.length || 0})
          </div>
        </button>
        <button
          onClick={() => setActiveTab('payments')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer border-0
            ${
              activeTab === 'payments'
                ? 'bg-accent-cyan/15 text-accent-cyan'
                : 'bg-transparent text-dark-400 hover:text-dark-200'
            }`}
        >
          <div className="flex items-center gap-2">
            <CreditCard size={15} />
            Payments ({payments?.length || 0})
          </div>
        </button>
      </div>

      {/* Tab Content */}
      <div className="animate-fade-in" style={{ animationDelay: '150ms' }}>
        {activeTab === 'invoices' && (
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
                        <p className="text-sm font-medium text-dark-100">Estimate #{inv.id}</p>
                        <p className="text-xs text-dark-400">{inv.date}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-semibold text-accent-green">
                        {formatCurrency(inv.total)}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDownloadInvoice(inv.id)
                        }}
                        disabled={downloadingInvoiceId === inv.id}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-dark-400 hover:text-accent-cyan hover:bg-accent-cyan/10 transition-colors cursor-pointer border-0 bg-transparent"
                        title="Download PDF"
                      >
                        <Download size={14} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          setDeleteType('invoice')
                          setDeleteConfirm(inv)
                        }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-dark-400 hover:text-accent-rose hover:bg-accent-rose/10 transition-colors cursor-pointer border-0 bg-transparent"
                      >
                        <Trash2 size={14} />
                      </button>
                      {expandedInvoice === inv.id ? (
                        <ChevronUp size={16} className="text-dark-400" />
                      ) : (
                        <ChevronDown size={16} className="text-dark-400" />
                      )}
                    </div>
                  </div>

                  {/* Expanded Items */}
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
                      </table>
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
                      <p className="text-sm font-medium text-dark-100">
                        {formatCurrency(payment.amount)}
                      </p>
                      <p className="text-xs text-dark-400">
                        {payment.payment_date}
                        {payment.note && ` · ${payment.note}`}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setDeleteType('payment')
                      setDeleteConfirm(payment)
                    }}
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-dark-400 hover:text-accent-rose hover:bg-accent-rose/10 transition-colors cursor-pointer border-0 bg-transparent"
                  >
                    <Trash2 size={14} />
                  </button>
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
      <Modal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title="Record Payment"
      >
        <form onSubmit={handleAddPayment} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">
              Amount <span className="text-accent-rose">*</span>
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={paymentForm.amount}
              onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
              placeholder="Enter payment amount"
              className="input-field"
              autoFocus
              required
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
              className="input-field"
              required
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
            <button
              type="button"
              onClick={() => setPaymentModalOpen(false)}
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
        onClose={() => {
          setDeleteConfirm(null)
          setDeleteType(null)
        }}
        onConfirm={handleDelete}
        title={`Delete ${deleteType === 'invoice' ? 'Estimate' : 'Payment'}`}
        message={`Are you sure you want to delete this ${deleteType === 'invoice' ? 'estimate' : 'payment'}? This action cannot be undone.`}
      />
    </div>
  )
}
