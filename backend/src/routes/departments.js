'use strict';

const express = require('express');
const { query } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { createAuditLog } = require('../middleware/audit');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

// ─── GET /api/departments ───────────────────────────────────────────────────
router.get('/', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT d.*, CONCAT(e.first_name, ' ', e.last_name) as head_name,
            (SELECT COUNT(*) FROM employees emp WHERE emp.department_id = d.id AND emp.is_active = true) as employee_count
     FROM departments d
     LEFT JOIN employees e ON d.head_id = e.id
     WHERE d.company_id = $1 AND d.is_active = true
     ORDER BY d.name ASC`,
    [req.user.companyId]
  );

  res.json({
    success: true,
    data: result.rows,
  });
}));

// ─── GET /api/departments/:id ───────────────────────────────────────────────
router.get('/:id', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT d.*, CONCAT(e.first_name, ' ', e.last_name) as head_name
     FROM departments d
     LEFT JOIN employees e ON d.head_id = e.id
     WHERE d.id = $1 AND d.company_id = $2`,
    [req.params.id, req.user.companyId]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Department not found');
  }

  // Get employees in department
  const employees = await query(
    `SELECT id, employee_number, first_name, last_name, email, designation_id, basic_salary
     FROM employees WHERE department_id = $1 AND is_active = true ORDER BY first_name`,
    [req.params.id]
  );

  res.json({
    success: true,
    data: {
      ...result.rows[0],
      employees: employees.rows,
    },
  });
}));

// ─── POST /api/departments ──────────────────────────────────────────────────
router.post('/', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { name, code, description, head_id, budget } = req.body;

  if (!name || !code) {
    throw new ApiError(400, 'name and code are required');
  }

  const result = await query(
    `INSERT INTO departments (company_id, name, code, description, head_id, budget)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [req.user.companyId, name, code, description || null, head_id || null, budget || 0]
  );

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'CREATE',
    entityType: 'department',
    entityId: result.rows[0].id,
    newValues: { name, code },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.status(201).json({
    success: true,
    data: result.rows[0],
  });
}));

// ─── PUT /api/departments/:id ───────────────────────────────────────────────
router.put('/:id', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, code, description, head_id, budget, is_active } = req.body;

  const existing = await query(
    'SELECT id FROM departments WHERE id = $1 AND company_id = $2',
    [id, req.user.companyId]
  );
  if (existing.rows.length === 0) {
    throw new ApiError(404, 'Department not found');
  }

  const setClauses = ['updated_at = NOW()'];
  const values = [];
  let paramIdx = 1;

  if (name !== undefined) { setClauses.push(`name = $${paramIdx}`); values.push(name); paramIdx++; }
  if (code !== undefined) { setClauses.push(`code = $${paramIdx}`); values.push(code); paramIdx++; }
  if (description !== undefined) { setClauses.push(`description = $${paramIdx}`); values.push(description); paramIdx++; }
  if (head_id !== undefined) { setClauses.push(`head_id = $${paramIdx}`); values.push(head_id); paramIdx++; }
  if (budget !== undefined) { setClauses.push(`budget = $${paramIdx}`); values.push(budget); paramIdx++; }
  if (is_active !== undefined) { setClauses.push(`is_active = $${paramIdx}`); values.push(is_active); paramIdx++; }

  values.push(id, req.user.companyId);

  const result = await query(
    `UPDATE departments SET ${setClauses.join(', ')} WHERE id = $${paramIdx} AND company_id = $${paramIdx + 1} RETURNING *`,
    values
  );

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'UPDATE',
    entityType: 'department',
    entityId: id,
    newValues: req.body,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({
    success: true,
    data: result.rows[0],
  });
}));

// ─── DELETE /api/departments/:id ────────────────────────────────────────────
router.delete('/:id', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { id } = req.params;

  const existing = await query(
    'SELECT id, name FROM departments WHERE id = $1 AND company_id = $2 AND is_active = true',
    [id, req.user.companyId]
  );
  if (existing.rows.length === 0) {
    throw new ApiError(404, 'Department not found');
  }

  // Check if department has employees
  const empCheck = await query(
    'SELECT COUNT(*) FROM employees WHERE department_id = $1 AND is_active = true',
    [id]
  );
  if (parseInt(empCheck.rows[0].count, 10) > 0) {
    throw new ApiError(400, 'Cannot delete department with active employees. Reassign them first.');
  }

  await query('UPDATE departments SET is_active = false, updated_at = NOW() WHERE id = $1', [id]);

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'DELETE',
    entityType: 'department',
    entityId: id,
    oldValues: existing.rows[0],
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({
    success: true,
    data: { message: 'Department deleted successfully' },
  });
}));

module.exports = router;
