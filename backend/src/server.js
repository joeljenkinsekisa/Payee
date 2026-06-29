'use strict';

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const { testConnection, createTables } = require('./config/database');
const { initializeTransporter } = require('./utils/emailService');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const logger = require('./utils/logger');

// ─── Import Routes ──────────────────────────────────────────────────────────
const authRoutes = require('./routes/auth');
const employeeRoutes = require('./routes/employees');
const payrollRoutes = require('./routes/payroll');
const departmentRoutes = require('./routes/departments');
const reportRoutes = require('./routes/reports');
const calculatorRoutes = require('./routes/calculators');
const leaveRoutes = require('./routes/leave');
const benefitRoutes = require('./routes/benefits');
const loanRoutes = require('./routes/loans');
const settingRoutes = require('./routes/settings');
const auditRoutes = require('./routes/audit');
const selfServiceRoutes = require('./routes/self-service');

// ─── Initialize Express App ─────────────────────────────────────────────────
const app = express();
const PORT = parseInt(process.env.PORT, 10) || 5000;

// ─── Global Middleware ───────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}));
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Morgan logging
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined', {
    stream: { write: (msg) => logger.info(msg.trim()) },
  }));
}

// ─── Health Check ───────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
    },
  });
});

// ─── API Routes ─────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/calculators', calculatorRoutes);
app.use('/api/leave', leaveRoutes);
app.use('/api/benefits', benefitRoutes);
app.use('/api/loans', loanRoutes);
app.use('/api/settings', settingRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/self-service', selfServiceRoutes);

// ─── 404 & Error Handling ───────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ─── Start Server ───────────────────────────────────────────────────────────
async function startServer() {
  try {
    // Test database connection
    const dbConnected = await testConnection();
    if (!dbConnected) {
      logger.error('Database connection failed. Exiting.');
      process.exit(1);
    }

    // Create tables
    await createTables();
    logger.info('Database tables initialized');

    // Initialize email transporter
    await initializeTransporter();

    // Start listening
    app.listen(PORT, () => {
      logger.info(`Payee API server running on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
      logger.info(`API base URL: http://localhost:${PORT}/api`);
    });
  } catch (error) {
    logger.error('Failed to start server', { error: error.message });
    process.exit(1);
  }
}

// ─── Graceful Shutdown ──────────────────────────────────────────────────────
process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Shutting down gracefully.');
  process.exit(0);
});

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', { reason: reason?.message || reason });
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception', { error: error.message, stack: error.stack });
  process.exit(1);
});

startServer();

module.exports = app;
