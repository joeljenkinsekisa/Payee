'use strict';

const express = require('express');
const { query } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { createAuditLog } = require('../middleware/audit');

const router = express.Router();

router.use(authenticate);

// Helper: get employee ID from current user
async function getEmployeeId(userId) {
  const result = await query('SELECT employee_id FROM users WHERE id = $1', [userId]);
  if (result.rows.length === 0 || !result.rows[0].employee_id) {
    throw new ApiError(404, 'Employee profile not found');
  }
  return result.rows[0].employee_id;
}

// ─── GET /api/self-service/payslips ─────────────────────────────────────────
router.get('/payslips', asyncHandler(async (req, res) => {
  const employeeId = await getEmployeeId(req.user.id);
  const { page = 1, limit = 12 } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(60, Math.max(1, parseInt(limit, 10) || 12));
  const offset = (pageNum - 1) * limitNum;

  const countResult = await query(
    'SELECT COUNT(*) FROM payslips WHERE employee_id = $1',
    [employeeId]
  );

  const result = await query(
    `SELECT p.id, p.period_start, p.period_end, p.pay_date,
            p.basic_salary, p.gross_salary, p.total_deductions, p.net_salary,
            p.paye, p.nssf_employee, p.sha_employee, p.housing_levy_employee,
            p.is_emailed, p.emailed_at, pr.run_number
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE p.employee_id = $1 AND pr.status IN ('processed', 'approved', 'paid')
     ORDER BY p.period_start DESC
     LIMIT $2 OFFSET $3`,
    [employeeId, limitNum, offset]
  );

  const total = parseInt(countResult.rows[0].count, 10);

  res.json({
    success: true,
    data: result.rows,
    pagination: {
      page: pageNum, limit: limitNum, total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
}));

// ─── GET /api/self-service/payslips/:id ─────────────────────────────────────
router.get('/payslips/:id', asyncHandler(async (req, res) => {
  const employeeId = await getEmployeeId(req.user.id);

  const result = await query(
    `SELECT p.*, pr.run_number, pr.status as run_status
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE p.id = $1 AND p.employee_id = $2`,
    [req.params.id, employeeId]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Payslip not found');
  }

  res.json({ success: true, data: result.rows[0] });
}));

// ─── GET /api/self-service/tax-records ──────────────────────────────────────
router.get('/tax-records', asyncHandler(async (req, res) => {
  const employeeId = await getEmployeeId(req.user.id);
  const { year = new Date().getFullYear() } = req.query;

  const result = await query(
    `SELECT
        EXTRACT(MONTH FROM p.period_start) as month,
        p.period_start, p.period_end,
        p.gross_salary,
        p.taxable_income,
        p.paye,
        p.personal_relief,
        p.insurance_relief,
        p.total_statutory_deductions,
        p.nssf_employee,
        p.sha_employee
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE p.employee_id = $1 AND EXTRACT(YEAR FROM p.period_start) = $2
     AND pr.status IN ('processed', 'approved', 'paid')
     ORDER BY p.period_start ASC`,
    [employeeId, parseInt(year, 10)]
  );

  // Annual summary
  const annualSummary = await query(
    `SELECT
        COALESCE(SUM(p.gross_salary), 0) as annual_gross,
        COALESCE(SUM(p.taxable_income), 0) as annual_taxable,
        COALESCE(SUM(p.paye), 0) as annual_paye,
        COALESCE(SUM(p.personal_relief), 0) as annual_personal_relief,
        COALESCE(SUM(p.insurance_relief), 0) as annual_insurance_relief,
        COALESCE(SUM(p.nssf_employee), 0) as annual_nssf,
        COALESCE(SUM(p.sha_employee), 0) as annual_sha,
        COUNT(*) as months_processed
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE p.employee_id = $1 AND EXTRACT(YEAR FROM p.period_start) = $2
     AND pr.status IN ('processed', 'approved', 'paid')`,
    [employeeId, parseInt(year, 10)]
  );

  res.json({
    success: true,
    data: {
      year: parseInt(year, 10),
      monthly_records: result.rows,
      annual_summary: annualSummary.rows[0],
    },
  });
}));

// ─── PUT /api/self-service/profile ──────────────────────────────────────────
router.put('/profile', asyncHandler(async (req, res) => {
  const employeeId = await getEmployeeId(req.user.id);

  const { phone, address, city, county, postal_code,
          bank_name, bank_branch, bank_account, bank_code, mobile_money_number, payment_method } = req.body;

  const setClauses = ['updated_at = NOW()'];
  const values = [];
  let paramIdx = 1;

  if (phone !== undefined) { setClauses.push(`phone = $${paramIdx}`); values.push(phone); paramIdx++; }
  if (address !== undefined) { setClauses.push(`address = $${paramIdx}`); values.push(address); paramIdx++; }
  if (city !== undefined) { setClauses.push(`city = $${paramIdx}`); values.push(city); paramIdx++; }
  if (county !== undefined) { setClauses.push(`county = $${paramIdx}`); values.push(county); paramIdx++; }
  if (postal_code !== undefined) { setClauses.push(`postal_code = $${paramIdx}`); values.push(postal_code); paramIdx++; }
  if (bank_name !== undefined) { setClauses.push(`bank_name = $${paramIdx}`); values.push(bank_name); paramIdx++; }
  if (bank_branch !== undefined) { setClauses.push(`bank_branch = $${paramIdx}`); values.push(bank_branch); paramIdx++; }
  if (bank_account !== undefined) { setClauses.push(`bank_account = $${paramIdx}`); values.push(bank_account); paramIdx++; }
  if (bank_code !== undefined) { setClauses.push(`bank_code = $${paramIdx}`); values.push(bank_code); paramIdx++; }
  if (mobile_money_number !== undefined) { setClauses.push(`mobile_money_number = $${paramIdx}`); values.push(mobile_money_number); paramIdx++; }
  if (payment_method !== undefined) { setClauses.push(`payment_method = $${paramIdx}`); values.push(payment_method); paramIdx++; }

  if (setClauses.length === 1) {
    throw new ApiError(400, 'No valid fields to update');
  }

  values.push(employeeId);

  const result = await query(
    `UPDATE employees SET ${setClauses.join(', ')} WHERE id = $${paramIdx}
     RETURNING id, phone, address, city, county, postal_code, bank_name, bank_branch, bank_account, bank_code, mobile_money_number, payment_method`,
    values
  );

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'UPDATE',
    entityType: 'employee',
    entityId: employeeId,
    newValues: req.body,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({ success: true, data: result.rows[0] });
}));

module.exports = router;
