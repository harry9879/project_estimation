import { X } from 'lucide-react'

export default function Modal({ isOpen, onClose, title, children, wide }) {
  if (!isOpen) return null

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        style={wide ? { maxWidth: '960px', width: 'min(92vw, 960px)' } : {}}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-dark-50">{title}</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center
              text-dark-400 hover:text-dark-100 hover:bg-dark-600/50
              transition-colors cursor-pointer border-0 bg-transparent"
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
