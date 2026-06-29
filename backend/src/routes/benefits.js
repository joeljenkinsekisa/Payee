'use strict';

const express = require('express');
const { query } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { createAuditLog } = require('../middleware/audit');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

// ─── GET /api/benefits ──────────────────────────────────────────────────────
router.get('/', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT b.*,
            (SELECT COUNT(*) FROM employee_benefits eb WHERE eb.benefit_id = b.id AND eb.is_active = true) as assigned_count
     FROM benefits b
     WHERE b.company_id = $1 AND b.is_active = true
     ORDER BY b.name ASC`,
    [req.user.companyId]
  );

  res.json({ success: true, data: result.rows });
}));

// ─── GET /api/benefits/:id ──────────────────────────────────────────────────
router.get('/:id', asyncHandler(async (req, res) => {
  const result = await query(
    'SELECT * FROM benefits WHERE id = $1 AND company_id = $2',
    [req.params.id, req.user.companyId]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Benefit not found');
  }

  // Get assigned employees
  const assigned = await query(
    `SELECT eb.*, e.first_name, e.last_name, e.employee_number
     FROM employee_benefits eb
     JOIN employees e ON eb.employee_id = e.id
     WHERE eb.benefit_id = $1 AND eb.is_active = true`,
    [req.params.id]
  );

  res.json({ success: true, data: { ...result.rows[0], assigned_employees: assigned.rows } });
}));

// ─── POST /api/benefits ─────────────────────────────────────────────────────
router.post('/', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { name, code, description, type, taxable_value } = req.body;

  if (!name || !code || !type) {
    throw new ApiError(400, 'name, code, and type are required');
  }

  const validTypes = ['medical', 'life_insurance', 'transport', 'housing', 'education', 'other'];
  if (!validTypes.includes(type)) {
    throw new ApiError(400, `type must be one of: ${validTypes.join(', ')}`);
  }

  const result = await query(
    `INSERT INTO benefits (company_id, name, code, description, type, taxable_value)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [req.user.companyId, name, code, description || null, type, taxable_value || 0]
  );

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'CREATE',
    entityType: 'benefit',
    entityId: result.rows[0].id,
    newValues: { name, code, type },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.status(201).json({ success: true, data: result.rows[0] });
}));

// ─── PUT /api/benefits/:id ──────────────────────────────────────────────────
router.put('/:id', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, code, description, type, taxable_value, is_active } = req.body;

  const existing = await query('SELECT id FROM benefits WHERE id = $1 AND company_id = $2', [id, req.user.companyId]);
  if (existing.rows.length === 0) {
    throw new ApiError(404, 'Benefit not found');
  }

  const setClauses = ['updated_at = NOW()'];
  const values = [];
  let paramIdx = 1;

  if (name !== undefined) { setClauses.push(`name = $${paramIdx}`); values.push(name); paramIdx++; }
  if (code !== undefined) { setClauses.push(`code = $${paramIdx}`); values.push(code); paramIdx++; }
  if (description !== undefined) { setClauses.push(`description = $${paramIdx}`); values.push(description); paramIdx++; }
  if (type !== undefined) { setClauses.push(`type = $${paramIdx}`); values.push(type); paramIdx++; }
  if (taxable_value !== undefined) { setClauses.push(`taxable_value = $${paramIdx}`); values.push(taxable_value); paramIdx++; }
  if (is_active !== undefined) { setClauses.push(`is_active = $${paramIdx}`); values.push(is_active); paramIdx++; }

  values.push(id, req.user.companyId);

  const result = await query(
    `UPDATE benefits SET ${setClauses.join(', ')} WHERE id = $${paramIdx} AND company_id = $${paramIdx + 1} RETURNING *`,
    values
  );

  res.json({ success: true, data: result.rows[0] });
}));

// ─── DELETE /api/benefits/:id ───────────────────────────────────────────────
router.delete('/:id', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const existing = await query('SELECT id, name FROM benefits WHERE id = $1 AND company_id = $2', [req.params.id, req.user.companyId]);
  if (existing.rows.length === 0) {
    throw new ApiError(404, 'Benefit not found');
  }

  await query('UPDATE benefits SET is_active = false, updated_at = NOW() WHERE id = $1', [req.params.id]);

  res.json({ success: true, data: { message: 'Benefit deleted successfully' } });
}));

// ─── POST /api/benefits/assign ──────────────────────────────────────────────
router.post('/assign', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { employee_id, benefit_id, taxable_value, effective_from, effective_to } = req.body;

  if (!employee_id || !benefit_id) {
    throw new ApiError(400, 'employee_id and benefit_id are required');
  }

  // Check employee belongs to company
  const empCheck = await query('SELECT id FROM employees WHERE id = $1 AND company_id = $2 AND is_active = true', [employee_id, req.user.companyId]);
  if (empCheck.rows.length === 0) {
    throw new ApiError(404, 'Employee not found');
  }

  // Check benefit belongs to company
  const benCheck = await query('SELECT id, taxable_value FROM benefits WHERE id = $1 AND company_id = $2 AND is_active = true', [benefit_id, req.user.companyId]);
  if (benCheck.rows.length === 0) {
    throw new ApiError(404, 'Benefit not found');
  }

  const finalTaxableValue = taxable_value !== undefined ? taxable_value : benCheck.rows[0].taxable_value;

  const result = await query(
    `INSERT INTO employee_benefits (employee_id, benefit_id, taxable_value, effective_from, effective_to)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (employee_id, benefit_id) DO UPDATE
     SET taxable_value = $3, effective_from = $4, effective_to = $5, is_active = true, updated_at = NOW()
     RETURNING *`,
    [employee_id, benefit_id, finalTaxableValue, effective_from || new Date(), effective_to || null]
  );

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'ASSIGN',
    entityType: 'employee_benefit',
    entityId: result.rows[0].id,
    newValues: { employee_id, benefit_id, taxable_value: finalTaxableValue },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.status(201).json({ success: true, data: result.rows[0] });
}));

// ─── DELETE /api/benefits/unassign/:id ───────────────────────────────────────
router.delete('/unassign/:id', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const result = await query(
    'UPDATE employee_benefits SET is_active = false, updated_at = NOW() WHERE id = $1 RETURNING *',
    [req.params.id]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Assignment not found');
  }

  res.json({ success: true, data: { message: 'Benefit unassigned successfully' } });
}));

module.exports = router;
