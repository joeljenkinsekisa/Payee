'use strict';

const nodemailer = require('nodemailer');
const logger = require('./logger');
const { generatePayslipHTML, generatePayslipText } = require('./pdfGenerator');
const { formatDateKenyan } = require('./helpers');

let transporter = null;

/**
 * Initialize the email transporter
 * Should be called once at application startup
 * @returns {Promise<void>}
 */
async function initializeTransporter() {
  try {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT, 10) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      rateDelta: 1000,
      rateLimit: 10,
    });

    // Verify connection
    await transporter.verify();
    logger.info('Email transporter initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize email transporter', { error: error.message });
    // Don't throw - allow app to run without email
    transporter = null;
  }
}

/**
 * Send an email
 * @param {Object} options - Email options
 * @param {string} options.to - Recipient email(s)
 * @param {string} options.subject - Email subject
 * @param {string} [options.html] - HTML body
 * @param {string} [options.text] - Plain text body
 * @param {Array} [options.attachments] - File attachments
 * @returns {Promise<{success: boolean, messageId?: string, error?: string}>}
 */
async function sendEmail({ to, subject, html, text, attachments = [] }) {
  if (!transporter) {
    logger.warn('Email transporter not initialized, skipping email');
    return { success: false, error: 'Email service not configured' };
  }

  try {
    const mailOptions = {
      from: process.env.EMAIL_FROM || process.env.SMTP_USER,
      to,
      subject,
      html,
      text,
      attachments,
    };

    const result = await transporter.sendMail(mailOptions);
    logger.info('Email sent successfully', { to, subject, messageId: result.messageId });
    return { success: true, messageId: result.messageId };
  } catch (error) {
    logger.error('Failed to send email', { to, subject, error: error.message });
    return { success: false, error: error.message };
  }
}

/**
 * Send payslip to an employee via email
 * @param {Object} params - Parameters
 * @param {string} params.to - Employee email address
 * @param {string} params.employeeName - Employee name
 * @param {Object} params.payslip - Complete payslip data
 * @param {Object} [params.company={}] - Company details
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function sendPayslipEmail({ to, employeeName, payslip, company = {} }) {
  const companyName = company.name || process.env.COMPANY_NAME || 'Company';
  const periodStart = formatDateKenyan(payslip.period_start || payslip.periodStart);
  const periodEnd = formatDateKenyan(payslip.period_end || payslip.periodEnd);

  const subject = `Payslip for ${periodStart} - ${periodEnd}`;

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #f5f5f5; margin: 0; padding: 20px; }
    .container { max-width: 600px; margin: 0 auto; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
    .header { background: #1a5276; color: #fff; padding: 20px; text-align: center; }
    .header h1 { margin: 0; font-size: 18px; }
    .body { padding: 20px; }
    .greeting { font-size: 14px; color: #333; margin-bottom: 15px; }
    .info { background: #f8f9fa; border-radius: 6px; padding: 15px; margin-bottom: 15px; }
    .info-row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 13px; }
    .info-label { color: #666; }
    .info-value { font-weight: 600; color: #333; }
    .net-pay { background: #d5f5e3; border-radius: 6px; padding: 15px; text-align: center; margin: 15px 0; }
    .net-pay-label { font-size: 12px; color: #666; text-transform: uppercase; }
    .net-pay-amount { font-size: 24px; font-weight: 700; color: #1a5276; }
    .message { font-size: 13px; color: #666; line-height: 1.6; margin: 15px 0; }
    .footer { background: #f8f9fa; padding: 15px; text-align: center; font-size: 11px; color: #888; border-top: 1px solid #eee; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${escapeHtml(companyName)}</h1>
      <p>Payslip Notification</p>
    </div>
    <div class="body">
      <p class="greeting">Dear ${escapeHtml(employeeName)},</p>
      <p class="message">Your payslip for the period <strong>${periodStart} - ${periodEnd}</strong> has been generated. Please find the details below:</p>

      <div class="info">
        <div class="info-row">
          <span class="info-label">Employee Number:</span>
          <span class="info-value">${escapeHtml(payslip.employeeNumber)}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Basic Salary:</span>
          <span class="info-value">KES ${(payslip.basicSalary || 0).toLocaleString('en-KE', { minimumFractionDigits: 2 })}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Gross Salary:</span>
          <span class="info-value">KES ${(payslip.grossSalary || 0).toLocaleString('en-KE', { minimumFractionDigits: 2 })}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Total Deductions:</span>
          <span class="info-value">KES ${(payslip.totalDeductions || 0).toLocaleString('en-KE', { minimumFractionDigits: 2 })}</span>
        </div>
      </div>

      <div class="net-pay">
        <div class="net-pay-label">Net Pay</div>
        <div class="net-pay-amount">KES ${(payslip.netSalary || 0).toLocaleString('en-KE', { minimumFractionDigits: 2 })}</div>
      </div>

      <p class="message">The detailed payslip is attached to this email. Please review it carefully and contact the HR department if you have any questions.</p>
    </div>
    <div class="footer">
      <p>This is an automated message. Please do not reply directly to this email.</p>
      <p>${escapeHtml(companyName)} | Payroll Department</p>
    </div>
  </div>
</body>
</html>`;

  const text = generatePayslipText(payslip, company);

  const result = await sendEmail({
    to,
    subject,
    html,
    text,
  });

  return result;
}

/**
 * Send batch payslip emails
 * @param {Array<{email: string, name: string, payslip: Object}>} employees - Employee payslip data
 * @param {Object} [company={}] - Company details
 * @returns {Promise<{sent: number, failed: number, results: Array}>}
 */
async function sendBatchPayslips(employees, company = {}) {
  const results = [];
  let sent = 0;
  let failed = 0;

  for (const emp of employees) {
    const result = await sendPayslipEmail({
      to: emp.email,
      employeeName: emp.name,
      payslip: emp.payslip,
      company,
    });

    results.push({
      email: emp.email,
      name: emp.name,
      ...result,
    });

    if (result.success) {
      sent++;
    } else {
      failed++;
    }

    // Small delay between emails to avoid rate limiting
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  logger.info('Batch payslip emails completed', { sent, failed, total: employees.length });
  return { sent, failed, results };
}

/**
 * Send a generic notification email
 * @param {Object} params
 * @param {string} params.to - Recipient email
 * @param {string} params.subject - Email subject
 * @param {string} params.message - Message body (supports simple HTML)
 * @param {string} [params.title] - Optional title
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function sendNotificationEmail({ to, subject, message, title = 'Notification' }) {
  const companyName = process.env.COMPANY_NAME || 'Company';

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #f5f5f5; margin: 0; padding: 20px; }
    .container { max-width: 600px; margin: 0 auto; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
    .header { background: #1a5276; color: #fff; padding: 15px; text-align: center; }
    .header h1 { margin: 0; font-size: 16px; }
    .body { padding: 20px; font-size: 14px; color: #333; line-height: 1.6; }
    .footer { background: #f8f9fa; padding: 10px; text-align: center; font-size: 11px; color: #888; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header"><h1>${escapeHtml(title)}</h1></div>
    <div class="body">${message}</div>
    <div class="footer"><p>${escapeHtml(companyName)} | Automated Notification</p></div>
  </div>
</body>
</html>`;

  return sendEmail({ to, subject, html });
}

/**
 * Escape HTML characters
 * @param {string} str
 * @returns {string}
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

module.exports = {
  initializeTransporter,
  sendEmail,
  sendPayslipEmail,
  sendBatchPayslips,
  sendNotificationEmail,
};
