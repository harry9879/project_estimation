import { BrowserWindow, dialog } from 'electron'
import { writeFile } from 'fs/promises'
import { basename, join } from 'path'
import { getEmployeeStatement } from './database'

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
  const cleaned = Array.from(String(value || 'statement'))
    .map((char) => (char.charCodeAt(0) < 32 ? '-' : char))
    .join('')
    .replace(/[<>:"/\\|?*]/g, '-')

  return basename(cleaned)
}

function createStatementHtml(statement) {
  const { employee, payments, totalPayments } = statement

  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Employee Statement - ${escapeHtml(employee.name)}</title>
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
          }

          .muted {
            color: #6b7280;
          }

          .title {
            text-align: right;
          }

          .title h1 {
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

          .employee-name {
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

          .total-label {
            text-align: right;
          }

          .empty {
            padding: 16px 6px;
            color: #6b7280;
            text-align: center;
          }

          .sno {
            text-align: center;
            color: #6b7280;
            width: 36px;
          }

          .footer {
            margin-top: 16px;
            padding-top: 8px;
            color: #6b7280;
            border-top: 1px solid #e5e7eb;
            font-size: 10px;
            text-align: center;
          }
        </style>
      </head>
      <body>
        <main>
          <section class="header">
            <div>
              <div class="muted">Employee account statement</div>
            </div>
            <div class="title">
              <h1>Account Statement</h1>
              <div class="muted">Generated: ${escapeHtml(new Date().toLocaleDateString('en-IN'))}</div>
            </div>
          </section>

          <section class="meta">
            <div class="box">
              <p class="label">Employee</p>
              <p class="employee-name">${escapeHtml(employee.name)}</p>
              <div class="muted">${escapeHtml(employee.role || 'No role')}</div>
              <div class="muted">${escapeHtml(employee.phone || 'No phone number')}</div>
            </div>
            <div class="box">
              <p class="label">Summary</p>
              <div>Total Payments: <strong>${formatCurrency(totalPayments)}</strong></div>
              <div>Payment Entries: <strong>${payments.length}</strong></div>
            </div>
          </section>

          <table>
            <thead>
              <tr>
                <th class="sno">S.No.</th>
                <th>Date</th>
                <th>Note</th>
                <th class="num">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${
                payments.length
                  ? payments
                      .map(
                        (payment, index) => `
                          <tr>
                            <td class="sno">${index + 1}</td>
                            <td>${escapeHtml(payment.payment_date)}</td>
                            <td>${escapeHtml(payment.note || '-')}</td>
                            <td class="num">${formatCurrency(payment.amount)}</td>
                          </tr>
                        `
                      )
                      .join('')
                  : '<tr><td colspan="4" class="empty">No employee payments recorded.</td></tr>'
              }
              <tr class="total-row">
                <td colspan="3" class="total-label">Total Paid</td>
                <td class="num">${formatCurrency(totalPayments)}</td>
              </tr>
            </tbody>
          </table>

          <div class="footer">This statement reflects employee payments recorded.</div>
        </main>
      </body>
    </html>
  `
}

export async function downloadEmployeeStatementPdf(employeeId, parentWindow) {
  const statement = getEmployeeStatement(employeeId)

  if (!statement) {
    throw new Error('Employee not found')
  }

  const defaultPath = join(
    process.env.USERPROFILE || process.env.HOME || '',
    'Downloads',
    safeFileName(`employee-statement-${statement.employee.name}.pdf`)
  )

  const { canceled, filePath } = await dialog.showSaveDialog(parentWindow, {
    title: `Save Statement - ${statement.employee.name}`,
    defaultPath,
    filters: [{ name: 'PDF Documents', extensions: ['pdf'] }]
  })

  if (canceled || !filePath) {
    return { canceled: true }
  }

  const pdfWindow = new BrowserWindow({
    show: false,
    webPreferences: {
      offscreen: true,
      sandbox: true
    }
  })

  try {
    const html = createStatementHtml(statement)
    await pdfWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)

    const pdf = await pdfWindow.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: {
        marginType: 'default'
      }
    })

    await writeFile(filePath, pdf)
    return { canceled: false, filePath }
  } finally {
    if (!pdfWindow.isDestroyed()) {
      pdfWindow.close()
    }
  }
}
