import { readFile } from 'fs/promises'

function normalizeWhatsAppPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '')

  if (!digits) return ''
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`

  return digits
}

function getWhatsAppConfig() {
  return {
    accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
    graphVersion: process.env.WHATSAPP_GRAPH_VERSION || 'v24.0'
  }
}

async function parseMetaResponse(response) {
  const text = await response.text()

  try {
    return JSON.parse(text)
  } catch {
    return { error: { message: text || response.statusText } }
  }
}

export async function sendWhatsAppDocument({ phone, filePath, filename, caption }) {
  const to = normalizeWhatsAppPhone(phone)
  const { accessToken, phoneNumberId, graphVersion } = getWhatsAppConfig()

  if (!to) {
    return {
      sent: false,
      missingPhone: true,
      message: 'No phone number found for this customer.'
    }
  }

  if (!accessToken || !phoneNumberId) {
    return {
      sent: false,
      needsConfig: true,
      phone: to,
      filePath,
      filename,
      caption,
      message:
        'WhatsApp Business API is not configured. Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID to send PDFs automatically.'
    }
  }

  const baseUrl = `https://graph.facebook.com/${graphVersion}/${phoneNumberId}`
  const fileBuffer = await readFile(filePath)
  const formData = new FormData()

  formData.append('messaging_product', 'whatsapp')
  formData.append('type', 'application/pdf')
  formData.append('file', new Blob([fileBuffer], { type: 'application/pdf' }), filename)

  const uploadResponse = await fetch(`${baseUrl}/media`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: formData
  })
  const uploadData = await parseMetaResponse(uploadResponse)

  if (!uploadResponse.ok || !uploadData.id) {
    return {
      sent: false,
      phone: to,
      filePath,
      filename,
      caption,
      message: uploadData?.error?.message || 'Failed to upload PDF to WhatsApp.'
    }
  }

  const messageResponse = await fetch(`${baseUrl}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to,
      type: 'document',
      document: {
        id: uploadData.id,
        filename,
        caption
      }
    })
  })
  const messageData = await parseMetaResponse(messageResponse)

  if (!messageResponse.ok) {
    return {
      sent: false,
      phone: to,
      filePath,
      filename,
      caption,
      message: messageData?.error?.message || 'Failed to send PDF on WhatsApp.'
    }
  }

  return {
    sent: true,
    phone: to,
    filePath,
    filename,
    caption,
    response: messageData
  }
}
