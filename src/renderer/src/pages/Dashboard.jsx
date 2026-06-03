import { useState, useEffect } from 'react'
import {
  Users,
  FileText,
  IndianRupee,
  TrendingUp,
  ArrowRight,
  Clock
} from 'lucide-react'
import StatsCard from '../components/StatsCard'

export default function Dashboard({ onNavigate }) {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadStats()
  }, [])

  async function loadStats() {
    try {
      const data = await window.api.getDashboardStats()
      setStats(data)
    } catch (err) {
      console.error('Failed to load dashboard stats:', err)
    } finally {
      setLoading(false)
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
      <div className="mb-8 animate-fade-in">
        <h1 className="text-2xl font-bold text-dark-50 mb-1">Dashboard</h1>
        <p className="text-sm text-dark-400">Overview of your shop performance</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-4 gap-5 mb-8">
        <StatsCard
          icon={Users}
          label="Total Customers"
          value={stats?.totalCustomers || 0}
          color="cyan"
          delay={50}
        />
        <StatsCard
          icon={FileText}
          label="Total Estimates"
          value={stats?.totalInvoices || 0}
          color="purple"
          delay={100}
        />
        <StatsCard
          icon={IndianRupee}
          label="Total Revenue"
          value={formatCurrency(stats?.totalRevenue)}
          color="green"
          delay={150}
        />
        <StatsCard
          icon={TrendingUp}
          label="Outstanding Dues"
          value={formatCurrency(stats?.totalDues)}
          color={stats?.totalDues > 0 ? 'rose' : 'green'}
          delay={200}
        />
      </div>

      {/* Two Column Section */}
      <div className="grid grid-cols-2 gap-6">
        {/* Recent Invoices */}
        <div className="glass-card p-5 opacity-0 animate-slide-in-up" style={{ animationDelay: '250ms', animationFillMode: 'forwards' }}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-dark-100 flex items-center gap-2">
              <Clock size={16} className="text-accent-purple" />
              Recent Estimates
            </h2>
            <button
              onClick={() => onNavigate('invoices')}
              className="text-xs text-accent-cyan hover:text-accent-cyan/80 flex items-center gap-1 cursor-pointer bg-transparent border-0 font-medium"
            >
              View all <ArrowRight size={12} />
            </button>
          </div>

          {stats?.recentInvoices?.length > 0 ? (
            <div className="space-y-2">
              {stats.recentInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between py-2.5 px-3 rounded-lg hover:bg-dark-700/40 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-dark-100">
                      {inv.customer_name}
                    </p>
                    <p className="text-xs text-dark-400">{inv.date}</p>
                  </div>
                  <span className="text-sm font-semibold text-accent-green">
                    {formatCurrency(inv.total)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state py-10">
              <FileText size={32} />
              <p className="text-sm">No estimates yet</p>
            </div>
          )}
        </div>

        {/* Top Customers */}
        <div className="glass-card p-5 opacity-0 animate-slide-in-up" style={{ animationDelay: '300ms', animationFillMode: 'forwards' }}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-dark-100 flex items-center gap-2">
              <Users size={16} className="text-accent-cyan" />
              Top Customers
            </h2>
            <button
              onClick={() => onNavigate('customers')}
              className="text-xs text-accent-cyan hover:text-accent-cyan/80 flex items-center gap-1 cursor-pointer bg-transparent border-0 font-medium"
            >
              View all <ArrowRight size={12} />
            </button>
          </div>

          {stats?.topCustomers?.length > 0 ? (
            <div className="space-y-2">
              {stats.topCustomers.map((cust, index) => (
                <div
                  key={cust.id}
                  className="flex items-center justify-between py-2.5 px-3 rounded-lg hover:bg-dark-700/40 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-accent-cyan/20 to-accent-purple/20 flex items-center justify-center text-xs font-bold text-accent-cyan">
                      {index + 1}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-dark-100">{cust.name}</p>
                      <p className="text-xs text-dark-400">{cust.phone || 'No phone'}</p>
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-dark-200">
                    {formatCurrency(cust.total_purchases)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state py-10">
              <Users size={32} />
              <p className="text-sm">No customers yet</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
