'use strict';

const express = require('express');
const { query } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { createAuditLog } = require('../middleware/audit');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

// ─── GET /api/leave/types ───────────────────────────────────────────────────
router.get('/types', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT * FROM system_settings WHERE company_id = $1 AND setting_key = 'leave_types'
     UNION ALL
     SELECT * FROM system_settings WHERE setting_key = 'leave_types' AND company_id = (SELECT id FROM companies LIMIT 1)`,
    [req.user.companyId]
  );

  // Default leave types if none configured
  const defaultTypes = [
    { name: 'Annual Leave', days: 21, code: 'annual' },
    { name: 'Sick Leave', days: 7, code: 'sick' },
    { name: 'Maternity Leave', days: 90, code: 'maternity' },
    { name: 'Paternity Leave', days: 14, code: 'paternity' },
    { name: 'Compassionate Leave', days: 5, code: 'compassionate' },
    { name: 'Study Leave', days: 10, code: 'study' },
  ];

  const leaveTypes = result.rows.length > 0
    ? (result.rows[0].setting_value?.types || defaultTypes)
    : defaultTypes;

  res.json({ success: true, data: leaveTypes });
}));

// ─── PUT /api/leave/types ───────────────────────────────────────────────────
router.put('/types', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { types } = req.body;

  if (!Array.isArray(types)) {
    throw new ApiError(400, 'types must be an array');
  }

  await query(
    `INSERT INTO system_settings (company_id, setting_key, setting_value, description)
     VALUES ($1, 'leave_types', $2, 'Leave type configurations')
     ON CONFLICT (company_id, setting_key) DO UPDATE SET setting_value = $2, updated_at = NOW()`,
    [req.user.companyId, JSON.stringify({ types })]
  );

  res.json({ success: true, data: { message: 'Leave types updated', types } });
}));

// ─── POST /api/leave/apply ──────────────────────────────────────────────────
router.post('/apply', asyncHandler(async (req, res) => {
  const { leave_type, start_date, end_date, reason } = req.body;

  if (!leave_type || !start_date || !end_date) {
    throw new ApiError(400, 'leave_type, start_date, and end_date are required');
  }

  // Get employee ID from user
  const empResult = await query(
    'SELECT id, company_id FROM employees WHERE id = (SELECT employee_id FROM users WHERE id = $1) AND is_active = true',
    [req.user.id]
  );

  if (empResult.rows.length === 0) {
    throw new ApiError(404, 'Employee record not found');
  }

  const employee = empResult.rows[0];

  // Calculate working days between dates
  const start = new Date(start_date);
  const end = new Date(end_date);
  if (end < start) {
    throw new ApiError(400, 'End date must be after start date');
  }

  let days = 0;
  const current = new Date(start);
  while (current <= end) {
    const dayOfWeek = current.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      days++;
    }
    current.setDate(current.getDate() + 1);
  }

  if (days <= 0) {
    throw new ApiError(400, 'Leave period must include at least one working day');
  }

  // Check leave balance
  const currentYear = new Date().getFullYear();
  const balanceResult = await query(
    `SELECT COALESCE(balance, 0) as balance, COALESCE(entitled, 0) as entitled
     FROM leave_balances
     WHERE employee_id = $1 AND leave_type = $2 AND year = $3`,
    [employee.id, leave_type, currentYear]
  );

  const balance = balanceResult.rows.length > 0 ? parseFloat(balanceResult.rows[0].balance) : 21;

  // Check pending + approved leaves this year
  const takenResult = await query(
    `SELECT COALESCE(SUM(days), 0) as taken
     FROM leave_requests
     WHERE employee_id = $1 AND leave_type = $2
     AND EXTRACT(YEAR FROM start_date) = $3 AND status IN ('pending', 'approved')`,
    [employee.id, leave_type, currentYear]
  );

  const taken = parseFloat(takenResult.rows[0].taken);

  if (taken + days > balance) {
    throw new ApiError(400, `Insufficient leave balance. Available: ${balance - taken} days, Requested: ${days} days`);
  }

  const result = await query(
    `INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, days, reason, status)
     VALUES ($1, $2, $3, $4, $5, $6, 'pending')
     RETURNING *`,
    [employee.id, leave_type, start_date, end_date, days, reason || null]
  );

  await createAuditLog({
    companyId: employee.company_id,
    userId: req.user.id,
    action: 'CREATE',
    entityType: 'leave_request',
    entityId: result.rows[0].id,
    newValues: { leave_type, start_date, end_date, days },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.status(201).json({ success: true, data: result.rows[0] });
}));

// ─── GET /api/leave/requests ────────────────────────────────────────────────
router.get('/requests', asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, status, employee_id, leave_type } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const offset = (pageNum - 1) * limitNum;

  const conditions = ['e.company_id = $1'];
  const params = [req.user.companyId];
  let paramIdx = 2;

  // Non-admin users can only see their own requests
  const isAdmin = [ROLES.SUPER_ADMIN, ROLES.HR_MANAGER].includes(req.user.role);
  if (!isAdmin || req.query.my === 'true') {
    conditions.push(`lr.employee_id = $${paramIdx}`);
    params.push(req.user.employeeId || req.user.id);
    paramIdx++;
  } else if (employee_id) {
    conditions.push(`lr.employee_id = $${paramIdx}`);
    params.push(employee_id);
    paramIdx++;
  }

  if (status) {
    conditions.push(`lr.status = $${paramIdx}`);
    params.push(status);
    paramIdx++;
  }

  if (leave_type) {
    conditions.push(`lr.leave_type = $${paramIdx}`);
    params.push(leave_type);
    paramIdx++;
  }

  const whereClause = conditions.join(' AND ');

  const countResult = await query(
    `SELECT COUNT(*) FROM leave_requests lr JOIN employees e ON lr.employee_id = e.id WHERE ${whereClause}`,
    params
  );

  const result = await query(
    `SELECT lr.*, e.first_name, e.last_name, e.employee_number,
            CONCAT(a.first_name, ' ', a.last_name) as approved_by_name
     FROM leave_requests lr
     JOIN employees e ON lr.employee_id = e.id
     LEFT JOIN employees a ON lr.approved_by = a.id
     WHERE ${whereClause}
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

// ─── PUT /api/leave/requests/:id/approve ────────────────────────────────────
router.put('/requests/:id/approve', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Get employee ID of approver
  const approverResult = await query(
    'SELECT id FROM employees WHERE id = (SELECT employee_id FROM users WHERE id = $1)',
    [req.user.id]
  );

  const result = await query(
    "UPDATE leave_requests SET status = 'approved', approved_by = $1, approved_at = NOW(), updated_at = NOW() WHERE id = $2 AND status = 'pending' RETURNING *",
    [approverResult.rows[0]?.id || null, id]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Leave request not found or already processed');
  }

  const leave = result.rows[0];

  // Update leave balance
  const currentYear = new Date().getFullYear();
  await query(
    `INSERT INTO leave_balances (employee_id, leave_type, year, entitled, taken, balance)
     VALUES ($1, $2, $3, 21, $4, 21 - $4)
     ON CONFLICT (employee_id, leave_type, year) DO UPDATE
     SET taken = leave_balances.taken + $4, balance = leave_balances.balance - $4, updated_at = NOW()`,
    [leave.employee_id, leave.leave_type, currentYear, parseFloat(leave.days)]
  );

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'APPROVE',
    entityType: 'leave_request',
    entityId: id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({ success: true, data: result.rows[0] });
}));

// ─── PUT /api/leave/requests/:id/reject ─────────────────────────────────────
router.put('/requests/:id/reject', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  const result = await query(
    "UPDATE leave_requests SET status = 'rejected', updated_at = NOW() WHERE id = $1 AND status = 'pending' RETURNING *",
    [id]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Leave request not found or already processed');
  }

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'REJECT',
    entityType: 'leave_request',
    entityId: id,
    newValues: { reason },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({ success: true, data: result.rows[0] });
}));

// ─── GET /api/leave/balance/:employeeId ──────────────────────────────────────
router.get('/balance/:employeeId', asyncHandler(async (req, res) => {
  const { employeeId } = req.params;
  const currentYear = new Date().getFullYear();

  // Check access: admin or same employee
  const empResult = await query(
    'SELECT id, company_id FROM employees WHERE id = $1',
    [employeeId]
  );

  if (empResult.rows.length === 0) {
    throw new ApiError(404, 'Employee not found');
  }

  const isAdmin = [ROLES.SUPER_ADMIN, ROLES.HR_MANAGER].includes(req.user.role);
  if (!isAdmin && req.user.employeeId !== employeeId) {
    throw new ApiError(403, 'Access denied');
  }

  const result = await query(
    `SELECT leave_type, entitled, taken, carried_over, balance
     FROM leave_balances
     WHERE employee_id = $1 AND year = $2`,
    [employeeId, currentYear]
  );

  // Default balances if none exist
  const leaveTypes = ['annual', 'sick', 'maternity', 'paternity', 'compassionate'];
  const defaultDays = { annual: 21, sick: 7, maternity: 90, paternity: 14, compassionate: 5 };

  const balances = leaveTypes.map((type) => {
    const existing = result.rows.find((r) => r.leave_type === type);
    return existing || {
      leave_type: type,
      entitled: defaultDays[type],
      taken: 0,
      carried_over: 0,
      balance: defaultDays[type],
    };
  });

  res.json({ success: true, data: balances });
}));

module.exports = router;
