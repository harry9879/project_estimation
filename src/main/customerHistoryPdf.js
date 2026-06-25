import { app, BrowserWindow, dialog, shell } from 'electron'
import { writeFile, unlink } from 'fs/promises'
import { basename, join } from 'path'
import { getCustomerSummary, getInvoiceDetails } from './database'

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
  const cleaned = Array.from(String(value || 'customer-history'))
    .map((char) => (char.charCodeAt(0) < 32 ? '-' : char))
    .join('')
    .replace(/[<>:"/\\|?*]/g, '-')
  return basename(cleaned)
}

function createCustomerHistoryHtml(summary, estimatesWithItems) {
  const { customer, invoices, payments, totalPurchases, totalPayments, dueAmount } = summary

  // Build a merged timeline sorted by date ASCENDING (oldest first) for running balance
  const timeline = [
    ...invoices.map((inv) => ({ ...inv, _type: 'estimate' })),
    ...payments.map((p) => ({ ...p, _type: 'payment', date: p.payment_date }))
  ].sort((a, b) => new Date(a.date) - new Date(b.date))

  // Format date as DD/MM/YYYY
  function fmtDate(d) {
    if (!d) return '—'
    const dt = new Date(d)
    const dd = String(dt.getDate()).padStart(2, '0')
    const mm = String(dt.getMonth() + 1).padStart(2, '0')
    const yyyy = dt.getFullYear()
    return `${dd}/${mm}/${yyyy}`
  }

  // Format number without currency symbol (plain number with 2 decimals)
  function fmtNum(amount) {
    return Number(amount || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
  }

  // Build ledger rows with running balance
  let runningBalance = 0
  let totalDebit = 0
  let totalCredit = 0
  let totalQty = 0

  const ledgerRows = timeline.map((entry) => {
    if (entry._type === 'estimate') {
      const debitAmt = Number(entry.total || 0)
      // Find matching estimate with items to get total qty
      const estWithItems = estimatesWithItems.find((e) => e.id === entry.id)
      const qty = estWithItems?.items?.reduce((sum, item) => sum + Number(item.qty || 0), 0) || 0
      runningBalance += debitAmt
      totalDebit += debitAmt
      totalQty += qty
      return `
        <tr>
          <td>${fmtDate(entry.date)}</td>
          <td class="narration">To B.No.${escapeHtml(String(entry.id))}</td>
          <td class="num">${qty > 0 ? fmtNum(qty) : ''}</td>
          <td class="num">${fmtNum(debitAmt)}</td>
          <td class="num"></td>
          <td class="num">${fmtNum(runningBalance)}</td>
          <td class="dc">Dr</td>
        </tr>`
    } else {
      const creditAmt = Number(entry.amount || 0)
      runningBalance -= creditAmt
      totalCredit += creditAmt
      const narration = entry.note ? `By ${escapeHtml(entry.note)}` : 'By Cash'
      return `
        <tr>
          <td>${fmtDate(entry.date)}</td>
          <td class="narration">${narration}</td>
          <td class="num"></td>
          <td class="num"></td>
          <td class="num">${fmtNum(creditAmt)}</td>
          <td class="num">${fmtNum(Math.abs(runningBalance))}</td>
          <td class="dc">${runningBalance >= 0 ? 'Dr' : 'Cr'}</td>
        </tr>`
    }
  }).join('')

  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Customer History - ${escapeHtml(customer.name)}</title>
        <style>
          @page { size: A4; margin: 10mm; }
          * { box-sizing: border-box; }
          body {
            margin: 0;
            color: #111827;
            background: #ffffff;
            font-family: 'Courier New', Courier, monospace;
            font-size: 11px;
            line-height: 1.4;
          }

          /* ── Header ── */
          .header {
            text-align: center;
            padding-bottom: 6px;
            border-bottom: 2px solid #000;
            margin-bottom: 4px;
          }
          .shop-name {
            font-size: 18px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 1px;
          }
          .customer-info {
            font-size: 12px;
            margin-top: 4px;
            font-weight: 700;
          }
          .sub-info {
            font-size: 10px;
            color: #555;
            margin-top: 2px;
          }

          /* ── Ledger table ── */
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 4px;
          }
          th, td {
            border: 1px solid #333;
            padding: 4px 8px;
            font-size: 11px;
          }
          th {
            background: #f0f0f0;
            font-weight: 800;
            text-align: center;
            font-size: 11px;
            text-transform: capitalize;
            padding: 6px 8px;
          }
          td {
            vertical-align: middle;
          }
          .num {
            text-align: right;
            white-space: nowrap;
            font-variant-numeric: tabular-nums;
          }
          .dc {
            text-align: center;
            font-weight: 700;
          }
          .narration {
            text-align: left;
          }

          /* ── Totals row ── */
          .totals-row td {
            font-weight: 800;
            border-top: 2px solid #000;
            border-bottom: 2px solid #000;
            padding: 6px 8px;
          }

          /* ── Footer ── */
          .footer-name {
            text-align: right;
            margin-top: 10px;
            font-size: 12px;
            font-weight: 800;
          }
          .gen-info {
            margin-top: 14px;
            padding-top: 6px;
            color: #888;
            border-top: 1px solid #ccc;
            font-size: 9px;
            text-align: center;
            font-family: Arial, sans-serif;
          }
        </style>
      </head>
      <body>
        <!-- Header -->
        <div class="header">
          <div class="shop-name">ROUGH ESTIMATE</div>
          <div class="customer-info">${escapeHtml(customer.name)}</div>
          <div class="sub-info">${escapeHtml(customer.phone || '')}</div>
        </div>

        <!-- Ledger Table -->
        <table>
          <thead>
            <tr>
              <th style="width:12%">Date.</th>
              <th>Narration</th>
              <th style="width:8%"></th>
              <th style="width:14%">Debit</th>
              <th style="width:14%">Credit</th>
              <th style="width:14%">Balance</th>
              <th style="width:5%">D/C</th>
            </tr>
          </thead>
          <tbody>
            ${ledgerRows || '<tr><td colspan="7" style="text-align:center; color:#999; padding:16px;">No transactions yet.</td></tr>'}
            <tr class="totals-row">
              <td></td>
              <td style="text-align:center;">Total</td>
              <td class="num">${totalQty > 0 ? fmtNum(totalQty) : ''}</td>
              <td class="num">${fmtNum(totalDebit)}</td>
              <td class="num">${fmtNum(totalCredit)}</td>
              <td class="num">${fmtNum(Math.abs(runningBalance))}</td>
              <td class="dc">${runningBalance >= 0 ? 'Dr' : 'Cr'}</td>
            </tr>
          </tbody>
        </table>

        <div class="footer-name">FOR ${escapeHtml(customer.name)}</div>

        <div class="gen-info">
          ROUGH ESTIMATE &bull; ${new Date().toLocaleString('en-IN')}
        </div>
      </body>
    </html>
  `
}

async function buildCustomerHistoryPdfData(customerId) {
  const summary = getCustomerSummary(customerId)

  if (!summary?.customer) {
    throw new Error('Customer not found')
  }

  // Fetch full details (with items) for each estimate
  const estimatesWithItems = summary.invoices.map((inv) => {
    const details = getInvoiceDetails(inv.id)
    return details || inv
  })

  return { summary, estimatesWithItems }
}

async function writeCustomerHistoryPdf(summary, estimatesWithItems, filePath) {
  const pdfWindow = new BrowserWindow({
    show: false,
    webPreferences: { offscreen: true, sandbox: true }
  })

  // Write HTML to a temp file to avoid Windows data: URL length limits
  const tmpHtmlPath = join(app.getPath('temp'), `ch-preview-${Date.now()}.html`)

  try {
    const html = createCustomerHistoryHtml(summary, estimatesWithItems)
    await writeFile(tmpHtmlPath, html, 'utf-8')
    await pdfWindow.loadFile(tmpHtmlPath)

    const pdf = await pdfWindow.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: { marginType: 'default' }
    })

    await writeFile(filePath, pdf)
    return filePath
  } finally {
    if (!pdfWindow.isDestroyed()) pdfWindow.close()
    unlink(tmpHtmlPath).catch(() => {})
  }
}

export async function createCustomerHistoryPdfFile(customerId, filePath) {
  const { summary, estimatesWithItems } = await buildCustomerHistoryPdfData(customerId)

  const targetPath =
    filePath ||
    join(
      app.getPath('temp'),
      safeFileName(`customer-history-${summary.customer.name}.pdf`)
    )

  await writeCustomerHistoryPdf(summary, estimatesWithItems, targetPath)

  return {
    filePath: targetPath,
    filename: safeFileName(`customer-history-${summary.customer.name}.pdf`),
    phone: summary.customer.phone,
    caption: `Account history for ${summary.customer.name}`
  }
}

export async function downloadCustomerHistoryPdf(customerId, parentWindow) {
  const { summary, estimatesWithItems } = await buildCustomerHistoryPdfData(customerId)

  const defaultPath = join(
    process.env.USERPROFILE || process.env.HOME || '',
    'Downloads',
    safeFileName(`customer-history-${summary.customer.name}.pdf`)
  )

  const { canceled, filePath } = await dialog.showSaveDialog(parentWindow, {
    title: `Save History - ${summary.customer.name}`,
    defaultPath,
    filters: [{ name: 'PDF Documents', extensions: ['pdf'] }]
  })

  if (canceled || !filePath) return { canceled: true }

  await writeCustomerHistoryPdf(summary, estimatesWithItems, filePath)
  await shell.openPath(filePath)
  return { canceled: false, filePath }
}
