'use strict';

const express = require('express');
const { query, transaction } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { createAuditLog } = require('../middleware/audit');
const { processPayroll } = require('../utils/payrollCalculator');
const { generateRunNumber } = require('../utils/helpers');
const { sendPayslipEmail } = require('../utils/emailService');
const { ROLES } = require('../config/constants');
const logger = require('../utils/logger');

const router = express.Router();

router.use(authenticate);

// ─── GET /api/payroll/runs ──────────────────────────────────────────────────
router.get('/runs', asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, status, period_id } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const offset = (pageNum - 1) * limitNum;

  const conditions = ['pr.company_id = $1'];
  const params = [req.user.companyId];
  let paramIdx = 2;

  if (status) {
    conditions.push(`pr.status = $${paramIdx}`);
    params.push(status);
    paramIdx++;
  }

  if (period_id) {
    conditions.push(`pr.period_id = $${paramIdx}`);
    params.push(period_id);
    paramIdx++;
  }

  const whereClause = conditions.join(' AND ');

  const countResult = await query(`SELECT COUNT(*) FROM payroll_runs pr WHERE ${whereClause}`, params);

  const result = await query(
    `SELECT pr.*, pp.name as period_name, pp.start_date, pp.end_date, pp.pay_date,
            u1.email as processed_by_email, u2.email as approved_by_email
     FROM payroll_runs pr
     JOIN payroll_periods pp ON pr.period_id = pp.id
     LEFT JOIN users u1 ON pr.processed_by = u1.id
     LEFT JOIN users u2 ON pr.approved_by = u2.id
     WHERE ${whereClause}
     ORDER BY pr.created_at DESC
     LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
    [...params, limitNum, offset]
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

// ─── POST /api/payroll/runs ─────────────────────────────────────────────────
router.post('/runs', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PAYROLL_OFFICER), asyncHandler(async (req, res) => {
  const { period_id, notes } = req.body;

  if (!period_id) {
    throw new ApiError(400, 'period_id is required');
  }

  // Verify period exists and belongs to company
  const periodResult = await query(
    'SELECT * FROM payroll_periods WHERE id = $1 AND company_id = $2',
    [period_id, req.user.companyId]
  );
  if (periodResult.rows.length === 0) {
    throw new ApiError(404, 'Payroll period not found');
  }

  const period = periodResult.rows[0];
  if (period.status === 'closed') {
    throw new ApiError(400, 'Payroll period is already closed');
  }

  // Check for existing run for this period
  const existingRun = await query(
    "SELECT id FROM payroll_runs WHERE period_id = $1 AND company_id = $2 AND status != 'cancelled'",
    [period_id, req.user.companyId]
  );
  if (existingRun.rows.length > 0) {
    throw new ApiError(409, 'A payroll run already exists for this period');
  }

  // Generate run number
  const maxRunResult = await query(
    "SELECT run_number FROM payroll_runs WHERE company_id = $1 ORDER BY created_at DESC LIMIT 1",
    [req.user.companyId]
  );
  let seq = 1;
  if (maxRunResult.rows.length > 0) {
    const match = maxRunResult.rows[0].run_number.match(/(\d+)$/);
    if (match) seq = parseInt(match[1], 10) + 1;
  }
  const run_number = generateRunNumber(seq);

  const result = await query(
    `INSERT INTO payroll_runs (company_id, period_id, run_number, status, notes)
     VALUES ($1, $2, $3, 'draft', $4)
     RETURNING *`,
    [req.user.companyId, period_id, run_number, notes || null]
  );

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'CREATE',
    entityType: 'payroll_run',
    entityId: result.rows[0].id,
    newValues: { run_number, period_id },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.status(201).json({
    success: true,
    data: result.rows[0],
  });
}));

// ─── GET /api/payroll/runs/:id ──────────────────────────────────────────────
router.get('/runs/:id', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT pr.*, pp.name as period_name, pp.start_date, pp.end_date, pp.pay_date,
            u1.email as processed_by_email, u2.email as approved_by_email
     FROM payroll_runs pr
     JOIN payroll_periods pp ON pr.period_id = pp.id
     LEFT JOIN users u1 ON pr.processed_by = u1.id
     LEFT JOIN users u2 ON pr.approved_by = u2.id
     WHERE pr.id = $1 AND pr.company_id = $2`,
    [req.params.id, req.user.companyId]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Payroll run not found');
  }

  // Get payslip summary
  const payslipSummary = await query(
    `SELECT COUNT(*) as employee_count,
            COALESCE(SUM(gross_salary), 0) as total_gross,
            COALESCE(SUM(total_deductions), 0) as total_deductions,
            COALESCE(SUM(net_salary), 0) as total_net,
            COALESCE(SUM(total_employer_cost), 0) as total_employer_cost
     FROM payslips WHERE payroll_run_id = $1`,
    [req.params.id]
  );

  res.json({
    success: true,
    data: {
      ...result.rows[0],
      summary: payslipSummary.rows[0],
    },
  });
}));

// ─── PUT /api/payroll/runs/:id/approve ──────────────────────────────────────
router.put('/runs/:id/approve', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { id } = req.params;

  const result = await query(
    "SELECT * FROM payroll_runs WHERE id = $1 AND company_id = $2",
    [id, req.user.companyId]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Payroll run not found');
  }

  const run = result.rows[0];
  if (run.status !== 'pending_approval') {
    throw new ApiError(400, `Cannot approve payroll run with status '${run.status}'. Must be 'pending_approval'.`);
  }

  const updated = await query(
    `UPDATE payroll_runs
     SET status = 'approved', approved_by = $1, approved_at = NOW(), updated_at = NOW()
     WHERE id = $2
     RETURNING *`,
    [req.user.id, id]
  );

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'APPROVE',
    entityType: 'payroll_run',
    entityId: id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({
    success: true,
    data: updated.rows[0],
  });
}));

// ─── POST /api/payroll/runs/:id/process ─────────────────────────────────────
router.post('/runs/:id/process', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PAYROLL_OFFICER), asyncHandler(async (req, res) => {
  const { id } = req.params;

  const runResult = await query(
    `SELECT pr.*, pp.start_date, pp.end_date, pp.pay_date
     FROM payroll_runs pr
     JOIN payroll_periods pp ON pr.period_id = pp.id
     WHERE pr.id = $1 AND pr.company_id = $2`,
    [id, req.user.companyId]
  );

  if (runResult.rows.length === 0) {
    throw new ApiError(404, 'Payroll run not found');
  }

  const run = runResult.rows[0];
  if (run.status === 'paid' || run.status === 'processed') {
    throw new ApiError(400, `Payroll run already ${run.status}`);
  }

  // Fetch company settings
  const settingsResult = await query(
    "SELECT setting_value FROM system_settings WHERE company_id = $1 AND setting_key = 'payroll'",
    [req.user.companyId]
  );
  const settings = settingsResult.rows.length > 0 ? settingsResult.rows[0].setting_value : {};

  // Get all active employees
  const employeesResult = await query(
    `SELECT e.*, d.name as department_name, des.title as designation_name
     FROM employees e
     LEFT JOIN departments d ON e.department_id = d.id
     LEFT JOIN designations des ON e.designation_id = des.id
     WHERE e.company_id = $1 AND e.is_active = true AND e.employment_status = 'active'`,
    [req.user.companyId]
  );

  if (employeesResult.rows.length === 0) {
    throw new ApiError(400, 'No active employees to process payroll for');
  }

  // Delete existing payslips for this run if reprocessing
  await query('DELETE FROM payslips WHERE payroll_run_id = $1', [id]);

  const processedPayslips = [];
  let totalGross = 0;
  let totalDeductions = 0;
  let totalNet = 0;
  let totalEmployerCost = 0;

  for (const employee of employeesResult.rows) {
    try {
      // Get employee allowances
      const allowancesResult = await query(
        `SELECT a.name, a.code, a.is_taxable, ea.amount
         FROM employee_allowances ea
         JOIN allowances a ON ea.allowance_id = a.id
         WHERE ea.employee_id = $1 AND ea.is_active = true
         AND (ea.effective_from <= $2) AND (ea.effective_to IS NULL OR ea.effective_to >= $2)`,
        [employee.id, run.end_date]
      );

      // Get employee deductions
      const deductionsResult = await query(
        `SELECT d.name, d.code, ed.amount
         FROM employee_deductions ed
         JOIN deductions d ON ed.deduction_id = d.id
         WHERE ed.employee_id = $1 AND ed.is_active = true
         AND (ed.start_date <= $2) AND (ed.end_date IS NULL OR ed.end_date >= $2)`,
        [employee.id, run.end_date]
      );

      // Get employee benefits
      const benefitsResult = await query(
        `SELECT b.name, b.code, eb.taxable_value
         FROM employee_benefits eb
         JOIN benefits b ON eb.benefit_id = b.id
         WHERE eb.employee_id = $1 AND eb.is_active = true
         AND (eb.effective_from <= $2) AND (eb.effective_to IS NULL OR eb.effective_to >= $2)`,
        [employee.id, run.end_date]
      );

      // Get active loans for auto-deduction
      const loansResult = await query(
        "SELECT monthly_deduction FROM loan_requests WHERE employee_id = $1 AND status = 'approved' AND remaining_balance > 0",
        [employee.id]
      );
      const loanDeductions = loansResult.rows.map((l) => ({
        name: 'Loan Repayment',
        code: 'LOAN',
        amount: parseFloat(l.monthly_deduction),
      }));

      const payrollInputs = {
        allowances: allowancesResult.rows,
        deductions: [...deductionsResult.rows, ...loanDeductions],
        benefits: benefitsResult.rows,
        overtimeHours: 0,
        leaveDays: 0,
      };

      const payrollResult = processPayroll(employee, payrollInputs, settings);

      // Insert payslip
      const payslipResult = await query(
        `INSERT INTO payslips (
          payroll_run_id, employee_id, employee_number, employee_name, department, designation,
          period_start, period_end, pay_date,
          basic_salary, overtime_amount, leave_pay_amount, total_allowances, gross_salary,
          nssf_employee, sha_employee, housing_levy_employee, paye, personal_relief, insurance_relief,
          total_statutory_deductions, total_custom_deductions, total_deductions, net_salary,
          nssf_employer, sha_employer, housing_levy_employer, total_employer_contribution, total_employer_cost,
          allowances_detail, deductions_detail, benefits_detail
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32)
        RETURNING id`,
        [
          id, employee.id, payrollResult.employeeNumber, payrollResult.employeeName,
          payrollResult.department, payrollResult.designation,
          run.start_date, run.end_date, run.pay_date,
          payrollResult.basicSalary, payrollResult.overtimePay, payrollResult.leavePay,
          payrollResult.allowances.total, payrollResult.grossSalary,
          payrollResult.nssf.totalEmployee, payrollResult.sha.employee, payrollResult.housingLevy.employee,
          payrollResult.paye, payrollResult.reliefs.personalRelief, payrollResult.reliefs.insuranceRelief,
          payrollResult.totalStatutoryDeductions, payrollResult.customDeductions.total,
          payrollResult.totalDeductions, payrollResult.netSalary,
          payrollResult.nssf.totalEmployer, payrollResult.sha.employer, payrollResult.housingLevy.employer,
          payrollResult.employerContributions.total, payrollResult.totalEmployerCost,
          JSON.stringify(payrollResult.allowances.detail), JSON.stringify(payrollResult.customDeductions.detail),
          JSON.stringify(payrollResult.benefits.detail),
        ]
      );

      // Process loan deductions
      for (const loan of loansResult.rows) {
        const deduction = parseFloat(loan.monthly_deduction);
        await query(
          `INSERT INTO loan_payments (loan_id, amount, payment_date, payslip_id)
           VALUES ((SELECT id FROM loan_requests WHERE employee_id = $1 AND status = 'approved' AND remaining_balance > 0 LIMIT 1), $2, $3, $4)`,
          [employee.id, deduction, run.pay_date, payslipResult.rows[0].id]
        );
        await query(
          "UPDATE loan_requests SET remaining_balance = remaining_balance - $1 WHERE employee_id = $2 AND status = 'approved' AND remaining_balance > 0",
          [deduction, employee.id]
        );
      }

      totalGross += payrollResult.grossSalary;
      totalDeductions += payrollResult.totalDeductions;
      totalNet += payrollResult.netSalary;
      totalEmployerCost += payrollResult.totalEmployerCost;

      processedPayslips.push(payslipResult.rows[0].id);
    } catch (err) {
      logger.error('Failed to process employee payroll', {
        employeeId: employee.id,
        employeeNumber: employee.employee_number,
        error: err.message,
      });
    }
  }

  // Update payroll run totals
  await query(
    `UPDATE payroll_runs
     SET status = 'processed', processed_by = $1, processed_at = NOW(),
         total_gross = $2, total_deductions = $3, total_net = $4, total_employer_cost = $5,
         employee_count = $6, updated_at = NOW()
     WHERE id = $7`,
    [req.user.id, totalGross, totalDeductions, totalNet, totalEmployerCost, processedPayslips.length, id]
  );

  // Update period status
  await query("UPDATE payroll_periods SET status = 'processed' WHERE id = $1", [run.period_id]);

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'PROCESS',
    entityType: 'payroll_run',
    entityId: id,
    newValues: { total_gross: totalGross, total_net: totalNet, employee_count: processedPayslips.length },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({
    success: true,
    data: {
      payroll_run_id: id,
      status: 'processed',
      employee_count: processedPayslips.length,
      total_gross: totalGross,
      total_deductions: totalDeductions,
      total_net: totalNet,
      total_employer_cost: totalEmployerCost,
    },
  });
}));

// ─── GET /api/payroll/runs/:id/payslips ─────────────────────────────────────
router.get('/runs/:id/payslips', asyncHandler(async (req, res) => {
  const { page = 1, limit = 50, search } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const offset = (pageNum - 1) * limitNum;

  const runCheck = await query(
    'SELECT id FROM payroll_runs WHERE id = $1 AND company_id = $2',
    [req.params.id, req.user.companyId]
  );
  if (runCheck.rows.length === 0) {
    throw new ApiError(404, 'Payroll run not found');
  }

  const conditions = ['p.payroll_run_id = $1'];
  const params = [req.params.id];
  let paramIdx = 2;

  if (search) {
    conditions.push(`(p.employee_name ILIKE $${paramIdx} OR p.employee_number ILIKE $${paramIdx})`);
    params.push(`%${search}%`);
    paramIdx++;
  }

  const whereClause = conditions.join(' AND ');

  const countResult = await query(`SELECT COUNT(*) FROM payslips p WHERE ${whereClause}`, params);

  const result = await query(
    `SELECT p.* FROM payslips p WHERE ${whereClause}
     ORDER BY p.employee_name ASC
     LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
    [...params, limitNum, offset]
  );

  const total = parseInt(countResult.rows[0].count, 10);

  res.json({
    success: true,
    data: result.rows,
    pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
  });
}));

// ─── GET /api/payroll/payslips/:id ──────────────────────────────────────────
router.get('/payslips/:id', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT p.*, pr.run_number, pr.status as run_status
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE p.id = $1 AND pr.company_id = $2`,
    [req.params.id, req.user.companyId]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Payslip not found');
  }

  res.json({
    success: true,
    data: result.rows[0],
  });
}));

// ─── POST /api/payroll/payslips/:id/email ───────────────────────────────────
router.post('/payslips/:id/email', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PAYROLL_OFFICER), asyncHandler(async (req, res) => {
  const payslipResult = await query(
    `SELECT p.*, e.email as employee_email, c.name as company_name, c.pin as company_pin
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     JOIN employees e ON p.employee_id = e.id
     JOIN companies c ON pr.company_id = c.id
     WHERE p.id = $1 AND pr.company_id = $2`,
    [req.params.id, req.user.companyId]
  );

  if (payslipResult.rows.length === 0) {
    throw new ApiError(404, 'Payslip not found');
  }

  const payslip = payslipResult.rows[0];

  if (!payslip.employee_email) {
    throw new ApiError(400, 'Employee has no email address');
  }

  const emailResult = await sendPayslipEmail({
    to: payslip.employee_email,
    employeeName: payslip.employee_name,
    payslip: {
      employeeName: payslip.employee_name,
      employeeNumber: payslip.employee_number,
      department: payslip.department,
      designation: payslip.designation,
      period_start: payslip.period_start,
      period_end: payslip.period_end,
      payDate: payslip.pay_date,
      basicSalary: payslip.basic_salary,
      grossSalary: payslip.gross_salary,
      totalDeductions: payslip.total_deductions,
      netSalary: payslip.net_salary,
      overtimeHours: 0,
      leaveDays: 0,
    },
    company: { name: payslip.company_name, pin: payslip.company_pin },
  });

  if (emailResult.success) {
    await query(
      'UPDATE payslips SET is_emailed = true, emailed_at = NOW(), updated_at = NOW() WHERE id = $1',
      [req.params.id]
    );
  }

  res.json({
    success: true,
    data: emailResult,
  });
}));

// ─── POST /api/payroll/calculate ────────────────────────────────────────────
router.post('/calculate', asyncHandler(async (req, res) => {
  const { employee_id, basic_salary, allowances, deductions, benefits, overtime_hours, leave_days } = req.body;

  if (!employee_id && basic_salary === undefined) {
    throw new ApiError(400, 'Either employee_id or basic_salary is required');
  }

  let employee;

  if (employee_id) {
    const empResult = await query(
      `SELECT e.*, d.name as department_name, des.title as designation_name
       FROM employees e
       LEFT JOIN departments d ON e.department_id = d.id
       LEFT JOIN designations des ON e.designation_id = des.id
       WHERE e.id = $1 AND e.company_id = $2`,
      [employee_id, req.user.companyId]
    );

    if (empResult.rows.length === 0) {
      throw new ApiError(404, 'Employee not found');
    }
    employee = empResult.rows[0];
  } else {
    employee = {
      id: null,
      employee_number: 'PREVIEW',
      first_name: req.body.first_name || 'Preview',
      last_name: req.body.last_name || 'Employee',
      basic_salary: basic_salary,
      insurance_premium: req.body.insurance_premium || 0,
      is_disabled: req.body.is_disabled || false,
      has_mortgage: req.body.has_mortgage || false,
      retirement_contribution: req.body.retirement_contribution || 0,
      department_name: null,
      designation_name: null,
    };
  }

  const payrollInputs = {
    allowances: allowances || [],
    deductions: deductions || [],
    benefits: benefits || [],
    overtimeHours: overtime_hours || 0,
    leaveDays: leave_days || 0,
  };

  // Fetch company settings
  const settingsResult = await query(
    "SELECT setting_value FROM system_settings WHERE company_id = $1 AND setting_key = 'payroll'",
    [req.user.companyId]
  );
  const settings = settingsResult.rows.length > 0 ? settingsResult.rows[0].setting_value : {};

  const result = processPayroll(employee, payrollInputs, settings);

  res.json({
    success: true,
    data: result,
  });
}));

module.exports = router;
