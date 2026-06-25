import { app, BrowserWindow, dialog, shell } from 'electron'
import { writeFile } from 'fs/promises'
import { basename, join } from 'path'
import { getPaymentById, getCustomerById } from './database'

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function formatCurrency(amount) {
  return `&#8377;${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`
}

function safeFileName(value) {
  const cleaned = Array.from(String(value || 'payment-receipt'))
    .map((char) => (char.charCodeAt(0) < 32 ? '-' : char))
    .join('')
    .replace(/[<>:"/\\|?*]/g, '-')

  return basename(cleaned)
}

function numberToWords(num) {
  if (num === 0) return 'Zero'
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

  function convert(n) {
    if (n < 20) return ones[n]
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '')
    if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' and ' + convert(n % 100) : '')
    if (n < 100000) return convert(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + convert(n % 1000) : '')
    if (n < 10000000) return convert(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + convert(n % 100000) : '')
    return convert(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + convert(n % 10000000) : '')
  }

  const intPart = Math.floor(Math.abs(num))
  const decPart = Math.round((Math.abs(num) - intPart) * 100)
  let result = convert(intPart) + ' Rupees'
  if (decPart > 0) {
    result += ' and ' + convert(decPart) + ' Paise'
  }
  result += ' Only'
  return result
}

function createPaymentReceiptHtml(payment, customer) {
  const dueAmount = (customer.total_purchases || 0) - (customer.total_payments || 0)

  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Payment Receipt #${escapeHtml(String(payment.id))}</title>
        <style>
          @page {
            size: A4;
            margin: 12mm;
          }

          * {
            box-sizing: border-box;
          }

          body {
            margin: 0;
            color: #111827;
            background: #ffffff;
            font-family: Arial, Helvetica, sans-serif;
            font-size: 13px;
            line-height: 1.5;
          }

          .receipt {
            width: 100%;
            max-width: 700px;
            margin: 0 auto;
          }

          .header {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 20px;
            padding-bottom: 16px;
            border-bottom: 2px solid #111827;
          }

          .brand {
            font-size: 20px;
            font-weight: 800;
          }

          .muted {
            color: #6b7280;
            font-size: 12px;
          }

          .receipt-title {
            text-align: right;
          }

          .receipt-title h1 {
            margin: 0 0 4px;
            font-size: 24px;
            line-height: 1;
            color: #059669;
          }

          .meta {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
            margin: 20px 0;
          }

          .box {
            padding: 14px;
            border: 1px solid #e5e7eb;
            border-radius: 8px;
          }

          .label {
            margin: 0 0 6px;
            color: #6b7280;
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
          }

          .customer-name {
            margin: 0 0 2px;
            font-size: 16px;
            font-weight: 800;
          }

          /* ── Amount highlight ── */
          .amount-section {
            margin: 24px 0;
            padding: 20px;
            background: #f0fdf4;
            border: 1px solid #bbf7d0;
            border-radius: 10px;
            text-align: center;
          }

          .amount-label {
            font-size: 11px;
            font-weight: 700;
            text-transform: uppercase;
            color: #065f46;
            margin-bottom: 6px;
          }

          .amount-value {
            font-size: 32px;
            font-weight: 800;
            color: #059669;
            margin: 0;
          }

          .amount-words {
            font-size: 11px;
            color: #065f46;
            margin-top: 8px;
            font-style: italic;
          }

          /* ── Details table ── */
          table {
            width: 100%;
            border-collapse: collapse;
            margin: 20px 0;
          }

          th {
            padding: 8px 12px;
            color: #374151;
            background: #f3f4f6;
            border-bottom: 1px solid #d1d5db;
            font-size: 10px;
            text-align: left;
            text-transform: uppercase;
          }

          td {
            padding: 10px 12px;
            border-bottom: 1px solid #e5e7eb;
            vertical-align: top;
          }

          .num {
            text-align: right;
            white-space: nowrap;
          }

          .detail-label {
            color: #6b7280;
            font-weight: 600;
            width: 160px;
          }

          .detail-value {
            font-weight: 500;
            color: #111827;
          }

          /* ── Balance section ── */
          .balance-section {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr;
            gap: 12px;
            margin: 20px 0;
          }

          .balance-card {
            padding: 12px;
            border: 1px solid #e5e7eb;
            border-radius: 8px;
            text-align: center;
          }

          .balance-card .b-label {
            font-size: 9px;
            font-weight: 700;
            text-transform: uppercase;
            color: #6b7280;
            margin-bottom: 4px;
          }

          .balance-card .b-value {
            font-size: 15px;
            font-weight: 800;
          }

          .green { color: #059669; }
          .blue  { color: #2563eb; }
          .rose  { color: #e11d48; }

          /* ── Footer ── */
          .footer {
            margin-top: 30px;
            padding-top: 12px;
            color: #6b7280;
            border-top: 1px solid #e5e7eb;
            font-size: 11px;
            text-align: center;
          }

          .signature-section {
            display: flex;
            justify-content: space-between;
            margin-top: 50px;
            padding-top: 10px;
          }

          .signature-box {
            text-align: center;
            width: 200px;
          }

          .signature-line {
            border-top: 1px solid #9ca3af;
            padding-top: 6px;
            font-size: 11px;
            color: #6b7280;
          }
        </style>
      </head>
      <body>
        <main class="receipt" style="text-align: center; padding: 40px 20px;">
          <h1 style="color: #059669; font-size: 28px; margin-bottom: 30px;">Payment Receipt</h1>
          
          <div style="margin-bottom: 20px;">
            <div style="font-size: 14px; color: #6b7280; text-transform: uppercase; font-weight: 700;">Amount Received</div>
            <div style="font-size: 36px; font-weight: 800; color: #111827; margin: 10px 0;">${formatCurrency(payment.amount)}</div>
            <div style="font-size: 12px; color: #059669; font-style: italic;">${escapeHtml(numberToWords(payment.amount))}</div>
          </div>

          <div style="margin: 30px auto; max-width: 300px; border-top: 1px solid #e5e7eb; padding-top: 20px; font-size: 14px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
              <span style="color: #6b7280; font-weight: 600;">Date</span>
              <span style="font-weight: 700;">${escapeHtml(payment.payment_date)}</span>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #6b7280; font-weight: 600;">Customer</span>
              <span style="font-weight: 700;">${escapeHtml(payment.customer_name)}</span>
            </div>
          </div>
        </main>
      </body>
    </html>
  `
}

function getPaymentReceiptData(paymentId) {
  const payment = getPaymentById(paymentId)

  if (!payment) {
    throw new Error('Payment not found')
  }

  const customer = getCustomerById(payment.customer_id)

  return { payment, customer }
}

async function writePaymentReceiptPdf(payment, customer, filePath) {
  const pdfWindow = new BrowserWindow({
    show: false,
    webPreferences: {
      offscreen: true,
      sandbox: true
    }
  })

  try {
    const html = createPaymentReceiptHtml(payment, customer)
    await pdfWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)

    const pdf = await pdfWindow.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: {
        marginType: 'default'
      }
    })

    await writeFile(filePath, pdf)
    return filePath
  } finally {
    if (!pdfWindow.isDestroyed()) {
      pdfWindow.close()
    }
  }
}

export async function createPaymentReceiptPdfFile(paymentId, filePath) {
  const { payment, customer } = getPaymentReceiptData(paymentId)

  const targetPath =
    filePath ||
    join(
      app.getPath('temp'),
      safeFileName(`payment-receipt-${payment.id}-${payment.customer_name}.pdf`)
    )

  await writePaymentReceiptPdf(payment, customer, targetPath)

  return {
    filePath: targetPath,
    filename: safeFileName(`payment-receipt-${payment.id}-${payment.customer_name}.pdf`),
    phone: payment.customer_phone,
    caption: `Payment receipt #${payment.id} for ${payment.customer_name}`
  }
}

export async function downloadPaymentReceiptPdf(paymentId, parentWindow) {
  const { payment, customer } = getPaymentReceiptData(paymentId)

  const defaultPath = join(
    process.env.USERPROFILE || process.env.HOME || '',
    'Downloads',
    safeFileName(`payment-receipt-${payment.id}-${payment.customer_name}.pdf`)
  )

  const { canceled, filePath } = await dialog.showSaveDialog(parentWindow, {
    title: `Save Payment Receipt #${payment.id}`,
    defaultPath,
    filters: [{ name: 'PDF Documents', extensions: ['pdf'] }]
  })

  if (canceled || !filePath) {
    return { canceled: true }
  }

  await writePaymentReceiptPdf(payment, customer, filePath)
  await shell.openPath(filePath)
  return { canceled: false, filePath }
}
