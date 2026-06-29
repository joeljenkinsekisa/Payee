'use strict';

const { formatCurrency, formatDateKenyan, formatDate } = require('./helpers');

/**
 * Generate HTML for a payslip
 * @param {Object} payslip - Complete payslip data from payroll calculator
 * @param {Object} [company={}] - Company details
 * @returns {string} HTML string
 */
function generatePayslipHTML(payslip, company = {}) {
  const companyName = company.name || process.env.COMPANY_NAME || 'Company Name';
  const companyAddress = company.address || '';
  const companyPin = company.pin || '';

  const totalTaxableAllowances = payslip.allowances?.taxable || 0;
  const totalNonTaxableAllowances = payslip.allowances?.nonTaxable || 0;

  const allowancesHTML = (payslip.allowances?.detail || [])
    .map((a) => `
      <tr>
        <td>${escapeHtml(a.name)}</td>
        <td>${a.isTaxable ? 'Yes' : 'No'}</td>
        <td class="amount">${formatCurrency(a.amount)}</td>
      </tr>
    `).join('');

  const deductionsHTML = (payslip.customDeductions?.detail || [])
    .map((d) => `
      <tr>
        <td>${escapeHtml(d.name)}</td>
        <td class="amount">${formatCurrency(d.amount)}</td>
      </tr>
    `).join('');

  const taxBreakdownHTML = (payslip.taxBreakdown || [])
    .map((b) => `
      <tr>
        <td>${escapeHtml(b.band)}</td>
        <td>${b.rate}</td>
        <td class="amount">${formatCurrency(b.taxableAmount)}</td>
        <td class="amount">${formatCurrency(b.tax)}</td>
      </tr>
    `).join('');

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Payslip - ${escapeHtml(payslip.employeeName)}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #333; background: #fff; }
    .payslip { max-width: 800px; margin: 0 auto; padding: 20px; }

    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #1a5276; padding-bottom: 15px; margin-bottom: 20px; }
    .company-info h1 { font-size: 20px; color: #1a5276; margin-bottom: 5px; }
    .company-info p { font-size: 10px; color: #666; }
    .payslip-title { text-align: right; }
    .payslip-title h2 { font-size: 16px; color: #1a5276; }
    .payslip-title p { font-size: 10px; color: #666; }

    .employee-info { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; background: #f8f9fa; padding: 12px; border-radius: 6px; margin-bottom: 20px; }
    .info-item { }
    .info-label { font-size: 9px; color: #888; text-transform: uppercase; letter-spacing: 0.5px; }
    .info-value { font-size: 12px; font-weight: 600; color: #333; }

    .section { margin-bottom: 15px; }
    .section-title { font-size: 12px; font-weight: 700; color: #1a5276; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 1px solid #ddd; padding-bottom: 5px; margin-bottom: 8px; }

    table { width: 100%; border-collapse: collapse; margin-bottom: 5px; }
    th { background: #eaf2f8; text-align: left; padding: 6px 10px; font-size: 10px; text-transform: uppercase; color: #555; border-bottom: 1px solid #ddd; }
    td { padding: 5px 10px; border-bottom: 1px solid #eee; font-size: 11px; }
    .amount { text-align: right; font-family: 'Courier New', monospace; }

    .summary { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 15px; }
    .summary-box { border: 1px solid #ddd; border-radius: 6px; overflow: hidden; }
    .summary-box-header { background: #1a5276; color: #fff; padding: 8px 12px; font-size: 12px; font-weight: 600; }
    .summary-box-body { padding: 10px 12px; }
    .summary-row { display: flex; justify-content: space-between; padding: 4px 0; }
    .summary-row.total { font-weight: 700; border-top: 2px solid #1a5276; padding-top: 6px; margin-top: 4px; }
    .summary-row.net-pay { background: #d5f5e3; padding: 8px 10px; border-radius: 4px; font-size: 14px; font-weight: 700; color: #1a5276; margin-top: 8px; }

    .footer { margin-top: 20px; padding-top: 10px; border-top: 1px solid #ddd; text-align: center; font-size: 9px; color: #888; }

    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .payslip { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="payslip">
    <!-- Header -->
    <div class="header">
      <div class="company-info">
        <h1>${escapeHtml(companyName)}</h1>
        ${companyAddress ? `<p>${escapeHtml(companyAddress)}</p>` : ''}
        ${companyPin ? `<p>KRA PIN: ${escapeHtml(companyPin)}</p>` : ''}
      </div>
      <div class="payslip-title">
        <h2>PAYSLIP</h2>
        <p>Period: ${formatDateKenyan(payslip.period_start || payslip.periodStart)} - ${formatDateKenyan(payslip.period_end || payslip.periodEnd)}</p>
        <p>Pay Date: ${formatDateKenyan(payslip.pay_date || payslip.payDate || new Date())}</p>
      </div>
    </div>

    <!-- Employee Info -->
    <div class="employee-info">
      <div class="info-item">
        <div class="info-label">Employee Name</div>
        <div class="info-value">${escapeHtml(payslip.employeeName)}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Employee Number</div>
        <div class="info-value">${escapeHtml(payslip.employeeNumber)}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Department</div>
        <div class="info-value">${escapeHtml(payslip.department || 'N/A')}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Designation</div>
        <div class="info-value">${escapeHtml(payslip.designation || 'N/A')}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Overtime Hours</div>
        <div class="info-value">${payslip.overtimeHours || 0}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Leave Days</div>
        <div class="info-value">${payslip.leaveDays || 0}</div>
      </div>
    </div>

    <!-- Earnings -->
    <div class="section">
      <div class="section-title">Earnings</div>
      <table>
        <thead>
          <tr><th>Description</th><th>Taxable</th><th class="amount">Amount (KES)</th></tr>
        </thead>
        <tbody>
          <tr><td>Basic Salary</td><td>Yes</td><td class="amount">${formatCurrency(payslip.basicSalary)}</td></tr>
          ${totalTaxableAllowances > 0 ? `<tr><td>Taxable Allowances</td><td>Yes</td><td class="amount">${formatCurrency(totalTaxableAllowances)}</td></tr>` : ''}
          ${totalNonTaxableAllowances > 0 ? `<tr><td>Non-Taxable Allowances</td><td>No</td><td class="amount">${formatCurrency(totalNonTaxableAllowances)}</td></tr>` : ''}
          ${payslip.overtimePay > 0 ? `<tr><td>Overtime Pay (${payslip.overtimeHours} hrs)</td><td>Yes</td><td class="amount">${formatCurrency(payslip.overtimePay)}</td></tr>` : ''}
          ${payslip.leavePay > 0 ? `<tr><td>Leave Pay (${payslip.leaveDays} days)</td><td>Yes</td><td class="amount">${formatCurrency(payslip.leavePay)}</td></tr>` : ''}
          ${allowancesHTML}
          <tr class="total"><td><strong>Gross Salary</strong></td><td></td><td class="amount"><strong>${formatCurrency(payslip.grossSalary)}</strong></td></tr>
        </tbody>
      </table>
    </div>

    <!-- Deductions -->
    <div class="section">
      <div class="section-title">Deductions</div>
      <table>
        <thead>
          <tr><th>Description</th><th class="amount">Amount (KES)</th></tr>
        </thead>
        <tbody>
          <tr><td>NSSF Employee</td><td class="amount">${formatCurrency(payslip.nssf?.totalEmployee || 0)}</td></tr>
          <tr><td>SHA (Social Health Authority)</td><td class="amount">${formatCurrency(payslip.sha?.employee || 0)}</td></tr>
          <tr><td>Housing Levy</td><td class="amount">${formatCurrency(payslip.housingLevy?.employee || 0)}</td></tr>
          <tr><td>PAYE</td><td class="amount">${formatCurrency(payslip.paye || 0)}</td></tr>
          ${deductionsHTML}
          <tr class="total"><td><strong>Total Deductions</strong></td><td class="amount"><strong>${formatCurrency(payslip.totalDeductions || 0)}</strong></td></tr>
        </tbody>
      </table>
    </div>

    <!-- Tax Breakdown -->
    ${taxBreakdownHTML ? `
    <div class="section">
      <div class="section-title">PAYE Tax Breakdown</div>
      <table>
        <thead>
          <tr><th>Band</th><th>Rate</th><th class="amount">Taxable (KES)</th><th class="amount">Tax (KES)</th></tr>
        </thead>
        <tbody>
          ${taxBreakdownHTML}
          <tr><td colspan="3"><strong>Tax Before Relief</strong></td><td class="amount"><strong>${formatCurrency(payslip.taxBeforeRelief || 0)}</strong></td></tr>
          <tr><td colspan="3">Personal Relief</td><td class="amount">(${formatCurrency(payslip.reliefs?.personalRelief || 0)})</td></tr>
          ${payslip.reliefs?.insuranceRelief ? `<tr><td colspan="3">Insurance Relief</td><td class="amount">(${formatCurrency(payslip.reliefs.insuranceRelief)})</td></tr>` : ''}
          <tr class="total"><td colspan="3"><strong>Net PAYE</strong></td><td class="amount"><strong>${formatCurrency(payslip.paye || 0)}</strong></td></tr>
        </tbody>
      </table>
    </div>
    ` : ''}

    <!-- Summary -->
    <div class="summary">
      <div class="summary-box">
        <div class="summary-box-header">Employee Summary</div>
        <div class="summary-box-body">
          <div class="summary-row"><span>Gross Salary</span><span>${formatCurrency(payslip.grossSalary)}</span></div>
          <div class="summary-row"><span>Total Deductions</span><span>(${formatCurrency(payslip.totalDeductions)})</span></div>
          <div class="summary-row net-pay"><span>Net Pay</span><span>${formatCurrency(payslip.netSalary)}</span></div>
        </div>
      </div>
      <div class="summary-box">
        <div class="summary-box-header">Employer Costs</div>
        <div class="summary-box-body">
          <div class="summary-row"><span>NSSF Employer</span><span>${formatCurrency(payslip.nssf?.totalEmployer || 0)}</span></div>
          <div class="summary-row"><span>SHA Employer</span><span>${formatCurrency(payslip.sha?.employer || 0)}</span></div>
          <div class="summary-row"><span>Housing Levy Employer</span><span>${formatCurrency(payslip.housingLevy?.employer || 0)}</span></div>
          <div class="summary-row total"><span>Total Employer Cost</span><span>${formatCurrency(payslip.totalEmployerCost || 0)}</span></div>
        </div>
      </div>
    </div>

    <div class="footer">
      <p>This is a computer-generated payslip and does not require a signature.</p>
      <p>${escapeHtml(companyName)} | Generated on ${formatDateKenyan(new Date())}</p>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Escape HTML special characters
 * @param {string} str - Input string
 * @returns {string} Escaped string
 */
function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Generate payslip text content (for plain text emails)
 * @param {Object} payslip - Complete payslip data
 * @param {Object} [company={}] - Company details
 * @returns {string} Plain text payslip
 */
function generatePayslipText(payslip, company = {}) {
  const lines = [];
  const divider = '='.repeat(50);
  const thinDivider = '-'.repeat(50);

  lines.push(divider);
  lines.push(`${company.name || 'COMPANY NAME'}`);
  lines.push(`KRA PIN: ${company.pin || 'N/A'}`);
  lines.push(divider);
  lines.push('');
  lines.push('PAYSLIP');
  lines.push(`Period: ${formatDateKenyan(payslip.period_start || payslip.periodStart)} - ${formatDateKenyan(payslip.period_end || payslip.periodEnd)}`);
  lines.push(`Pay Date: ${formatDateKenyan(payslip.pay_date || payslip.payDate || new Date())}`);
  lines.push('');
  lines.push(thinDivider);
  lines.push(`Employee: ${payslip.employeeName}`);
  lines.push(`Number: ${payslip.employeeNumber}`);
  lines.push(`Department: ${payslip.department || 'N/A'}`);
  lines.push(`Designation: ${payslip.designation || 'N/A'}`);
  lines.push(thinDivider);
  lines.push('');

  lines.push('EARNINGS:');
  lines.push(`  Basic Salary:            ${formatCurrency(payslip.basicSalary).padStart(12)}`);
  if (payslip.overtimePay > 0) {
    lines.push(`  Overtime Pay:            ${formatCurrency(payslip.overtimePay).padStart(12)}`);
  }
  if (payslip.leavePay > 0) {
    lines.push(`  Leave Pay:               ${formatCurrency(payslip.leavePay).padStart(12)}`);
  }
  for (const a of (payslip.allowances?.detail || [])) {
    lines.push(`  ${a.name.padEnd(24)} ${formatCurrency(a.amount).padStart(12)}`);
  }
  lines.push(`  ${''.padEnd(24)} ${'-'.repeat(12)}`);
  lines.push(`  Gross Salary:            ${formatCurrency(payslip.grossSalary).padStart(12)}`);
  lines.push('');

  lines.push('DEDUCTIONS:');
  lines.push(`  NSSF:                    ${formatCurrency(payslip.nssf?.totalEmployee || 0).padStart(12)}`);
  lines.push(`  SHA:                     ${formatCurrency(payslip.sha?.employee || 0).padStart(12)}`);
  lines.push(`  Housing Levy:            ${formatCurrency(payslip.housingLevy?.employee || 0).padStart(12)}`);
  lines.push(`  PAYE:                    ${formatCurrency(payslip.paye || 0).padStart(12)}`);
  for (const d of (payslip.customDeductions?.detail || [])) {
    lines.push(`  ${d.name.padEnd(24)} ${formatCurrency(d.amount).padStart(12)}`);
  }
  lines.push(`  ${''.padEnd(24)} ${'-'.repeat(12)}`);
  lines.push(`  Total Deductions:        ${formatCurrency(payslip.totalDeductions || 0).padStart(12)}`);
  lines.push('');
  lines.push(thinDivider);
  lines.push(`  NET PAY:                 ${formatCurrency(payslip.netSalary).padStart(12)}`);
  lines.push(thinDivider);
  lines.push('');

  lines.push('EMPLOYER COSTS:');
  lines.push(`  NSSF Employer:           ${formatCurrency(payslip.nssf?.totalEmployer || 0).padStart(12)}`);
  lines.push(`  SHA Employer:            ${formatCurrency(payslip.sha?.employer || 0).padStart(12)}`);
  lines.push(`  Housing Levy Employer:   ${formatCurrency(payslip.housingLevy?.employer || 0).padStart(12)}`);
  lines.push(`  Total Employer Cost:     ${formatCurrency(payslip.totalEmployerCost || 0).padStart(12)}`);
  lines.push('');
  lines.push(divider);
  lines.push('This is a computer-generated payslip.');

  return lines.join('\n');
}

/**
 * Generate batch payslip HTML (multiple payslips in one document)
 * @param {Array} payslips - Array of payslip data
 * @param {Object} [company={}] - Company details
 * @returns {string} Combined HTML
 */
function generateBatchPayslipHTML(payslips, company = {}) {
  const pages = payslips.map((p) => `
    <div class="payslip-page" style="page-break-after: always;">
      ${generatePayslipHTML(p, company)}
    </div>
  `).join('\n');

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Batch Payslips</title>
  <style>
    @media print {
      .payslip-page { page-break-after: always; }
      .payslip-page:last-child { page-break-after: auto; }
    }
  </style>
</head>
<body>
  ${pages}
</body>
</html>`;
}

module.exports = {
  generatePayslipHTML,
  generatePayslipText,
  generateBatchPayslipHTML,
  escapeHtml,
};
