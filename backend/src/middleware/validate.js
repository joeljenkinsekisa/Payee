'use strict';

const { validationResult } = require('express-validator');
const { ApiError } = require('./errorHandler');

/**
 * Validation middleware
 * Checks express-validator results and returns 400 if validation fails
 * Use after express-validator chain in route definitions
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
      value: err.value,
    }));

    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: formattedErrors,
    });
  }
  next();
}

/**
 * Common validation rules for reuse
 * These are express-validator chains
 */
const commonRules = {
  /**
   * Validate UUID parameter
   * @param {string} paramName - Parameter name
   */
  uuidParam(paramName = 'id') {
    const { param } = require('express-validator');
    return param(paramName)
      .isUUID()
      .withMessage(`${paramName} must be a valid UUID`);
  },

  /**
   * Validate email format
   */
  email(field = 'email') {
    const { body } = require('express-validator');
    return body(field)
      .isEmail()
      .normalizeEmail()
      .withMessage('Must be a valid email address');
  },

  /**
   * Validate required string field
   * @param {string} field - Field name
   * @param {Object} [options] - Validation options
   */
  requiredString(field, options = {}) {
    const { body } = require('express-validator');
    const chain = body(field)
      .trim()
      .notEmpty()
      .withMessage(`${field} is required`);

    if (options.minLength) {
      chain.isLength({ min: options.minLength })
        .withMessage(`${field} must be at least ${options.minLength} characters`);
    }

    if (options.maxLength) {
      chain.isLength({ max: options.maxLength })
        .withMessage(`${field} must be at most ${options.maxLength} characters`);
    }

    if (options.isIn) {
      chain.isIn(options.isIn)
        .withMessage(`${field} must be one of: ${options.isIn.join(', ')}`);
    }

    return chain;
  },

  /**
   * Validate numeric field
   * @param {string} field - Field name
   * @param {Object} [options] - Validation options
   */
  number(field, options = {}) {
    const { body } = require('express-validator');
    const chain = body(field)
      .isFloat({ min: options.min, max: options.max })
      .withMessage(`${field} must be a valid number${options.min !== undefined ? ` (min: ${options.min})` : ''}`);

    if (options.optional) {
      chain.optional({ checkFalsy: true });
    }

    return chain;
  },

  /**
   * Validate date field
   * @param {string} field - Field name
   */
  date(field) {
    const { body } = require('express-validator');
    return body(field)
      .isISO8601()
      .withMessage(`${field} must be a valid date (YYYY-MM-DD)`);
  },

  /**
   * Validate boolean field
   * @param {string} field - Field name
   */
  boolean(field) {
    const { body } = require('express-validator');
    return body(field)
      .isBoolean()
      .withMessage(`${field} must be a boolean`);
  },

  /**
   * Validate pagination query params
   */
  pagination() {
    const { query } = require('express-validator');
    return [
      query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
      query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    ];
  },

  /**
   * Validate sort parameters
   * @param {string[]} allowedFields - Allowed sort fields
   */
  sort(allowedFields) {
    const { query } = require('express-validator');
    return [
      query('sortBy').optional().isIn(allowedFields)
        .withMessage(`Sort field must be one of: ${allowedFields.join(', ')}`),
      query('sortOrder').optional().isIn(['asc', 'desc'])
        .withMessage('Sort order must be asc or desc'),
    ];
  },
};

module.exports = {
  validate,
  commonRules,
};
