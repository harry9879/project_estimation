export function normalizeWhatsAppPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '')

  if (!digits) return ''
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`

  return digits
}

export function openWhatsApp(phone, message) {
  const normalizedPhone = normalizeWhatsAppPhone(phone)

  if (!normalizedPhone) {
    window.alert('No phone number found for this customer. Please add a phone number first.')
    return false
  }

  const url = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message || '')}`
  window.open(url, '_blank', 'noopener,noreferrer')
  return true
}

export function handleWhatsAppPdfResult(result) {
  if (result?.sent) {
    window.alert('PDF sent on WhatsApp successfully.')
    return
  }

  if (result?.missingPhone) {
    window.alert(result.message || 'No phone number found for this customer.')
    return
  }

  if (result?.needsConfig) {
    window.alert(
      `${result.message}\n\nPDF created here:\n${result.filePath}\n\nWhatsApp chat will open now. Please attach this PDF manually, or configure the WhatsApp Business API for automatic sending.`
    )
    openWhatsApp(result.phone, result.caption || 'Please find the PDF attached.')
    return
  }

  window.alert(result?.message || 'Failed to send PDF on WhatsApp.')
}
