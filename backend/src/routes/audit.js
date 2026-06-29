'use strict';

const express = require('express');
const { query } = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);
router.use(authorize(ROLES.SUPER_ADMIN, ROLES.HR_MANAGER));

// ─── GET /api/audit ─────────────────────────────────────────────────────────
router.get('/', asyncHandler(async (req, res) => {
  const {
    page = 1, limit = 50, entity_type, entity_id, action, user_id,
    start_date, end_date,
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10) || 50));
  const offset = (pageNum - 1) * limitNum;

  const conditions = ['al.company_id = $1'];
  const params = [req.user.companyId];
  let paramIdx = 2;

  if (entity_type) {
    conditions.push(`al.entity_type = $${paramIdx}`);
    params.push(entity_type);
    paramIdx++;
  }

  if (entity_id) {
    conditions.push(`al.entity_id = $${paramIdx}`);
    params.push(entity_id);
    paramIdx++;
  }

  if (action) {
    conditions.push(`al.action = $${paramIdx}`);
    params.push(action);
    paramIdx++;
  }

  if (user_id) {
    conditions.push(`al.user_id = $${paramIdx}`);
    params.push(user_id);
    paramIdx++;
  }

  if (start_date) {
    conditions.push(`al.created_at >= $${paramIdx}`);
    params.push(start_date);
    paramIdx++;
  }

  if (end_date) {
    conditions.push(`al.created_at <= $${paramIdx}`);
    params.push(end_date);
    paramIdx++;
  }

  const whereClause = conditions.join(' AND ');

  const countResult = await query(
    `SELECT COUNT(*) FROM audit_logs al WHERE ${whereClause}`,
    params
  );

  const result = await query(
    `SELECT al.*, u.email as user_email, u.role as user_role
     FROM audit_logs al
     LEFT JOIN users u ON al.user_id = u.id
     WHERE ${whereClause}
     ORDER BY al.created_at DESC
     LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`,
    [...params, limitNum, offset]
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
      hasNext: pageNum * limitNum < total,
      hasPrev: pageNum > 1,
    },
  });
}));

module.exports = router;
