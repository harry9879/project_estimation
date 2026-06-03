import { useState, useEffect } from 'react'
import { UserPlus, Phone, Edit2, Trash2, Eye, User } from 'lucide-react'
import SearchBar from '../components/SearchBar'
import Modal from '../components/Modal'
import ConfirmDialog from '../components/ConfirmDialog'

export default function Customers({ onViewCustomer }) {
  const [customers, setCustomers] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [formData, setFormData] = useState({ name: '', phone: '' })

  useEffect(() => {
    loadCustomers()
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      if (search.trim()) {
        searchCustomers()
      } else {
        loadCustomers()
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  async function loadCustomers() {
    try {
      const data = await window.api.getCustomers()
      setCustomers(data)
    } catch (err) {
      console.error('Failed to load customers:', err)
    } finally {
      setLoading(false)
    }
  }

  async function searchCustomers() {
    try {
      const data = await window.api.searchCustomers(search)
      setCustomers(data)
    } catch (err) {
      console.error('Search failed:', err)
    }
  }

  function openAddModal() {
    setEditingCustomer(null)
    setFormData({ name: '', phone: '' })
    setModalOpen(true)
  }

  function openEditModal(customer) {
    setEditingCustomer(customer)
    setFormData({ name: customer.name, phone: customer.phone || '' })
    setModalOpen(true)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!formData.name.trim()) return

    try {
      if (editingCustomer) {
        await window.api.updateCustomer({ id: editingCustomer.id, ...formData })
      } else {
        await window.api.addCustomer(formData)
      }
      setModalOpen(false)
      setFormData({ name: '', phone: '' })
      loadCustomers()
    } catch (err) {
      console.error('Failed to save customer:', err)
    }
  }

  async function handleDelete() {
    if (!deleteConfirm) return
    try {
      await window.api.deleteCustomer(deleteConfirm.id)
      setDeleteConfirm(null)
      loadCustomers()
    } catch (err) {
      console.error('Failed to delete customer:', err)
    }
  }

  function formatCurrency(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
  }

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
          <h1 className="text-2xl font-bold text-dark-50 mb-1">Customers</h1>
          <p className="text-sm text-dark-400">{customers.length} total customers</p>
        </div>
        <button onClick={openAddModal} className="btn-primary">
          <UserPlus size={16} />
          Add Customer
        </button>
      </div>

      {/* Search */}
      <div className="mb-6 max-w-sm animate-fade-in" style={{ animationDelay: '50ms' }}>
        <SearchBar
          value={search}
          onChange={setSearch}
          placeholder="Search by name or phone..."
        />
      </div>

      {/* Customer List */}
      {customers.length > 0 ? (
        <div className="glass-card overflow-hidden animate-fade-in" style={{ animationDelay: '100ms' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Total Purchases</th>
                <th>Total Paid</th>
                <th>Due Amount</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((customer) => {
                const due = (customer.total_purchases || 0) - (customer.total_payments || 0)
                return (
                  <tr key={customer.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-accent-cyan/20 to-accent-purple/20 flex items-center justify-center">
                          <User size={14} className="text-accent-cyan" />
                        </div>
                        <span className="font-medium text-dark-50">{customer.name}</span>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-1.5 text-dark-300">
                        <Phone size={12} />
                        {customer.phone || '—'}
                      </div>
                    </td>
                    <td className="text-accent-green font-medium">
                      {formatCurrency(customer.total_purchases)}
                    </td>
                    <td className="text-accent-blue font-medium">
                      {formatCurrency(customer.total_payments)}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          due > 0 ? 'badge-danger' : due < 0 ? 'badge-warning' : 'badge-success'
                        }`}
                      >
                        {formatCurrency(due)}
                      </span>
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => onViewCustomer(customer.id)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-dark-300 hover:text-accent-cyan hover:bg-accent-cyan/10 transition-colors cursor-pointer border-0 bg-transparent"
                          title="View Details"
                        >
                          <Eye size={15} />
                        </button>
                        <button
                          onClick={() => openEditModal(customer)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-dark-300 hover:text-accent-amber hover:bg-accent-amber/10 transition-colors cursor-pointer border-0 bg-transparent"
                          title="Edit"
                        >
                          <Edit2 size={15} />
                        </button>
                        <button
                          onClick={() => setDeleteConfirm(customer)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-dark-300 hover:text-accent-rose hover:bg-accent-rose/10 transition-colors cursor-pointer border-0 bg-transparent"
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="glass-card empty-state animate-fade-in">
          <User size={48} />
          <h3 className="text-lg font-semibold text-dark-300 mt-2">No customers found</h3>
          <p className="text-sm text-dark-500">
            {search ? 'Try a different search term' : 'Add your first customer to get started'}
          </p>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCustomer ? 'Edit Customer' : 'Add New Customer'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">
              Customer Name <span className="text-accent-rose">*</span>
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Enter customer name"
              className="input-field"
              autoFocus
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">
              Phone Number
            </label>
            <input
              type="text"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="Enter phone number"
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
              {editingCustomer ? 'Update' : 'Add Customer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleDelete}
        title="Delete Customer"
        message={`Are you sure you want to delete "${deleteConfirm?.name}"? This will also delete all invoices and payments for this customer.`}
      />
    </div>
  )
}
