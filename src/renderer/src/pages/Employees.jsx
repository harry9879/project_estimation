import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  BriefcaseBusiness,
  CalendarDays,
  Download,
  Edit2,
  IndianRupee,
  Phone,
  Plus,
  Trash2,
  UserRound,
  Wallet
} from 'lucide-react'
import ConfirmDialog from '../components/ConfirmDialog'
import Modal from '../components/Modal'
import SearchBar from '../components/SearchBar'

export default function Employees() {
  const [employees, setEmployees] = useState([])
  const [payments, setPayments] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false)
  const [paymentModalOpen, setPaymentModalOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState(null)
  const [deleteEmployeeConfirm, setDeleteEmployeeConfirm] = useState(null)
  const [deletePaymentConfirm, setDeletePaymentConfirm] = useState(null)
  const [downloadingEmployeeId, setDownloadingEmployeeId] = useState(null)
  const [employeeForm, setEmployeeForm] = useState({ name: '', phone: '', role: '' })
  const [paymentForm, setPaymentForm] = useState({
    employee_id: '',
    amount: '',
    payment_date: new Date().toISOString().split('T')[0],
    note: ''
  })

  const loadData = useCallback(async () => {
    try {
      const [employeeData, paymentData] = await Promise.all([
        window.api.getEmployees(),
        window.api.getAllEmployeePayments()
      ])
      setEmployees(employeeData)
      setPayments(paymentData)
    } catch (err) {
      console.error('Failed to load employee data:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // Existing pages load IPC data on mount; keep this screen consistent with that pattern.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadData()
  }, [loadData])

  const filteredEmployees = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return employees

    return employees.filter(
      (employee) =>
        employee.name.toLowerCase().includes(term) ||
        (employee.phone && employee.phone.includes(term)) ||
        (employee.role && employee.role.toLowerCase().includes(term))
    )
  }, [employees, search])

  const filteredPayments = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return payments

    return payments.filter(
      (payment) =>
        payment.employee_name.toLowerCase().includes(term) ||
        (payment.employee_role && payment.employee_role.toLowerCase().includes(term)) ||
        (payment.note && payment.note.toLowerCase().includes(term))
    )
  }, [payments, search])

  const totalFilteredPayments = filteredPayments.reduce(
    (sum, payment) => sum + (payment.amount || 0),
    0
  )

  function formatCurrency(amount) {
    return (
      '₹' +
      Number(amount || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })
    )
  }

  function openAddEmployeeModal() {
    setEditingEmployee(null)
    setEmployeeForm({ name: '', phone: '', role: '' })
    setEmployeeModalOpen(true)
  }

  function openEditEmployeeModal(employee) {
    setEditingEmployee(employee)
    setEmployeeForm({
      name: employee.name,
      phone: employee.phone || '',
      role: employee.role || ''
    })
    setEmployeeModalOpen(true)
  }

  function openPaymentModal(employee) {
    setPaymentForm({
      employee_id: employee?.id || '',
      amount: '',
      payment_date: new Date().toISOString().split('T')[0],
      note: ''
    })
    setPaymentModalOpen(true)
  }

  async function handleEmployeeSubmit(e) {
    e.preventDefault()
    if (!employeeForm.name.trim()) return

    try {
      if (editingEmployee) {
        await window.api.updateEmployee({ id: editingEmployee.id, ...employeeForm })
      } else {
        await window.api.addEmployee(employeeForm)
      }
      setEmployeeModalOpen(false)
      loadData()
    } catch (err) {
      console.error('Failed to save employee:', err)
    }
  }

  async function handlePaymentSubmit(e) {
    e.preventDefault()
    if (!paymentForm.employee_id || !paymentForm.amount || Number(paymentForm.amount) <= 0) {
      return
    }

    try {
      await window.api.addEmployeePayment({
        employee_id: Number(paymentForm.employee_id),
        amount: Number(paymentForm.amount),
        payment_date: paymentForm.payment_date,
        note: paymentForm.note
      })
      setPaymentModalOpen(false)
      loadData()
    } catch (err) {
      console.error('Failed to record employee payment:', err)
    }
  }

  async function handleDeleteEmployee() {
    if (!deleteEmployeeConfirm) return

    try {
      await window.api.deleteEmployee(deleteEmployeeConfirm.id)
      setDeleteEmployeeConfirm(null)
      loadData()
    } catch (err) {
      console.error('Failed to delete employee:', err)
    }
  }

  async function handleDeletePayment() {
    if (!deletePaymentConfirm) return

    try {
      await window.api.deleteEmployeePayment(deletePaymentConfirm.id)
      setDeletePaymentConfirm(null)
      loadData()
    } catch (err) {
      console.error('Failed to delete employee payment:', err)
    }
  }

  async function handleDownloadStatement(employeeId) {
    try {
      setDownloadingEmployeeId(employeeId)
      await window.api.downloadEmployeeStatementPdf(employeeId)
    } catch (err) {
      console.error('Failed to download employee statement:', err)
    } finally {
      setDownloadingEmployeeId(null)
    }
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
      <div className="flex items-center justify-between mb-6 animate-fade-in">
        <div>
          <h1 className="text-2xl font-bold text-dark-50 mb-1">Employees</h1>
          <p className="text-sm text-dark-400">
            {employees.length} employees · {formatCurrency(totalFilteredPayments)} paid
          </p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => openPaymentModal()}
            className="btn-secondary"
            disabled={employees.length === 0}
          >
            <Wallet size={16} />
            Record Payment
          </button>
          <button onClick={openAddEmployeeModal} className="btn-primary">
            <Plus size={16} />
            Add Employee
          </button>
        </div>
      </div>

      <div className="mb-6 max-w-sm animate-fade-in" style={{ animationDelay: '50ms' }}>
        <SearchBar value={search} onChange={setSearch} placeholder="Search employees..." />
      </div>

      <div className="grid grid-cols-2 gap-6 mb-6">
        <div className="glass-card p-5 animate-fade-in" style={{ animationDelay: '100ms' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent-cyan/15 flex items-center justify-center">
              <UserRound size={18} className="text-accent-cyan" />
            </div>
            <div>
              <p className="text-2xl font-bold text-dark-50">{employees.length}</p>
              <p className="text-xs text-dark-400 font-medium">Total Employees</p>
            </div>
          </div>
        </div>
        <div className="glass-card p-5 animate-fade-in" style={{ animationDelay: '140ms' }}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accent-green/15 flex items-center justify-center">
              <IndianRupee size={18} className="text-accent-green" />
            </div>
            <div>
              <p className="text-2xl font-bold text-dark-50">
                {formatCurrency(totalFilteredPayments)}
              </p>
              <p className="text-xs text-dark-400 font-medium">Payments In View</p>
            </div>
          </div>
        </div>
      </div>

      {filteredEmployees.length > 0 ? (
        <div className="glass-card overflow-hidden animate-fade-in mb-6">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Phone</th>
                <th>Role</th>
                <th className="text-right">Total Paid</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map((employee) => (
                <tr key={employee.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-accent-cyan/15 flex items-center justify-center">
                        <UserRound size={14} className="text-accent-cyan" />
                      </div>
                      <span className="font-medium text-dark-50">{employee.name}</span>
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5 text-dark-300">
                      <Phone size={12} />
                      {employee.phone || '—'}
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5 text-dark-300">
                      <BriefcaseBusiness size={12} />
                      {employee.role || '—'}
                    </div>
                  </td>
                  <td className="text-right font-semibold text-accent-green">
                    {formatCurrency(employee.total_payments)}
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => openPaymentModal(employee)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-dark-300 hover:text-accent-green hover:bg-accent-green/10 transition-colors cursor-pointer border-0 bg-transparent"
                        title="Record Payment"
                      >
                        <Wallet size={15} />
                      </button>
                      <button
                        onClick={() => handleDownloadStatement(employee.id)}
                        disabled={downloadingEmployeeId === employee.id}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-dark-300 hover:text-accent-cyan hover:bg-accent-cyan/10 transition-colors cursor-pointer border-0 bg-transparent"
                        title="Download Account Statement"
                      >
                        <Download size={15} />
                      </button>
                      <button
                        onClick={() => openEditEmployeeModal(employee)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-dark-300 hover:text-accent-amber hover:bg-accent-amber/10 transition-colors cursor-pointer border-0 bg-transparent"
                        title="Edit"
                      >
                        <Edit2 size={15} />
                      </button>
                      <button
                        onClick={() => setDeleteEmployeeConfirm(employee)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-dark-300 hover:text-accent-rose hover:bg-accent-rose/10 transition-colors cursor-pointer border-0 bg-transparent"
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
        <div className="glass-card empty-state animate-fade-in mb-6">
          <UserRound size={48} />
          <h3 className="text-lg font-semibold text-dark-300 mt-2">No employees found</h3>
          <p className="text-sm text-dark-500">
            {search ? 'Try a different search term' : 'Add your first employee to get started'}
          </p>
        </div>
      )}

      <div className="flex items-center justify-between mb-4 animate-fade-in">
        <div>
          <h2 className="text-base font-semibold text-dark-100">Employee Payment History</h2>
          <p className="text-xs text-dark-400">{filteredPayments.length} payment entries</p>
        </div>
      </div>

      {filteredPayments.length > 0 ? (
        <div className="glass-card overflow-hidden animate-fade-in">
          <table className="data-table">
            <thead>
              <tr>
                <th>Employee</th>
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
                        <UserRound size={12} className="text-accent-blue" />
                      </div>
                      <div>
                        <p className="font-medium text-dark-50">{payment.employee_name}</p>
                        <p className="text-xs text-dark-400">
                          {payment.employee_role || 'No role'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5 text-dark-300">
                      <CalendarDays size={12} />
                      {payment.payment_date}
                    </div>
                  </td>
                  <td className="text-dark-400">{payment.note || '—'}</td>
                  <td className="text-right font-semibold text-accent-green">
                    {formatCurrency(payment.amount)}
                  </td>
                  <td>
                    <div className="flex justify-end">
                      <button
                        onClick={() => setDeletePaymentConfirm(payment)}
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
          <Wallet size={48} />
          <h3 className="text-lg font-semibold text-dark-300 mt-2">No employee payments</h3>
          <p className="text-sm text-dark-500">
            {search ? 'Try a different search term' : 'Record a payment to build history'}
          </p>
        </div>
      )}

      <Modal
        isOpen={employeeModalOpen}
        onClose={() => setEmployeeModalOpen(false)}
        title={editingEmployee ? 'Edit Employee' : 'Add Employee'}
      >
        <form onSubmit={handleEmployeeSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">
              Employee Name <span className="text-accent-rose">*</span>
            </label>
            <input
              type="text"
              value={employeeForm.name}
              onChange={(e) => setEmployeeForm({ ...employeeForm, name: e.target.value })}
              placeholder="Enter employee name"
              className="input-field"
              autoFocus
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">Phone</label>
            <input
              type="text"
              value={employeeForm.phone}
              onChange={(e) => setEmployeeForm({ ...employeeForm, phone: e.target.value })}
              placeholder="Enter phone number"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">Role</label>
            <input
              type="text"
              value={employeeForm.role}
              onChange={(e) => setEmployeeForm({ ...employeeForm, role: e.target.value })}
              placeholder="Sales, cashier, delivery..."
              className="input-field"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEmployeeModalOpen(false)}
              className="btn-secondary flex-1 justify-center"
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary flex-1 justify-center">
              {editingEmployee ? 'Update' : 'Add Employee'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        title="Record Employee Payment"
      >
        <form onSubmit={handlePaymentSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-dark-200 mb-1.5">
              Employee <span className="text-accent-rose">*</span>
            </label>
            <select
              value={paymentForm.employee_id}
              onChange={(e) => setPaymentForm({ ...paymentForm, employee_id: e.target.value })}
              className="input-field"
              required
            >
              <option value="">Select employee</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.name}
                </option>
              ))}
            </select>
          </div>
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
              placeholder="Salary, advance, bonus..."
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

      <ConfirmDialog
        isOpen={!!deleteEmployeeConfirm}
        onClose={() => setDeleteEmployeeConfirm(null)}
        onConfirm={handleDeleteEmployee}
        title="Delete Employee"
        message={`Are you sure you want to delete "${deleteEmployeeConfirm?.name}"? This will also delete all payment history for this employee.`}
      />

      <ConfirmDialog
        isOpen={!!deletePaymentConfirm}
        onClose={() => setDeletePaymentConfirm(null)}
        onConfirm={handleDeletePayment}
        title="Delete Employee Payment"
        message="Are you sure you want to delete this employee payment? This action cannot be undone."
      />
    </div>
  )
}
