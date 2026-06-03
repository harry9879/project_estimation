import { useState } from 'react'
import Sidebar from './components/Sidebar'
import Dashboard from './pages/Dashboard'
import Customers from './pages/Customers'
import CustomerDetail from './pages/CustomerDetail'
import Employees from './pages/Employees'
import Invoices from './pages/Invoices'
import Payments from './pages/Payments'

export default function App() {
  const [activePage, setActivePage] = useState('dashboard')
  const [selectedCustomerId, setSelectedCustomerId] = useState(null)

  function handleNavigate(page) {
    setActivePage(page)
    setSelectedCustomerId(null)
  }

  function handleViewCustomer(customerId) {
    setSelectedCustomerId(customerId)
    setActivePage('customerDetail')
  }

  function handleBackFromDetail() {
    setSelectedCustomerId(null)
    setActivePage('customers')
  }

  function renderPage() {
    switch (activePage) {
      case 'dashboard':
        return <Dashboard onNavigate={handleNavigate} />
      case 'customers':
        return <Customers onViewCustomer={handleViewCustomer} />
      case 'customerDetail':
        return <CustomerDetail customerId={selectedCustomerId} onBack={handleBackFromDetail} />
      case 'invoices':
        return <Invoices />
      case 'payments':
        return <Payments />
      case 'employees':
        return <Employees />
      default:
        return <Dashboard onNavigate={handleNavigate} />
    }
  }

  return (
    <div className="flex h-full bg-dark-900">
      <Sidebar
        activePage={activePage === 'customerDetail' ? 'customers' : activePage}
        onNavigate={handleNavigate}
      />
      <main className="flex-1 overflow-hidden">{renderPage()}</main>
    </div>
  )
}
