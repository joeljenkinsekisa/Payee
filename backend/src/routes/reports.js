'use strict';

const express = require('express');
const { query } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

// Helper: get date range params
function getDateRange(req) {
  const { start_date, end_date, year, month } = req.query;
  if (start_date && end_date) return { start: start_date, end: end_date };
  if (year && month) {
    const start = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();
    const end = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return { start, end };
  }
  // Default: current month
  const now = new Date();
  const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const end = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { start, end };
}

// ─── GET /api/reports/payroll-summary ────────────────────────────────────────
router.get('/payroll-summary', asyncHandler(async (req, res) => {
  const { start, end } = getDateRange(req);

  const result = await query(
    `SELECT
        COUNT(DISTINCT p.employee_id) as employee_count,
        COALESCE(SUM(p.gross_salary), 0) as total_gross,
        COALESCE(SUM(p.total_deductions), 0) as total_deductions,
        COALESCE(SUM(p.net_salary), 0) as total_net,
        COALESCE(SUM(p.paye), 0) as total_paye,
        COALESCE(SUM(p.nssf_employee), 0) as total_nssf_employee,
        COALESCE(SUM(p.nssf_employer), 0) as total_nssf_employer,
        COALESCE(SUM(p.sha_employee), 0) as total_sha_employee,
        COALESCE(SUM(p.sha_employer), 0) as total_sha_employer,
        COALESCE(SUM(p.housing_levy_employee), 0) as total_housing_levy_employee,
        COALESCE(SUM(p.housing_levy_employer), 0) as total_housing_levy_employer,
        COALESCE(SUM(p.total_employer_cost), 0) as total_employer_cost,
        ROUND(AVG(p.gross_salary), 2) as avg_gross,
        ROUND(AVG(p.net_salary), 2) as avg_net,
        ROUND(AVG(p.paye), 2) as avg_paye
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE pr.company_id = $1 AND p.period_start >= $2 AND p.period_start <= $3 AND pr.status IN ('processed', 'approved', 'paid')`,
    [req.user.companyId, start, end]
  );

  res.json({ success: true, data: result.rows[0] });
}));

// ─── GET /api/reports/department-payroll ──────────────────────────────────────
router.get('/department-payroll', asyncHandler(async (req, res) => {
  const { start, end } = getDateRange(req);

  const result = await query(
    `SELECT
        p.department,
        COUNT(DISTINCT p.employee_id) as employee_count,
        COALESCE(SUM(p.gross_salary), 0) as total_gross,
        COALESCE(SUM(p.total_deductions), 0) as total_deductions,
        COALESCE(SUM(p.net_salary), 0) as total_net,
        COALESCE(SUM(p.paye), 0) as total_paye,
        ROUND(AVG(p.gross_salary), 2) as avg_gross,
        ROUND(AVG(p.net_salary), 2) as avg_net
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE pr.company_id = $1 AND p.period_start >= $2 AND p.period_start <= $3 AND pr.status IN ('processed', 'approved', 'paid')
     GROUP BY p.department
     ORDER BY total_gross DESC`,
    [req.user.companyId, start, end]
  );

  res.json({ success: true, data: result.rows });
}));

// ─── GET /api/reports/tax-analysis ───────────────────────────────────────────
router.get('/tax-analysis', asyncHandler(async (req, res) => {
  const { start, end } = getDateRange(req);

  const result = await query(
    `SELECT
        p.employee_name,
        p.employee_number,
        p.gross_salary,
        p.taxable_income,
        p.tax_before_relief,
        p.personal_relief,
        p.insurance_relief,
        p.paye,
        CASE WHEN p.gross_salary > 0 THEN ROUND((p.paye / p.gross_salary) * 100, 2) ELSE 0 END as effective_rate
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE pr.company_id = $1 AND p.period_start >= $2 AND p.period_start <= $3 AND pr.status IN ('processed', 'approved', 'paid')
     ORDER BY p.paye DESC`,
    [req.user.companyId, start, end]
  );

  const summary = await query(
    `SELECT
        COUNT(*) as count,
        COALESCE(SUM(p.paye), 0) as total_paye,
        COALESCE(AVG(p.paye), 0) as avg_paye,
        COALESCE(MAX(p.paye), 0) as max_paye,
        COALESCE(MIN(p.paye), 0) as min_paye
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE pr.company_id = $1 AND p.period_start >= $2 AND p.period_start <= $3 AND pr.status IN ('processed', 'approved', 'paid')`,
    [req.user.companyId, start, end]
  );

  res.json({ success: true, data: { employees: result.rows, summary: summary.rows[0] } });
}));

// ─── GET /api/reports/nssf-analysis ──────────────────────────────────────────
router.get('/nssf-analysis', asyncHandler(async (req, res) => {
  const { start, end } = getDateRange(req);

  const result = await query(
    `SELECT
        p.employee_name,
        p.employee_number,
        p.gross_salary,
        p.nssf_employee as employee_contribution,
        p.nssf_employer as employer_contribution,
        (p.nssf_employee + p.nssf_employer) as total_contribution
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE pr.company_id = $1 AND p.period_start >= $2 AND p.period_start <= $3 AND pr.status IN ('processed', 'approved', 'paid')
     ORDER BY p.nssf_employee DESC`,
    [req.user.companyId, start, end]
  );

  const summary = await query(
    `SELECT
        COALESCE(SUM(p.nssf_employee), 0) as total_employee,
        COALESCE(SUM(p.nssf_employer), 0) as total_employer,
        COALESCE(SUM(p.nssf_employee + p.nssf_employer), 0) as total_combined
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE pr.company_id = $1 AND p.period_start >= $2 AND p.period_start <= $3 AND pr.status IN ('processed', 'approved', 'paid')`,
    [req.user.companyId, start, end]
  );

  res.json({ success: true, data: { employees: result.rows, summary: summary.rows[0] } });
}));

// ─── GET /api/reports/sha-analysis ───────────────────────────────────────────
router.get('/sha-analysis', asyncHandler(async (req, res) => {
  const { start, end } = getDateRange(req);

  const result = await query(
    `SELECT
        p.employee_name,
        p.employee_number,
        p.gross_salary,
        p.sha_employee as employee_contribution,
        p.sha_employer as employer_contribution,
        (p.sha_employee + p.sha_employer) as total_contribution
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE pr.company_id = $1 AND p.period_start >= $2 AND p.period_start <= $3 AND pr.status IN ('processed', 'approved', 'paid')
     ORDER BY p.sha_employee DESC`,
    [req.user.companyId, start, end]
  );

  const summary = await query(
    `SELECT
        COALESCE(SUM(p.sha_employee), 0) as total_employee,
        COALESCE(SUM(p.sha_employer), 0) as total_employer,
        COALESCE(SUM(p.sha_employee + p.sha_employer), 0) as total_combined
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE pr.company_id = $1 AND p.period_start >= $2 AND p.period_start <= $3 AND pr.status IN ('processed', 'approved', 'paid')`,
    [req.user.companyId, start, end]
  );

  res.json({ success: true, data: { employees: result.rows, summary: summary.rows[0] } });
}));

// ─── GET /api/reports/housing-levy-analysis ──────────────────────────────────
router.get('/housing-levy-analysis', asyncHandler(async (req, res) => {
  const { start, end } = getDateRange(req);

  const result = await query(
    `SELECT
        p.employee_name,
        p.employee_number,
        p.gross_salary,
        p.housing_levy_employee as employee_contribution,
        p.housing_levy_employer as employer_contribution,
        (p.housing_levy_employee + p.housing_levy_employer) as total_contribution
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE pr.company_id = $1 AND p.period_start >= $2 AND p.period_start <= $3 AND pr.status IN ('processed', 'approved', 'paid')
     ORDER BY p.housing_levy_employee DESC`,
    [req.user.companyId, start, end]
  );

  const summary = await query(
    `SELECT
        COALESCE(SUM(p.housing_levy_employee), 0) as total_employee,
        COALESCE(SUM(p.housing_levy_employer), 0) as total_employer,
        COALESCE(SUM(p.housing_levy_employee + p.housing_levy_employer), 0) as total_combined
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE pr.company_id = $1 AND p.period_start >= $2 AND p.period_start <= $3 AND pr.status IN ('processed', 'approved', 'paid')`,
    [req.user.companyId, start, end]
  );

  res.json({ success: true, data: { employees: result.rows, summary: summary.rows[0] } });
}));

// ─── GET /api/reports/employer-costs ─────────────────────────────────────────
router.get('/employer-costs', asyncHandler(async (req, res) => {
  const { start, end } = getDateRange(req);

  const result = await query(
    `SELECT
        p.department,
        COUNT(DISTINCT p.employee_id) as employee_count,
        COALESCE(SUM(p.gross_salary), 0) as total_gross,
        COALESCE(SUM(p.nssf_employer), 0) as nssf,
        COALESCE(SUM(p.sha_employer), 0) as sha,
        COALESCE(SUM(p.housing_levy_employer), 0) as housing_levy,
        COALESCE(SUM(p.total_employer_cost), 0) as total_cost
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE pr.company_id = $1 AND p.period_start >= $2 AND p.period_start <= $3 AND pr.status IN ('processed', 'approved', 'paid')
     GROUP BY p.department
     ORDER BY total_cost DESC`,
    [req.user.companyId, start, end]
  );

  res.json({ success: true, data: result.rows });
}));

// ─── GET /api/reports/salary-distribution ────────────────────────────────────
router.get('/salary-distribution', asyncHandler(async (req, res) => {
  const ranges = [
    { label: '< 25,000', min: 0, max: 25000 },
    { label: '25,000 - 50,000', min: 25000, max: 50000 },
    { label: '50,000 - 100,000', min: 50000, max: 100000 },
    { label: '100,000 - 200,000', min: 100000, max: 200000 },
    { label: '200,000 - 500,000', min: 200000, max: 500000 },
    { label: '> 500,000', min: 500000, max: Infinity },
  ];

  const result = await query(
    `SELECT basic_salary FROM employees WHERE company_id = $1 AND is_active = true AND employment_status = 'active'`,
    [req.user.companyId]
  );

  const distribution = ranges.map((range) => {
    const count = result.rows.filter((r) => {
      const salary = parseFloat(r.basic_salary);
      return salary >= range.min && salary < range.max;
    }).length;
    return { range: range.label, count };
  });

  res.json({ success: true, data: distribution });
}));

// ─── GET /api/reports/monthly-comparison ──────────────────────────────────────
router.get('/monthly-comparison', asyncHandler(async (req, res) => {
  const { year = new Date().getFullYear() } = req.query;

  const result = await query(
    `SELECT
        EXTRACT(MONTH FROM p.period_start) as month,
        COUNT(DISTINCT p.employee_id) as employee_count,
        COALESCE(SUM(p.gross_salary), 0) as total_gross,
        COALESCE(SUM(p.total_deductions), 0) as total_deductions,
        COALESCE(SUM(p.net_salary), 0) as total_net,
        COALESCE(SUM(p.paye), 0) as total_paye
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE pr.company_id = $1 AND EXTRACT(YEAR FROM p.period_start) = $2 AND pr.status IN ('processed', 'approved', 'paid')
     GROUP BY EXTRACT(MONTH FROM p.period_start)
     ORDER BY month ASC`,
    [req.user.companyId, parseInt(year, 10)]
  );

  res.json({ success: true, data: result.rows });
}));

// ─── GET /api/reports/yearly-comparison ───────────────────────────────────────
router.get('/yearly-comparison', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT
        EXTRACT(YEAR FROM p.period_start) as year,
        COUNT(DISTINCT p.employee_id) as employee_count,
        COALESCE(SUM(p.gross_salary), 0) as total_gross,
        COALESCE(SUM(p.total_deductions), 0) as total_deductions,
        COALESCE(SUM(p.net_salary), 0) as total_net,
        COALESCE(SUM(p.paye), 0) as total_paye
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE pr.company_id = $1 AND pr.status IN ('processed', 'approved', 'paid')
     GROUP BY EXTRACT(YEAR FROM p.period_start)
     ORDER BY year ASC`,
    [req.user.companyId]
  );

  res.json({ success: true, data: result.rows });
}));

// ─── GET /api/reports/dashboard ──────────────────────────────────────────────
router.get('/dashboard', asyncHandler(async (req, res) => {
  // Current month
  const now = new Date();
  const currentMonthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const currentMonthEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()}`;

  // Previous month
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthStart = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}-01`;
  const prevMonthEnd = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}-${new Date(prevDate.getFullYear(), prevDate.getMonth() + 1, 0).getDate()}`;

  const [employeeCount, currentMonth, prevMonth, pendingLeaves, pendingLoans] = await Promise.all([
    query('SELECT COUNT(*) as count FROM employees WHERE company_id = $1 AND is_active = true', [req.user.companyId]),
    query(
      `SELECT COALESCE(SUM(p.gross_salary), 0) as total_gross, COALESCE(SUM(p.net_salary), 0) as total_net,
              COALESCE(SUM(p.paye), 0) as total_paye, COUNT(DISTINCT p.employee_id) as employee_count
       FROM payslips p JOIN payroll_runs pr ON p.payroll_run_id = pr.id
       WHERE pr.company_id = $1 AND p.period_start >= $2 AND p.period_start <= $3 AND pr.status IN ('processed', 'approved', 'paid')`,
      [req.user.companyId, currentMonthStart, currentMonthEnd]
    ),
    query(
      `SELECT COALESCE(SUM(p.gross_salary), 0) as total_gross, COALESCE(SUM(p.net_salary), 0) as total_net
       FROM payslips p JOIN payroll_runs pr ON p.payroll_run_id = pr.id
       WHERE pr.company_id = $1 AND p.period_start >= $2 AND p.period_start <= $3 AND pr.status IN ('processed', 'approved', 'paid')`,
      [req.user.companyId, prevMonthStart, prevMonthEnd]
    ),
    query(
      "SELECT COUNT(*) as count FROM leave_requests lr JOIN employees e ON lr.employee_id = e.id WHERE e.company_id = $1 AND lr.status = 'pending'",
      [req.user.companyId]
    ),
    query(
      "SELECT COUNT(*) as count FROM loan_requests lr JOIN employees e ON lr.employee_id = e.id WHERE e.company_id = $1 AND lr.status = 'pending'",
      [req.user.companyId]
    ),
  ]);

  const curr = currentMonth.rows[0];
  const prev = prevMonth.rows[0];
  const grossChange = prev.total_gross > 0 ? ((curr.total_gross - prev.total_gross) / prev.total_gross * 100).toFixed(1) : 0;

  res.json({
    success: true,
    data: {
      active_employees: parseInt(employeeCount.rows[0].count, 10),
      current_month: {
        total_gross: parseFloat(curr.total_gross),
        total_net: parseFloat(curr.total_net),
        total_paye: parseFloat(curr.total_paye),
        employee_count: parseInt(curr.employee_count, 10),
      },
      gross_change_pct: parseFloat(grossChange),
      pending_leave_requests: parseInt(pendingLeaves.rows[0].count, 10),
      pending_loan_requests: parseInt(pendingLoans.rows[0].count, 10),
    },
  });
}));

module.exports = router;
