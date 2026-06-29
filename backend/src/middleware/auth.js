'use strict';

const jwt = require('jsonwebtoken');
const { query } = require('../config/database');
const { ROLES } = require('../config/constants');
const logger = require('../utils/logger');

const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-me';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'default-refresh-secret-change-me';

/**
 * Generate access token
 * @param {Object} payload - Token payload
 * @returns {string} JWT access token
 */
function generateAccessToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1h' });
}

/**
 * Generate refresh token
 * @param {Object} payload - Token payload
 * @returns {string} JWT refresh token
 */
function generateRefreshToken(payload) {
  return jwt.sign(payload, JWT_REFRESH_SECRET, { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' });
}

/**
 * Verify access token
 * @param {string} token - JWT token
 * @returns {Object} Decoded token payload
 */
function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

/**
 * Verify refresh token
 * @param {string} token - JWT refresh token
 * @returns {Object} Decoded token payload
 */
function verifyRefreshToken(token) {
  return jwt.verify(token, JWT_REFRESH_SECRET);
}

/**
 * Authentication middleware
 * Verifies JWT token from Authorization header and attaches user to request
 */
function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Access denied. No token provided.',
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);

    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
      companyId: decoded.companyId,
    };

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token expired. Please refresh your token.',
        code: 'TOKEN_EXPIRED',
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid token.',
      });
    }

    logger.error('Auth middleware error', { error: error.message });
    return res.status(500).json({
      success: false,
      message: 'Authentication error.',
    });
  }
}

/**
 * Role-based authorization middleware factory
 * @param {string[]} allowedRoles - Array of roles allowed to access the route
 * @returns {Function} Express middleware
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions for this action.',
      });
    }

    next();
  };
}

/**
 * Check if user is admin (super_admin or hr_manager)
 */
function isAdmin(req, res, next) {
  const adminRoles = [ROLES.SUPER_ADMIN, ROLES.HR_MANAGER];
  if (!adminRoles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'Admin access required.',
    });
  }
  next();
}

/**
 * Check if user can access employee data (admin, or same employee)
 */
function canAccessEmployee(req, res, next) {
  const adminRoles = [ROLES.SUPER_ADMIN, ROLES.HR_MANAGER, ROLES.PAYROLL_OFFICER, ROLES.ACCOUNTANT];

  if (adminRoles.includes(req.user.role)) {
    return next();
  }

  // Employees can only access their own data
  const targetEmployeeId = req.params.employeeId || req.body.employee_id;
  if (targetEmployeeId && req.user.employeeId !== targetEmployeeId) {
    return res.status(403).json({
      success: false,
      message: 'You can only access your own data.',
    });
  }

  next();
}

/**
 * Check if user belongs to the same company
 */
function sameCompany(req, res, next) {
  if (!req.user || !req.user.companyId) {
    return res.status(403).json({
      success: false,
      message: 'Company association required.',
    });
  }
  next();
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  authenticate,
  authorize,
  isAdmin,
  canAccessEmployee,
  sameCompany,
};
