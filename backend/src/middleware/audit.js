'use strict';

const { query } = require('../config/database');
const logger = require('../utils/logger');

/**
 * Create an audit log entry
 * @param {Object} params - Audit parameters
 * @param {string} params.companyId - Company ID
 * @param {string} [params.userId] - User performing the action
 * @param {string} params.action - Action performed (CREATE, UPDATE, DELETE, LOGIN, etc.)
 * @param {string} params.entityType - Entity type (employee, payslip, payroll_run, etc.)
 * @param {string} [params.entityId] - Entity ID
 * @param {Object} [params.oldValues] - Previous values (for updates)
 * @param {Object} [params.newValues] - New values
 * @param {string} [params.ipAddress] - Client IP address
 * @param {string} [params.userAgent] - Client user agent
 * @returns {Promise<void>}
 */
async function createAuditLog({
  companyId,
  userId,
  action,
  entityType,
  entityId,
  oldValues,
  newValues,
  ipAddress,
  userAgent,
}) {
  try {
    await query(
      `INSERT INTO audit_logs
        (company_id, user_id, action, entity_type, entity_id, old_values, new_values, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        companyId || null,
        userId || null,
        action,
        entityType,
        entityId || null,
        oldValues ? JSON.stringify(oldValues) : null,
        newValues ? JSON.stringify(newValues) : null,
        ipAddress || null,
        userAgent || null,
      ]
    );
  } catch (error) {
    logger.error('Failed to create audit log', {
      action,
      entityType,
      entityId,
      error: error.message,
    });
  }
}

/**
 * Audit middleware factory
 * Automatically logs API requests with user action context
 *
 * @param {string} entityType - The entity type being audited
 * @param {string} action - The action being performed
 * @returns {Function} Express middleware
 */
function auditMiddleware(entityType, action) {
  return async (req, res, next) => {
    // Store the original json method to capture response
    const originalJson = res.json.bind(res);

    res.json = function (body) {
      // After response, create audit log asynchronously
      const logData = {
        companyId: req.user?.companyId,
        userId: req.user?.id,
        action,
        entityType,
        entityId: req.params.id || req.body?.id || null,
        ipAddress: req.ip || req.connection?.remoteAddress,
        userAgent: req.headers['user-agent'],
      };

      // Only store values for mutating operations
      if (['CREATE', 'UPDATE', 'DELETE', 'BULK_UPDATE', 'BULK_DELETE'].includes(action)) {
        logData.newValues = req.body;
      }

      // Fire and forget - don't block the response
      createAuditLog(logData).catch((err) => {
        logger.error('Audit log failed', { error: err.message });
      });

      return originalJson(body);
    };

    next();
  };
}

/**
 * Get audit logs for an entity
 * @param {string} companyId - Company ID
 * @param {string} entityType - Entity type
 * @param {string} [entityId] - Specific entity ID (optional)
 * @param {Object} [options] - Query options
 * @param {number} [options.limit=50] - Max results
 * @param {number} [options.offset=0] - Pagination offset
 * @returns {Promise<{logs: Array, total: number}>}
 */
async function getAuditLogs(companyId, entityType, entityId, options = {}) {
  const limit = options.limit || 50;
  const offset = options.offset || 0;

  let whereClause = 'WHERE company_id = $1 AND entity_type = $2';
  const params = [companyId, entityType];

  if (entityId) {
    params.push(entityId);
    whereClause += ` AND entity_id = $${params.length}`;
  }

  const countResult = await query(
    `SELECT COUNT(*) FROM audit_logs ${whereClause}`,
    params
  );

  const logsResult = await query(
    `SELECT al.*, u.email as user_email, u.role as user_role
     FROM audit_logs al
     LEFT JOIN users u ON al.user_id = u.id
     ${whereClause}
     ORDER BY al.created_at DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );

  return {
    logs: logsResult.rows,
    total: parseInt(countResult.rows[0].count, 10),
    limit,
    offset,
  };
}

module.exports = {
  createAuditLog,
  auditMiddleware,
  getAuditLogs,
};
