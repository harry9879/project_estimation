export default function StatsCard({ icon: Icon, label, value, color, delay = 0 }) {
  const colorMap = {
    cyan: {
      bg: 'from-accent-cyan/20 to-accent-cyan/5',
      icon: 'text-accent-cyan',
      border: 'border-accent-cyan/20'
    },
    purple: {
      bg: 'from-accent-purple/20 to-accent-purple/5',
      icon: 'text-accent-purple',
      border: 'border-accent-purple/20'
    },
    green: {
      bg: 'from-accent-green/20 to-accent-green/5',
      icon: 'text-accent-green',
      border: 'border-accent-green/20'
    },
    amber: {
      bg: 'from-accent-amber/20 to-accent-amber/5',
      icon: 'text-accent-amber',
      border: 'border-accent-amber/20'
    },
    rose: {
      bg: 'from-accent-rose/20 to-accent-rose/5',
      icon: 'text-accent-rose',
      border: 'border-accent-rose/20'
    },
    blue: {
      bg: 'from-accent-blue/20 to-accent-blue/5',
      icon: 'text-accent-blue',
      border: 'border-accent-blue/20'
    }
  }

  const c = colorMap[color] || colorMap.cyan

  return (
    <div
      className={`glass-card glass-card-hover p-5 opacity-0 animate-slide-in-up`}
      style={{ animationDelay: `${delay}ms`, animationFillMode: 'forwards' }}
    >
      <div className="flex items-start justify-between mb-3">
        <div
          className={`w-10 h-10 rounded-xl bg-gradient-to-br ${c.bg} ${c.border} border
            flex items-center justify-center`}
        >
          <Icon size={18} className={c.icon} />
        </div>
      </div>
      <p className="text-2xl font-bold text-dark-50 mb-1">{value}</p>
      <p className="text-xs text-dark-400 font-medium">{label}</p>
    </div>
  )
}
