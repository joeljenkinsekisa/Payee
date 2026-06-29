'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const { query, transaction } = require('../config/database');
const { authenticate } = require('../middleware/auth');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { createAuditLog } = require('../middleware/audit');
const logger = require('../utils/logger');

const router = express.Router();

const SALT_ROUNDS = 12;
const REFRESH_TOKEN_EXPIRY_DAYS = 7;

// ─── POST /api/auth/register ────────────────────────────────────────────────
// Create a new company + admin user
router.post('/register', asyncHandler(async (req, res) => {
  const {
    companyName, companyPin, companyEmail, companyPhone, companyAddress, companyCity, companyCounty,
    adminEmail, adminPassword, adminFirstName, adminLastName, adminPhone,
  } = req.body;

  if (!companyName || !companyPin || !adminEmail || !adminPassword || !adminFirstName || !adminLastName) {
    throw new ApiError(400, 'Missing required fields: companyName, companyPin, adminEmail, adminPassword, adminFirstName, adminLastName');
  }

  const result = await transaction(async (client) => {
    // Check if company PIN already exists
    const existingCompany = await client.query('SELECT id FROM companies WHERE pin = $1', [companyPin]);
    if (existingCompany.rows.length > 0) {
      throw new ApiError(409, 'Company PIN already registered');
    }

    // Check if admin email already exists
    const existingUser = await client.query('SELECT id FROM users WHERE email = $1', [adminEmail.toLowerCase()]);
    if (existingUser.rows.length > 0) {
      throw new ApiError(409, 'Email already registered');
    }

    // Create company
    const companyResult = await client.query(
      `INSERT INTO companies (name, pin, email, phone, address, city, county)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, pin, email`,
      [companyName, companyPin, companyEmail || null, companyPhone || null, companyAddress || null, companyCity || null, companyCounty || null]
    );
    const company = companyResult.rows[0];

    // Create admin user
    const passwordHash = await bcrypt.hash(adminPassword, SALT_ROUNDS);
    const userResult = await client.query(
      `INSERT INTO users (company_id, email, password_hash, role)
       VALUES ($1, $2, $3, 'super_admin')
       RETURNING id, email, role`,
      [company.id, adminEmail.toLowerCase(), passwordHash]
    );
    const user = userResult.rows[0];

    // Create employee record for admin
    const empResult = await client.query(
      `INSERT INTO employees (company_id, employee_number, national_id, kra_pin, first_name, last_name, email, phone, hire_date, basic_salary)
       VALUES ($1, $2, 'PENDING', 'PENDING', $3, $4, $5, $6, CURRENT_DATE, 0)
       RETURNING id`,
      [company.id, 'EMP-0001', adminFirstName, adminLastName, adminEmail.toLowerCase(), adminPhone || null]
    );

    // Link employee to user
    await client.query('UPDATE users SET employee_id = $1 WHERE id = $2', [empResult.rows[0].id, user.id]);

    return { company, user };
  });

  // Generate tokens
  const tokenPayload = {
    id: result.user.id,
    email: result.user.email,
    role: result.user.role,
    companyId: result.company.id,
  };
  const accessToken = generateAccessToken(tokenPayload);
  const refreshToken = generateRefreshToken(tokenPayload);

  // Store refresh token
  await query('UPDATE users SET refresh_token = $1, last_login = NOW() WHERE id = $2', [refreshToken, result.user.id]);

  // Audit log
  await createAuditLog({
    companyId: result.company.id,
    userId: result.user.id,
    action: 'REGISTER',
    entityType: 'company',
    entityId: result.company.id,
    newValues: { companyName: result.company.name, adminEmail: result.user.email },
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.status(201).json({
    success: true,
    data: {
      company: result.company,
      user: result.user,
      accessToken,
      refreshToken,
    },
  });
}));

// ─── POST /api/auth/login ───────────────────────────────────────────────────
router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required');
  }

  const result = await query(
    `SELECT u.*, c.name as company_name, c.is_active as company_active
     FROM users u
     JOIN companies c ON u.company_id = c.id
     WHERE u.email = $1`,
    [email.toLowerCase()]
  );

  if (result.rows.length === 0) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const user = result.rows[0];

  if (!user.is_active) {
    throw new ApiError(403, 'Account is deactivated. Contact your administrator.');
  }

  if (!user.company_active) {
    throw new ApiError(403, 'Company account is inactive.');
  }

  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    throw new ApiError(423, 'Account is temporarily locked. Try again later.');
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    // Increment failed attempts
    const attempts = (user.failed_login_attempts || 0) + 1;
    const lockUntil = attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
    await query(
      'UPDATE users SET failed_login_attempts = $1, locked_until = $2 WHERE id = $3',
      [attempts, lockUntil, user.id]
    );
    throw new ApiError(401, 'Invalid email or password');
  }

  const tokenPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
    companyId: user.company_id,
  };

  const accessToken = generateAccessToken(tokenPayload);
  const refreshToken = generateRefreshToken(tokenPayload);

  await query(
    'UPDATE users SET refresh_token = $1, last_login = NOW(), failed_login_attempts = 0, locked_until = NULL WHERE id = $2',
    [refreshToken, user.id]
  );

  await createAuditLog({
    companyId: user.company_id,
    userId: user.id,
    action: 'LOGIN',
    entityType: 'user',
    entityId: user.id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({
    success: true,
    data: {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        companyId: user.company_id,
        companyName: user.company_name,
        employeeId: user.employee_id,
      },
      accessToken,
      refreshToken,
    },
  });
}));

// ─── POST /api/auth/refresh ─────────────────────────────────────────────────
router.post('/refresh', asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new ApiError(400, 'Refresh token is required');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const result = await query(
    'SELECT id, email, role, company_id, is_active, refresh_token FROM users WHERE id = $1',
    [decoded.id]
  );

  if (result.rows.length === 0 || !result.rows[0].is_active) {
    throw new ApiError(401, 'User not found or inactive');
  }

  const user = result.rows[0];

  if (user.refresh_token !== refreshToken) {
    throw new ApiError(401, 'Refresh token has been revoked');
  }

  const tokenPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
    companyId: user.company_id,
  };

  const newAccessToken = generateAccessToken(tokenPayload);
  const newRefreshToken = generateRefreshToken(tokenPayload);

  await query('UPDATE users SET refresh_token = $1 WHERE id = $2', [newRefreshToken, user.id]);

  res.json({
    success: true,
    data: {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    },
  });
}));

// ─── GET /api/auth/me ───────────────────────────────────────────────────────
router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const result = await query(
    `SELECT u.id, u.email, u.role, u.company_id, u.employee_id, u.is_active, u.last_login,
            c.name as company_name, c.pin as company_pin,
            e.first_name, e.last_name, e.employee_number, e.phone
     FROM users u
     JOIN companies c ON u.company_id = c.id
     LEFT JOIN employees e ON u.employee_id = e.id
     WHERE u.id = $1`,
    [req.user.id]
  );

  if (result.rows.length === 0) {
    throw new ApiError(404, 'User not found');
  }

  res.json({
    success: true,
    data: result.rows[0],
  });
}));

// ─── PUT /api/auth/password ─────────────────────────────────────────────────
router.put('/password', authenticate, asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    throw new ApiError(400, 'Current password and new password are required');
  }

  if (newPassword.length < 8) {
    throw new ApiError(400, 'New password must be at least 8 characters');
  }

  const result = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  if (result.rows.length === 0) {
    throw new ApiError(404, 'User not found');
  }

  const isMatch = await bcrypt.compare(currentPassword, result.rows[0].password_hash);
  if (!isMatch) {
    throw new ApiError(401, 'Current password is incorrect');
  }

  const newHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await query(
    'UPDATE users SET password_hash = $1, password_changed_at = NOW(), refresh_token = NULL, updated_at = NOW() WHERE id = $2',
    [newHash, req.user.id]
  );

  await createAuditLog({
    companyId: req.user.companyId,
    userId: req.user.id,
    action: 'UPDATE',
    entityType: 'user',
    entityId: req.user.id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({
    success: true,
    data: { message: 'Password updated successfully' },
  });
}));

// ─── POST /api/auth/forgot-password ─────────────────────────────────────────
router.post('/forgot-password', asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new ApiError(400, 'Email is required');
  }

  const result = await query('SELECT id, email, company_id FROM users WHERE email = $1 AND is_active = true', [email.toLowerCase()]);

  // Always return success to prevent email enumeration
  const response = { success: true, data: { message: 'If the email exists, a reset link has been sent.' } };

  if (result.rows.length === 0) {
    return res.json(response);
  }

  const user = result.rows[0];
  const resetToken = generateAccessToken({ id: user.id, type: 'password_reset' });

  await createAuditLog({
    companyId: user.company_id,
    userId: user.id,
    action: 'FORGOT_PASSWORD',
    entityType: 'user',
    entityId: user.id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  // In production, send email with reset link containing resetToken
  logger.info('Password reset requested', { email: user.email, resetToken });

  res.json(response);
}));

// ─── POST /api/auth/reset-password ──────────────────────────────────────────
router.post('/reset-password', asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;

  if (!token || !newPassword) {
    throw new ApiError(400, 'Token and new password are required');
  }

  if (newPassword.length < 8) {
    throw new ApiError(400, 'Password must be at least 8 characters');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(token);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired reset token');
  }

  if (decoded.type !== 'password_reset') {
    throw new ApiError(401, 'Invalid token type');
  }

  const result = await query('SELECT id, company_id FROM users WHERE id = $1 AND is_active = true', [decoded.id]);
  if (result.rows.length === 0) {
    throw new ApiError(404, 'User not found');
  }

  const user = result.rows[0];
  const newHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  await query(
    'UPDATE users SET password_hash = $1, password_changed_at = NOW(), refresh_token = NULL, updated_at = NOW() WHERE id = $2',
    [newHash, user.id]
  );

  await createAuditLog({
    companyId: user.company_id,
    userId: user.id,
    action: 'RESET_PASSWORD',
    entityType: 'user',
    entityId: user.id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({
    success: true,
    data: { message: 'Password reset successfully' },
  });
}));

module.exports = router;
