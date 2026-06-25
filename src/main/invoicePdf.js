import { app, BrowserWindow, dialog, shell } from 'electron'
import { writeFile, unlink } from 'fs/promises'
import { basename, join } from 'path'
import { getInvoiceDetails } from './database'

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

function formatNumber(value) {
  return Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2
  })
}

function safeFileName(value) {
  const cleaned = Array.from(String(value || 'invoice'))
    .map((char) => (char.charCodeAt(0) < 32 ? '-' : char))
    .join('')
    .replace(/[<>:"/\\|?*]/g, '-')

  return basename(cleaned)
}

function createInvoiceHtml(invoice) {
  const items = invoice.items || []

  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Estimate #${escapeHtml(invoice.id)}</title>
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
            font-size: 11px;
            line-height: 1.3;
          }

          .invoice {
            width: 100%;
          }

          .header {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 20px;
            padding-bottom: 12px;
            border-bottom: 2px solid #111827;
          }

          .brand {
            font-size: 18px;
            font-weight: 800;
            letter-spacing: 0;
          }

          .muted {
            color: #6b7280;
          }

          .invoice-title {
            text-align: right;
          }

          .invoice-title h1 {
            margin: 0 0 4px;
            font-size: 22px;
            line-height: 1;
          }

          .meta {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 14px;
            margin: 14px 0;
          }

          .box {
            min-height: 70px;
            padding: 10px;
            border: 1px solid #e5e7eb;
            border-radius: 6px;
          }

          .label {
            margin: 0 0 4px;
            color: #6b7280;
            font-size: 9px;
            font-weight: 700;
            text-transform: uppercase;
          }

          .customer-name {
            margin: 0 0 2px;
            font-size: 14px;
            font-weight: 800;
          }

          table {
            width: 100%;
            border-collapse: collapse;
          }

          th {
            padding: 5px 6px;
            color: #374151;
            background: #f3f4f6;
            border-bottom: 1px solid #d1d5db;
            font-size: 9px;
            text-align: left;
            text-transform: uppercase;
          }

          td {
            padding: 4px 6px;
            border-bottom: 1px solid #e5e7eb;
            vertical-align: top;
          }

          .num {
            text-align: right;
            white-space: nowrap;
          }

          .total-row td {
            padding-top: 10px;
            border-bottom: 0;
            font-size: 13px;
            font-weight: 800;
          }

          .sno {
            text-align: center;
            color: #6b7280;
            width: 36px;
          }

          .total-label {
            text-align: right;
          }

          .footer {
            margin-top: 16px;
            padding-top: 8px;
            color: #6b7280;
            border-top: 1px solid #e5e7eb;
            font-size: 10px;
            text-align: center;
          }
          .note-box {
            margin-top: 14px;
            padding: 8px 12px;
            border-left: 3px solid #374151;
            background: #f9fafb;
            border-radius: 0 4px 4px 0;
          }

          .note-box .label {
            margin-bottom: 3px;
          }

          .note-text {
            margin: 0;
            font-size: 11px;
            color: #374151;
            white-space: pre-wrap;
          }
        </style>
      </head>
      <body>
        <main class="invoice">
          <section class="header">
            <div>
              <div class="brand">ROUGH ESTIMATE</div>
              <div class="muted">Electrical Store</div>
            </div>
            <div class="invoice-title">
              <h1>Estimate</h1>
              <div><strong>#${escapeHtml(invoice.id)}</strong></div>
              <div class="muted">Date: ${escapeHtml(invoice.date)}</div>
            </div>
          </section>

          <section class="meta">
            <div class="box">
              <p class="label">Bill To</p>
              <p class="customer-name">${escapeHtml(invoice.customer_name)}</p>
              <div class="muted">${escapeHtml(invoice.customer_phone || 'No phone number')}</div>
            </div>
            <div class="box">
              <p class="label">Estimate Summary</p>
              <div>Estimate ID: <strong>#${escapeHtml(invoice.id)}</strong></div>
              <div>Date: <strong>${escapeHtml(invoice.date)}</strong></div>
              <div>Total Items: <strong>${items.length}</strong></div>
            </div>
          </section>

          <table>
            <thead>
              <tr>
                <th class="sno">S.No.</th>
                <th style="width: 44%">Item</th>
                <th class="num">Qty</th>
                <th class="num">Rate</th>
                <th class="num">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .map(
                  (item, index) => `
                    <tr>
                      <td class="sno">${index + 1}</td>
                      <td>${escapeHtml(item.item_name)}</td>
                      <td class="num">${formatNumber(item.qty)}</td>
                      <td class="num">${formatCurrency(item.rate)}</td>
                      <td class="num">${formatCurrency(item.amount)}</td>
                    </tr>
                  `
                )
                .join('')}
              <tr class="total-row">
                <td colspan="4" class="total-label">Total</td>
                <td class="num">${formatCurrency(invoice.total)}</td>
              </tr>
            </tbody>
          </table>

          ${invoice.note ? `
          <div class="note-box">
            <p class="label">Note</p>
            <p class="note-text">${escapeHtml(invoice.note)}</p>
          </div>
          ` : ''}

          <div class="footer">Thank you for your business.</div>
        </main>
      </body>
    </html>
  `
}


async function writeInvoicePdf(invoice, filePath) {
  const pdfWindow = new BrowserWindow({
    show: false,
    webPreferences: {
      offscreen: true,
      sandbox: true
    }
  })

  // Write HTML to a temp file to avoid Windows data: URL length limits
  const tmpHtmlPath = join(app.getPath('temp'), `inv-preview-${Date.now()}.html`)

  try {
    const html = createInvoiceHtml(invoice)
    await writeFile(tmpHtmlPath, html, 'utf-8')
    await pdfWindow.loadFile(tmpHtmlPath)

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
    unlink(tmpHtmlPath).catch(() => {})
  }
}

export async function createInvoicePdfFile(invoiceId, filePath) {
  const invoice = getInvoiceDetails(invoiceId)

  if (!invoice) {
    throw new Error('Invoice not found')
  }

  const targetPath =
    filePath ||
    join(
      app.getPath('temp'),
      safeFileName(`estimate-${invoice.id}-${invoice.customer_name}.pdf`)
    )

  await writeInvoicePdf(invoice, targetPath)

  return {
    filePath: targetPath,
    filename: safeFileName(`estimate-${invoice.id}-${invoice.customer_name}.pdf`),
    phone: invoice.customer_phone,
    caption: `Estimate #${invoice.id} dated ${invoice.date} for ${invoice.customer_name}`
  }
}

export async function downloadInvoicePdf(invoiceId, parentWindow) {
  const invoice = getInvoiceDetails(invoiceId)

  if (!invoice) {
    throw new Error('Invoice not found')
  }

  const defaultPath = join(
    process.env.USERPROFILE || process.env.HOME || '',
    'Downloads',
    safeFileName(`estimate-${invoice.id}-${invoice.customer_name}.pdf`)
  )

  const { canceled, filePath } = await dialog.showSaveDialog(parentWindow, {
    title: `Save Estimate #${invoice.id}`,
    defaultPath,
    filters: [{ name: 'PDF Documents', extensions: ['pdf'] }]
  })

  if (canceled || !filePath) {
    return { canceled: true }
  }

  await writeInvoicePdf(invoice, filePath)
  await shell.openPath(filePath)
  return { canceled: false, filePath }
}
