'use strict';

const express = require('express');
const { query } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { createAuditLog } = require('../middleware/audit');
const { ROLES, DEFAULT_SETTINGS } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

// Helper: get or create setting
async function getSetting(companyId, key) {
  const result = await query(
    'SELECT setting_value FROM system_settings WHERE company_id = $1 AND setting_key = $2',
    [companyId, key]
  );
  return result.rows.length > 0 ? result.rows[0].setting_value : null;
}

async function upsertSetting(companyId, key, value, description) {
  await query(
    `INSERT INTO system_settings (company_id, setting_key, setting_value, description)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (company_id, setting_key) DO UPDATE SET setting_value = $3, updated_at = NOW()`,
    [companyId, key, JSON.stringify(value), description || null]
  );
}

// ─── GET /api/settings/tax ──────────────────────────────────────────────────
router.get('/tax', asyncHandler(async (req, res) => {
  const settings = await getSetting(req.user.companyId, 'tax_rates');
  res.json({ success: true, data: settings || DEFAULT_SETTINGS.paye_bands });
}));

// ─── PUT /api/settings/tax ──────────────────────────────────────────────────
router.put('/tax', authorize(ROLES.SUPER_ADMIN), asyncHandler(async (req, res) => {
  const { paye_bands, personal_relief_monthly, insurance_relief_rate, insurance_relief_max_monthly,
          disabled_person_relief, owner_occupied_interest_relief, retirement_contribution_relief_max_annual } = req.body;

  const value = {
    paye_bands: paye_bands || DEFAULT_SETTINGS.paye_bands,
    personal_relief_monthly: personal_relief_monthly || DEFAULT_SETTINGS.personal_relief_monthly,
    insurance_relief_rate: insurance_relief_rate || DEFAULT_SETTINGS.insurance_relief_rate,
    insurance_relief_max_monthly: insurance_relief_max_monthly || DEFAULT_SETTINGS.insurance_relief_max_monthly,
    disabled_person_relief: disabled_person_relief || DEFAULT_SETTINGS.disabled_person_relief_monthly,
    owner_occupied_interest_relief: owner_occupied_interest_relief || DEFAULT_SETTINGS.owner_occupied_interest_relief_max_monthly,
    retirement_contribution_relief_max_annual: retirement_contribution_relief_max_annual || DEFAULT_SETTINGS.retirement_contribution_relief_max_annual,
  };

  await upsertSetting(req.user.companyId, 'tax_rates', value, 'PAYE tax rates and reliefs');

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'UPDATE',
    entityType: 'setting',
    entityId: 'tax_rates',
    newValues: value,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({ success: true, data: value });
}));

// ─── GET /api/settings/nssf ─────────────────────────────────────────────────
router.get('/nssf', asyncHandler(async (req, res) => {
  const settings = await getSetting(req.user.companyId, 'nssf_rates');
  res.json({
    success: true,
    data: settings || {
      lower_earnings_limit: DEFAULT_SETTINGS.nssf_lower_earnings_limit,
      upper_earnings_limit: DEFAULT_SETTINGS.nssf_upper_earnings_limit,
      employee_rate: DEFAULT_SETTINGS.nssf_employee_rate,
      employer_rate: DEFAULT_SETTINGS.nssf_employer_rate,
      tier_ii_rate_employee: DEFAULT_SETTINGS.nssf_tier_ii_rate_employee,
      tier_ii_rate_employer: DEFAULT_SETTINGS.nssf_tier_ii_rate_employer,
    },
  });
}));

// ─── PUT /api/settings/nssf ─────────────────────────────────────────────────
router.put('/nssf', authorize(ROLES.SUPER_ADMIN), asyncHandler(async (req, res) => {
  const { lower_earnings_limit, upper_earnings_limit, employee_rate, employer_rate,
          tier_ii_rate_employee, tier_ii_rate_employer } = req.body;

  const value = {
    lower_earnings_limit: lower_earnings_limit || DEFAULT_SETTINGS.nssf_lower_earnings_limit,
    upper_earnings_limit: upper_earnings_limit || DEFAULT_SETTINGS.nssf_upper_earnings_limit,
    employee_rate: employee_rate || DEFAULT_SETTINGS.nssf_employee_rate,
    employer_rate: employer_rate || DEFAULT_SETTINGS.nssf_employer_rate,
    tier_ii_rate_employee: tier_ii_rate_employee || DEFAULT_SETTINGS.nssf_tier_ii_rate_employee,
    tier_ii_rate_employer: tier_ii_rate_employer || DEFAULT_SETTINGS.nssf_tier_ii_rate_employer,
  };

  await upsertSetting(req.user.companyId, 'nssf_rates', value, 'NSSF contribution rates');

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'UPDATE',
    entityType: 'setting',
    entityId: 'nssf_rates',
    newValues: value,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({ success: true, data: value });
}));

// ─── GET /api/settings/sha ──────────────────────────────────────────────────
router.get('/sha', asyncHandler(async (req, res) => {
  const settings = await getSetting(req.user.companyId, 'sha_rates');
  res.json({
    success: true,
    data: settings || {
      employee_rate: DEFAULT_SETTINGS.sha_employee_rate,
      employer_rate: DEFAULT_SETTINGS.sha_employer_rate,
      min_earnings: DEFAULT_SETTINGS.sha_min_earnings || 0,
      max_earnings: DEFAULT_SETTINGS.sha_max_earnings || null,
    },
  });
}));

// ─── PUT /api/settings/sha ──────────────────────────────────────────────────
router.put('/sha', authorize(ROLES.SUPER_ADMIN), asyncHandler(async (req, res) => {
  const { employee_rate, employer_rate, min_earnings, max_earnings } = req.body;

  const value = {
    employee_rate: employee_rate || DEFAULT_SETTINGS.sha_employee_rate,
    employer_rate: employer_rate || DEFAULT_SETTINGS.sha_employer_rate,
    min_earnings: min_earnings || 0,
    max_earnings: max_earnings || null,
  };

  await upsertSetting(req.user.companyId, 'sha_rates', value, 'SHA contribution rates');

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'UPDATE',
    entityType: 'setting',
    entityId: 'sha_rates',
    newValues: value,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({ success: true, data: value });
}));

// ─── GET /api/settings/housing-levy ─────────────────────────────────────────
router.get('/housing-levy', asyncHandler(async (req, res) => {
  const settings = await getSetting(req.user.companyId, 'housing_levy_rates');
  res.json({
    success: true,
    data: settings || {
      employee_rate: DEFAULT_SETTINGS.housing_levy_employee_rate,
      employer_rate: DEFAULT_SETTINGS.housing_levy_employer_rate,
    },
  });
}));

// ─── PUT /api/settings/housing-levy ─────────────────────────────────────────
router.put('/housing-levy', authorize(ROLES.SUPER_ADMIN), asyncHandler(async (req, res) => {
  const { employee_rate, employer_rate } = req.body;

  const value = {
    employee_rate: employee_rate || DEFAULT_SETTINGS.housing_levy_employee_rate,
    employer_rate: employer_rate || DEFAULT_SETTINGS.housing_levy_employer_rate,
  };

  await upsertSetting(req.user.companyId, 'housing_levy_rates', value, 'Housing Levy rates');

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'UPDATE',
    entityType: 'setting',
    entityId: 'housing_levy_rates',
    newValues: value,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({ success: true, data: value });
}));

// ─── GET /api/settings/company ──────────────────────────────────────────────
router.get('/company', asyncHandler(async (req, res) => {
  const result = await query(
    'SELECT id, name, pin, email, phone, address, city, county, postal_code, registration_number, logo_url, settings FROM companies WHERE id = $1',
    [req.user.companyId]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'Company not found');
  }

  const settings = await getSetting(req.user.companyId, 'payroll');

  res.json({
    success: true,
    data: {
      ...result.rows[0],
      payroll_settings: settings || DEFAULT_SETTINGS,
    },
  });
}));

// ─── PUT /api/settings/company ──────────────────────────────────────────────
router.put('/company', authorize(ROLES.SUPER_ADMIN), asyncHandler(async (req, res) => {
  const { name, email, phone, address, city, county, postal_code, registration_number, logo_url } = req.body;

  const setClauses = ['updated_at = NOW()'];
  const values = [];
  let paramIdx = 1;

  if (name !== undefined) { setClauses.push(`name = $${paramIdx}`); values.push(name); paramIdx++; }
  if (email !== undefined) { setClauses.push(`email = $${paramIdx}`); values.push(email); paramIdx++; }
  if (phone !== undefined) { setClauses.push(`phone = $${paramIdx}`); values.push(phone); paramIdx++; }
  if (address !== undefined) { setClauses.push(`address = $${paramIdx}`); values.push(address); paramIdx++; }
  if (city !== undefined) { setClauses.push(`city = $${paramIdx}`); values.push(city); paramIdx++; }
  if (county !== undefined) { setClauses.push(`county = $${paramIdx}`); values.push(county); paramIdx++; }
  if (postal_code !== undefined) { setClauses.push(`postal_code = $${paramIdx}`); values.push(postal_code); paramIdx++; }
  if (registration_number !== undefined) { setClauses.push(`registration_number = $${paramIdx}`); values.push(registration_number); paramIdx++; }
  if (logo_url !== undefined) { setClauses.push(`logo_url = $${paramIdx}`); values.push(logo_url); paramIdx++; }

  values.push(req.user.companyId);

  const result = await query(
    `UPDATE companies SET ${setClauses.join(', ')} WHERE id = $${paramIdx} RETURNING id, name, pin, email, phone, address, city, county, postal_code, registration_number, logo_url`,
    values
  );

  res.json({ success: true, data: result.rows[0] });
}));

// ─── PUT /api/settings/company/payroll ──────────────────────────────────────
router.put('/company/payroll', authorize(ROLES.SUPER_ADMIN), asyncHandler(async (req, res) => {
  const { working_days_per_month, working_hours_per_day, overtime_rate_normal,
          overtime_rate_weekend, annual_leave_days, minimum_wage, pay_frequency } = req.body;

  const value = {
    working_days_per_month: working_days_per_month || DEFAULT_SETTINGS.working_days_per_month,
    working_hours_per_day: working_hours_per_day || DEFAULT_SETTINGS.working_hours_per_day,
    overtime_rate_normal: overtime_rate_normal || DEFAULT_SETTINGS.overtime_rate_normal,
    overtime_rate_weekend: overtime_rate_weekend || DEFAULT_SETTINGS.overtime_rate_weekend,
    annual_leave_days: annual_leave_days || DEFAULT_SETTINGS.annual_leave_days,
    minimum_wage: minimum_wage || DEFAULT_SETTINGS.minimum_wage,
    pay_frequency: pay_frequency || DEFAULT_SETTINGS.pay_frequency,
  };

  await upsertSetting(req.user.companyId, 'payroll', value, 'Company payroll settings');

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'UPDATE',
    entityType: 'setting',
    entityId: 'payroll',
    newValues: value,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({ success: true, data: value });
}));

// ─── GET /api/settings/all ──────────────────────────────────────────────────
router.get('/all', authorize(ROLES.SUPER_ADMIN), asyncHandler(async (req, res) => {
  const result = await query(
    'SELECT setting_key, setting_value, description FROM system_settings WHERE company_id = $1 ORDER BY setting_key',
    [req.user.companyId]
  );

  res.json({ success: true, data: result.rows });
}));

module.exports = router;
