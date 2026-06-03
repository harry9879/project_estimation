import { AlertTriangle } from 'lucide-react'

export default function ConfirmDialog({ isOpen, onClose, onConfirm, title, message }) {
  if (!isOpen) return null

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        style={{ maxWidth: '400px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-full bg-accent-rose/15 flex items-center justify-center mb-4">
            <AlertTriangle size={24} className="text-accent-rose" />
          </div>
          <h3 className="text-lg font-bold text-dark-50 mb-2">{title}</h3>
          <p className="text-sm text-dark-300 mb-6">{message}</p>
          <div className="flex gap-3 w-full">
            <button onClick={onClose} className="btn-secondary flex-1 justify-center">
              Cancel
            </button>
            <button onClick={onConfirm} className="btn-danger flex-1 justify-center">
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
