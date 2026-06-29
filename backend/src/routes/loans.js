'use strict';

const express = require('express');
const { query } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { createAuditLog } = require('../middleware/audit');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

// ─── GET /api/loans ─────────────────────────────────────────────────────────
router.get('/', asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, status, employee_id } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const offset = (pageNum - 1) * limitNum;

  const isAdmin = [ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PAYROLL_OFFICER].includes(req.user.role);

  const conditions = [];
  const params = [];
  let paramIdx = 1;

  if (isAdmin) {
    conditions.push(`e.company_id = $${paramIdx}`);
    params.push(req.user.companyId);
    paramIdx++;
  } else {
    conditions.push(`lr.employee_id = $${paramIdx}`);
    params.push(req.user.employeeId || '');
    paramIdx++;
  }

  if (status) {
    conditions.push(`lr.status = $${paramIdx}`);
    params.push(status);
    paramIdx++;
  }

  if (employee_id && isAdmin) {
    conditions.push(`lr.employee_id = $${paramIdx}`);
    params.push(employee_id);
    paramIdx++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await query(
    `SELECT COUNT(*) FROM loan_requests lr JOIN employees e ON lr.employee_id = e.id ${whereClause}`,
    params
  );

  const result = await query(
    `SELECT lr.*, e.first_name, e.last_name, e.employee_number,
            CONCAT(a.first_name, ' ', a.last_name) as approved_by_name
     FROM loan_requests lr
     JOIN employees e ON lr.employee_id = e.id
     LEFT JOIN employees a ON lr.approved_by = a.id
     ${whereClause}
     ORDER BY lr.created_at DESC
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

// ─── GET /api/loans/:id ─────────────────────────────────────────────────────
router.get('/:id', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT lr.*, e.first_name, e.last_name, e.employee_number, e.basic_salary
     FROM loan_requests lr
     JOIN employees e ON lr.employee_id = e.id
     WHERE lr.id = $1`,
    [req.params.id]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Loan not found');
  }

  // Get payment history
  const payments = await query(
    `SELECT lp.*, p.period_start, p.period_end
     FROM loan_payments lp
     LEFT JOIN payslips p ON lp.payslip_id = p.id
     WHERE lp.loan_id = $1
     ORDER BY lp.payment_date ASC`,
    [req.params.id]
  );

  res.json({ success: true, data: { ...result.rows[0], payments: payments.rows } });
}));

// ─── POST /api/loans ────────────────────────────────────────────────────────
router.post('/', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PAYROLL_OFFICER), asyncHandler(async (req, res) => {
  const { employee_id, loan_type, amount, interest_rate, monthly_deduction, start_date, end_date } = req.body;

  if (!employee_id || !loan_type || !amount || !monthly_deduction || !start_date) {
    throw new ApiError(400, 'employee_id, loan_type, amount, monthly_deduction, and start_date are required');
  }

  // Validate employee
  const empCheck = await query(
    'SELECT id, basic_salary FROM employees WHERE id = $1 AND company_id = $2 AND is_active = true',
    [employee_id, req.user.companyId]
  );
  if (empCheck.rows.length === 0) {
    throw new ApiError(404, 'Employee not found');
  }

  // Validate deduction doesn't exceed 1/3 of salary (Kenya rule)
  const maxDeduction = parseFloat(empCheck.rows[0].basic_salary) / 3;
  if (parseFloat(monthly_deduction) > maxDeduction) {
    throw new ApiError(400, `Monthly deduction cannot exceed KES ${maxDeduction.toFixed(2)} (1/3 of basic salary)`);
  }

  const totalAmount = parseFloat(amount);
  const totalPayments = Math.ceil(totalAmount / parseFloat(monthly_deduction));

  const result = await query(
    `INSERT INTO loan_requests (employee_id, loan_type, amount, interest_rate, monthly_deduction, start_date, end_date, remaining_balance, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'pending')
     RETURNING *`,
    [employee_id, loan_type, totalAmount, interest_rate || 0, monthly_deduction, start_date, end_date || null, totalAmount]
  );

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'CREATE',
    entityType: 'loan_request',
    entityId: result.rows[0].id,
    newValues: { employee_id, loan_type, amount, monthly_deduction },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.status(201).json({
    success: true,
    data: {
      ...result.rows[0],
      total_payments: totalPayments,
    },
  });
}));

// ─── PUT /api/loans/:id/approve ─────────────────────────────────────────────
router.put('/:id/approve', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { id } = req.params;

  const empResult = await query('SELECT id FROM employees WHERE id = (SELECT employee_id FROM users WHERE id = $1)', [req.user.id]);

  const result = await query(
    "UPDATE loan_requests SET status = 'approved', approved_by = $1, approved_at = NOW(), updated_at = NOW() WHERE id = $2 AND status = 'pending' RETURNING *",
    [empResult.rows[0]?.id || null, id]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Loan not found or already processed');
  }

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'APPROVE',
    entityType: 'loan_request',
    entityId: id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({ success: true, data: result.rows[0] });
}));

// ─── PUT /api/loans/:id/reject ──────────────────────────────────────────────
router.put('/:id/reject', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { id } = req.params;

  const result = await query(
    "UPDATE loan_requests SET status = 'rejected', updated_at = NOW() WHERE id = $1 AND status = 'pending' RETURNING *",
    [id]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Loan not found or already processed');
  }

  res.json({ success: true, data: result.rows[0] });
}));

// ─── POST /api/loans/:id/payment ────────────────────────────────────────────
router.post('/:id/payment', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PAYROLL_OFFICER), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { amount, payment_date, payslip_id } = req.body;

  if (!amount || !payment_date) {
    throw new ApiError(400, 'amount and payment_date are required');
  }

  const loanResult = await query(
    "SELECT * FROM loan_requests WHERE id = $1 AND status = 'approved' AND remaining_balance > 0",
    [id]
  );

  if (loanResult.rows.length === 0) {
    throw new ApiError(404, 'Active loan not found');
  }

  const loan = loanResult.rows[0];
  const paymentAmount = parseFloat(amount);

  if (paymentAmount > parseFloat(loan.remaining_balance)) {
    throw new ApiError(400, `Payment cannot exceed remaining balance of KES ${loan.remaining_balance}`);
  }

  const newBalance = parseFloat(loan.remaining_balance) - paymentAmount;

  await query('INSERT INTO loan_payments (loan_id, amount, payment_date, payslip_id) VALUES ($1, $2, $3, $4)', [id, paymentAmount, payment_date, payslip_id || null]);

  await query(
    'UPDATE loan_requests SET remaining_balance = $1, updated_at = NOW() WHERE id = $2',
    [newBalance, id]
  );

  res.json({
    success: true,
    data: { loan_id: id, payment_amount: paymentAmount, remaining_balance: newBalance },
  });
}));

// ─── GET /api/loans/schedule/:id ────────────────────────────────────────────
router.get('/schedule/:id', asyncHandler(async (req, res) => {
  const loanResult = await query('SELECT * FROM loan_requests WHERE id = $1', [req.params.id]);

  if (loanResult.rows.length === 0) {
    throw new ApiError(404, 'Loan not found');
  }

  const loan = loanResult.rows[0];
  const totalAmount = parseFloat(loan.amount);
  const monthlyDeduction = parseFloat(loan.monthly_deduction);
  const startDate = new Date(loan.start_date);

  // Generate amortization schedule
  const schedule = [];
  let balance = totalAmount;
  let month = 0;

  while (balance > 0 && month < 120) { // Max 10 years
    month++;
    const interest = balance * (parseFloat(loan.interest_rate || 0) / 100 / 12);
    const principal = Math.min(monthlyDeduction - interest, balance);
    balance = Math.max(0, balance - principal);

    const paymentDate = new Date(startDate);
    paymentDate.setMonth(paymentDate.getMonth() + month);

    schedule.push({
      month,
      payment_date: paymentDate.toISOString().split('T')[0],
      payment: Math.round((principal + interest) * 100) / 100,
      principal: Math.round(principal * 100) / 100,
      interest: Math.round(interest * 100) / 100,
      balance: Math.round(balance * 100) / 100,
    });
  }

  res.json({
    success: true,
    data: {
      loan: {
        id: loan.id,
        amount: totalAmount,
        interest_rate: loan.interest_rate,
        monthly_deduction: monthlyDeduction,
        start_date: loan.start_date,
        remaining_balance: loan.remaining_balance,
      },
      schedule,
    },
  });
}));

module.exports = router;
