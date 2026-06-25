import { LayoutDashboard, Users, FileText, CreditCard, Store, Upload, Download } from 'lucide-react'
import { useState } from 'react'

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'invoices', label: 'Estimates', icon: FileText },
  { id: 'payments', label: 'Payments', icon: CreditCard }
]

export default function Sidebar({ activePage, onNavigate }) {
  const [exporting, setExporting] = useState(false)
  const [importing, setImporting] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')

  function showStatus(msg, isError = false) {
    setStatusMsg(msg)
    setTimeout(() => setStatusMsg(''), 3000)
  }

  async function handleExport() {
    try {
      setExporting(true)
      const result = await window.api.exportData()
      if (result?.canceled) return
      showStatus('✓ Data exported successfully')
    } catch (err) {
      console.error('Export failed:', err)
      showStatus('✗ Export failed', true)
    } finally {
      setExporting(false)
    }
  }

  async function handleImport() {
    try {
      setImporting(true)
      const result = await window.api.importData()
      if (result?.canceled) return
      showStatus('✓ Data imported! Reloading...')
      setTimeout(() => window.location.reload(), 1000)
    } catch (err) {
      console.error('Import failed:', err)
      showStatus('✗ Import failed — invalid file?', true)
    } finally {
      setImporting(false)
    }
  }

  return (
    <aside className="w-[240px] h-full flex flex-col border-r border-black/8 bg-white/95" style={{ boxShadow: '1px 0 0 rgba(0,0,0,0.06)' }}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-6 border-b border-black/8">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-cyan to-accent-purple flex items-center justify-center">
          <Store size={20} className="text-white" />
        </div>
        <div>
          <h1 className="text-base font-bold text-dark-50 leading-tight">Dhiman Electrical</h1>
          <p className="text-[11px] text-dark-400 font-medium">Patiala</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = activePage === item.id
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`
                w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
                transition-all duration-200 cursor-pointer border-0 outline-none
                ${
                  isActive
                    ? 'bg-gradient-to-r from-accent-cyan/12 to-accent-purple/8 text-accent-cyan shadow-sm'
                    : 'text-dark-300 hover:text-dark-100 hover:bg-dark-600/40'
                }
              `}
            >
              <Icon size={18} className={isActive ? 'text-accent-cyan' : ''} />
              <span>{item.label}</span>
              {isActive && (
                <div className="ml-auto w-1.5 h-1.5 rounded-full bg-accent-cyan animate-pulse" />
              )}
            </button>
          )
        })}
      </nav>

      {/* Export / Import */}
      <div className="px-3 pb-3 space-y-1.5 border-t border-black/8 pt-3">
        {statusMsg && (
          <p
            className="text-[11px] text-center px-2 py-1 rounded-lg mb-1"
            style={{
              color: statusMsg.startsWith('✓') ? '#34d399' : '#f87171',
              background: statusMsg.startsWith('✓')
                ? 'rgba(52,211,153,0.1)'
                : 'rgba(248,113,113,0.1)'
            }}
          >
            {statusMsg}
          </p>
        )}
        <button
          onClick={handleExport}
          disabled={exporting}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-dark-300 hover:text-accent-cyan hover:bg-accent-cyan/8 transition-all duration-200 cursor-pointer border-0 bg-transparent outline-none disabled:opacity-50"
        >
          <Download size={16} />
          <span>{exporting ? 'Exporting...' : 'Export Data'}</span>
        </button>
        <button
          onClick={handleImport}
          disabled={importing}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-dark-300 hover:text-accent-purple hover:bg-accent-purple/8 transition-all duration-200 cursor-pointer border-0 bg-transparent outline-none disabled:opacity-50"
        >
          <Upload size={16} />
          <span>{importing ? 'Importing...' : 'Import Data'}</span>
        </button>
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-black/8">
        <p className="text-[11px] text-dark-500 text-center">Dhiman Electrical Patiala</p>
      </div>
    </aside>
  )
}
