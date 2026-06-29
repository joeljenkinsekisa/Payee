'use strict';

const express = require('express');
const multer = require('multer');
const ExcelJS = require('exceljs');
const { query, transaction } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { createAuditLog } = require('../middleware/audit');
const { generateEmployeeNumber } = require('../utils/helpers');
const { ROLES } = require('../config/constants');
const logger = require('../utils/logger');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(authenticate);

// ─── GET /api/employees ─────────────────────────────────────────────────────
router.get('/', asyncHandler(async (req, res) => {
  const {
    page = 1, limit = 20, search, department_id, designation_id,
    employment_status, employment_type, gender, sortBy = 'created_at', sortOrder = 'desc',
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const offset = (pageNum - 1) * limitNum;

  const allowedSort = ['first_name', 'last_name', 'employee_number', 'basic_salary', 'hire_date', 'created_at'];
  const sortField = allowedSort.includes(sortBy) ? sortBy : 'created_at';
  const order = sortOrder === 'asc' ? 'ASC' : 'DESC';

  const conditions = ['e.company_id = $1', 'e.is_active = true'];
  const params = [req.user.companyId];
  let paramIdx = 2;

  if (search) {
    conditions.push(`(e.first_name ILIKE $${paramIdx} OR e.last_name ILIKE $${paramIdx} OR e.employee_number ILIKE $${paramIdx} OR e.email ILIKE $${paramIdx} OR e.national_id ILIKE $${paramIdx})`);
    params.push(`%${search}%`);
    paramIdx++;
  }

  if (department_id) {
    conditions.push(`e.department_id = $${paramIdx}`);
    params.push(department_id);
    paramIdx++;
  }

  if (designation_id) {
    conditions.push(`e.designation_id = $${paramIdx}`);
    params.push(designation_id);
    paramIdx++;
  }

  if (employment_status) {
    conditions.push(`e.employment_status = $${paramIdx}`);
    params.push(employment_status);
    paramIdx++;
  }

  if (employment_type) {
    conditions.push(`e.employment_type = $${paramIdx}`);
    params.push(employment_type);
    paramIdx++;
  }

  if (gender) {
    conditions.push(`e.gender = $${paramIdx}`);
    params.push(gender);
    paramIdx++;
  }

  const whereClause = conditions.join(' AND ');

  const countResult = await query(
    `SELECT COUNT(*) FROM employees e WHERE ${whereClause}`,
    params
  );

  const dataResult = await query(
    `SELECT e.id, e.employee_number, e.first_name, e.middle_name, e.last_name, e.email, e.phone,
            e.national_id, e.kra_pin, e.gender, e.marital_status, e.date_of_birth, e.hire_date,
            e.employment_type, e.employment_status, e.basic_salary, e.bank_name, e.bank_account,
            e.payment_method, e.department_id, e.designation_id, e.manager_id,
            d.name as department_name, des.title as designation_title,
            e.created_at, e.updated_at
     FROM employees e
     LEFT JOIN departments d ON e.department_id = d.id
     LEFT JOIN designations des ON e.designation_id = des.id
     WHERE ${whereClause}
     ORDER BY e.${sortField} ${order}
     LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
    [...params, limitNum, offset]
  );

  const total = parseInt(countResult.rows[0].count, 10);

  res.json({
    success: true,
    data: dataResult.rows,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
      hasNext: pageNum * limitNum < total,
      hasPrev: pageNum > 1,
    },
  });
}));

// ─── GET /api/employees/:id ─────────────────────────────────────────────────
router.get('/:id', asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT e.*, d.name as department_name, des.title as designation_title,
            CONCAT(m.first_name, ' ', m.last_name) as manager_name
     FROM employees e
     LEFT JOIN departments d ON e.department_id = d.id
     LEFT JOIN designations des ON e.designation_id = des.id
     LEFT JOIN employees m ON e.manager_id = m.id
     WHERE e.id = $1 AND e.company_id = $2`,
    [req.params.id, req.user.companyId]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Employee not found');
  }

  // Fetch allowances
  const allowances = await query(
    `SELECT ea.*, a.name as allowance_name, a.code as allowance_code, a.is_taxable
     FROM employee_allowances ea
     JOIN allowances a ON ea.allowance_id = a.id
     WHERE ea.employee_id = $1 AND ea.is_active = true`,
    [req.params.id]
  );

  // Fetch deductions
  const deductions = await query(
    `SELECT ed.*, ded.name as deduction_name, ded.code as deduction_code
     FROM employee_deductions ed
     JOIN deductions ded ON ed.deduction_id = ded.id
     WHERE ed.employee_id = $1 AND ed.is_active = true`,
    [req.params.id]
  );

  // Fetch benefits
  const benefits = await query(
    `SELECT eb.*, b.name as benefit_name, b.code as benefit_code, b.type as benefit_type
     FROM employee_benefits eb
     JOIN benefits b ON eb.benefit_id = b.id
     WHERE eb.employee_id = $1 AND eb.is_active = true`,
    [req.params.id]
  );

  res.json({
    success: true,
    data: {
      ...result.rows[0],
      allowances: allowances.rows,
      deductions: deductions.rows,
      benefits: benefits.rows,
    },
  });
}));

// ─── POST /api/employees ────────────────────────────────────────────────────
router.post('/', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const {
    national_id, kra_pin, first_name, middle_name, last_name, email, phone,
    date_of_birth, gender, marital_status, nationality, address, city, county, postal_code,
    department_id, designation_id, manager_id, employment_type, hire_date,
    basic_salary, bank_name, bank_branch, bank_account, bank_code, mobile_money_number,
    payment_method, nhif_number, nssf_number, sha_number,
    tax_exemption, tax_exemption_amount, is_disabled, has_mortgage,
    retirement_contribution, insurance_premium,
  } = req.body;

  if (!national_id || !kra_pin || !first_name || !last_name || !email || !hire_date || basic_salary === undefined) {
    throw new ApiError(400, 'Missing required fields: national_id, kra_pin, first_name, last_name, email, hire_date, basic_salary');
  }

  // Get next employee number
  const maxNumResult = await query(
    "SELECT employee_number FROM employees WHERE company_id = $1 ORDER BY created_at DESC LIMIT 1",
    [req.user.companyId]
  );
  let seq = 1;
  if (maxNumResult.rows.length > 0) {
    const lastNum = maxNumResult.rows[0].employee_number;
    const match = lastNum.match(/(\d+)$/);
    if (match) seq = parseInt(match[1], 10) + 1;
  }
  const employee_number = generateEmployeeNumber(seq);

  const result = await transaction(async (client) => {
    const empResult = await client.query(
      `INSERT INTO employees (
        company_id, employee_number, national_id, kra_pin, first_name, middle_name, last_name,
        email, phone, date_of_birth, gender, marital_status, nationality, address, city, county, postal_code,
        department_id, designation_id, manager_id, employment_type, hire_date,
        basic_salary, bank_name, bank_branch, bank_account, bank_code, mobile_money_number,
        payment_method, nhif_number, nssf_number, sha_number,
        tax_exemption, tax_exemption_amount, is_disabled, has_mortgage,
        retirement_contribution, insurance_premium
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37,$38)
      RETURNING *`,
      [
        req.user.companyId, employee_number, national_id, kra_pin, first_name, middle_name || null, last_name,
        email.toLowerCase(), phone || null, date_of_birth || null, gender || 'other', marital_status || 'single',
        nationality || 'Kenyan', address || null, city || null, county || null, postal_code || null,
        department_id || null, designation_id || null, manager_id || null, employment_type || 'full_time', hire_date,
        basic_salary, bank_name || null, bank_branch || null, bank_account || null, bank_code || null, mobile_money_number || null,
        payment_method || 'bank_transfer', nhif_number || null, nssf_number || null, sha_number || null,
        tax_exemption || false, tax_exemption_amount || 0, is_disabled || false, has_mortgage || false,
        retirement_contribution || 0, insurance_premium || 0,
      ]
    );

    return empResult.rows[0];
  });

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'CREATE',
    entityType: 'employee',
    entityId: result.id,
    newValues: { employee_number, first_name, last_name, email },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.status(201).json({
    success: true,
    data: result,
  });
}));

// ─── PUT /api/employees/:id ─────────────────────────────────────────────────
router.put('/:id', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  // Verify employee exists and belongs to company
  const existing = await query(
    'SELECT id, company_id FROM employees WHERE id = $1 AND company_id = $2',
    [id, req.user.companyId]
  );
  if (existing.rows.length === 0) {
    throw new ApiError(404, 'Employee not found');
  }

  // Allowed fields for update
  const allowedFields = [
    'national_id', 'kra_pin', 'first_name', 'middle_name', 'last_name', 'phone',
    'date_of_birth', 'gender', 'marital_status', 'nationality', 'address', 'city', 'county', 'postal_code',
    'department_id', 'designation_id', 'manager_id', 'employment_type', 'employment_status',
    'basic_salary', 'bank_name', 'bank_branch', 'bank_account', 'bank_code', 'mobile_money_number',
    'payment_method', 'nhif_number', 'nssf_number', 'sha_number',
    'tax_exemption', 'tax_exemption_amount', 'is_disabled', 'has_mortgage',
    'retirement_contribution', 'insurance_premium', 'termination_date', 'confirmation_date',
  ];

  const setClauses = [];
  const values = [];
  let paramIdx = 1;

  for (const field of allowedFields) {
    if (updates[field] !== undefined) {
      setClauses.push(`${field} = $${paramIdx}`);
      values.push(updates[field]);
      paramIdx++;
    }
  }

  if (setClauses.length === 0) {
    throw new ApiError(400, 'No valid fields to update');
  }

  setClauses.push(`updated_at = NOW()`);
  values.push(id, req.user.companyId);

  const result = await query(
    `UPDATE employees SET ${setClauses.join(', ')} WHERE id = $${paramIdx} AND company_id = $${paramIdx + 1} RETURNING *`,
    values
  );

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'UPDATE',
    entityType: 'employee',
    entityId: id,
    newValues: updates,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({
    success: true,
    data: result.rows[0],
  });
}));

// ─── DELETE /api/employees/:id ──────────────────────────────────────────────
router.delete('/:id', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), asyncHandler(async (req, res) => {
  const { id } = req.params;

  const existing = await query(
    'SELECT id, employee_number, first_name, last_name FROM employees WHERE id = $1 AND company_id = $2 AND is_active = true',
    [id, req.user.companyId]
  );
  if (existing.rows.length === 0) {
    throw new ApiError(404, 'Employee not found');
  }

  await query(
    'UPDATE employees SET is_active = false, employment_status = $1, termination_date = CURRENT_DATE, updated_at = NOW() WHERE id = $2',
    ['terminated', id]
  );

  // Deactivate associated user
  await query('UPDATE users SET is_active = false WHERE employee_id = $1', [id]);

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'DELETE',
    entityType: 'employee',
    entityId: id,
    oldValues: existing.rows[0],
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({
    success: true,
    data: { message: 'Employee deleted successfully' },
  });
}));

// ─── POST /api/employees/bulk-import ────────────────────────────────────────
router.post('/bulk-import', authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER), upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'File is required');
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(req.file.buffer);
  const worksheet = workbook.getWorksheet(1);

  if (!worksheet || worksheet.rowCount < 2) {
    throw new ApiError(400, 'Invalid file: no data rows found');
  }

  // Map header names to columns
  const headerRow = worksheet.getRow(1);
  const headers = {};
  headerRow.eachCell((cell, colNumber) => {
    const header = (cell.value || '').toString().toLowerCase().trim().replace(/\s+/g, '_');
    headers[header] = colNumber;
  });

  const requiredHeaders = ['first_name', 'last_name', 'email', 'national_id', 'kra_pin', 'basic_salary', 'hire_date'];
  for (const h of requiredHeaders) {
    if (!headers[h]) {
      throw new ApiError(400, `Missing required column: ${h}`);
    }
  }

  const results = { success: 0, failed: 0, errors: [] };

  // Get next employee number sequence
  const maxNumResult = await query(
    "SELECT employee_number FROM employees WHERE company_id = $1 ORDER BY created_at DESC LIMIT 1",
    [req.user.companyId]
  );
  let seq = maxNumResult.rows.length > 0
    ? parseInt((maxNumResult.rows[0].employee_number.match(/(\d+)$/) || [, '0'])[1], 10) + 1
    : 1;

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return; // Skip header

    try {
      const firstName = row.getCell(headers.first_name).value;
      const lastName = row.getCell(headers.last_name).value;
      const email = row.getCell(headers.email).value;
      const nationalId = row.getCell(headers.national_id).value;
      const kraPin = row.getCell(headers.kra_pin).value;
      const basicSalary = parseFloat(row.getCell(headers.basic_salary).value) || 0;
      const hireDate = row.getCell(headers.hire_date).value;

      if (!firstName || !lastName || !email || !nationalId || !kraPin) {
        results.failed++;
        results.errors.push({ row: rowNumber, error: 'Missing required fields' });
        return;
      }

      const employeeNumber = generateEmployeeNumber(seq++);
      query(
        `INSERT INTO employees (company_id, employee_number, national_id, kra_pin, first_name, last_name, email, hire_date, basic_salary)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [req.user.companyId, employeeNumber, nationalId, kraPin, firstName, lastName, email.toLowerCase(), hireDate, basicSalary]
      ).then(() => { results.success++; }).catch((err) => {
        results.failed++;
        results.errors.push({ row: rowNumber, error: err.message });
      });
    } catch (err) {
      results.failed++;
      results.errors.push({ row: rowNumber, error: err.message });
    }
  });

  // Wait for async inserts
  await new Promise((resolve) => setTimeout(resolve, 2000));

  res.json({
    success: true,
    data: results,
  });
}));

// ─── GET /api/employees/:id/payroll-history ─────────────────────────────────
router.get('/:id/payroll-history', asyncHandler(async (req, res) => {
  const { page = 1, limit = 12 } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(60, Math.max(1, parseInt(limit, 10) || 12));
  const offset = (pageNum - 1) * limitNum;

  const empCheck = await query(
    'SELECT id FROM employees WHERE id = $1 AND company_id = $2',
    [req.params.id, req.user.companyId]
  );
  if (empCheck.rows.length === 0) {
    throw new ApiError(404, 'Employee not found');
  }

  const countResult = await query(
    'SELECT COUNT(*) FROM payslips WHERE employee_id = $1',
    [req.params.id]
  );

  const result = await query(
    `SELECT p.*, pr.run_number, pr.status as run_status
     FROM payslips p
     JOIN payroll_runs pr ON p.payroll_run_id = pr.id
     WHERE p.employee_id = $1
     ORDER BY p.period_start DESC
     LIMIT $2 OFFSET $3`,
    [req.params.id, limitNum, offset]
  );

  const total = parseInt(countResult.rows[0].count, 10);

  res.json({
    success: true,
    data: result.rows,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  });
}));

module.exports = router;
