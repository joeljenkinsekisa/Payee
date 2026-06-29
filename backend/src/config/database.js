'use strict';

const { Pool } = require('pg');
const logger = require('../utils/logger');

/**
 * PostgreSQL Connection Pool
 * Manages database connections with configurable pool settings
 */
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 5432,
  database: process.env.DB_NAME || 'payee_db',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  max: parseInt(process.env.DB_MAX_CONNECTIONS, 10) || 20,
  idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT, 10) || 30000,
  connectionTimeoutMillis: parseInt(process.env.DB_CONNECTION_TIMEOUT, 10) || 2000,
});

pool.on('error', (err) => {
  logger.error('Unexpected error on idle database client', { error: err.message });
});

/**
 * Test database connection
 * @returns {Promise<boolean>} True if connection succeeds
 */
async function testConnection() {
  try {
    const client = await pool.connect();
    await client.query('SELECT NOW()');
    client.release();
    logger.info('Database connection successful');
    return true;
  } catch (error) {
    logger.error('Database connection failed', { error: error.message });
    return false;
  }
}

/**
 * Execute a parameterized query
 * @param {string} text - SQL query string
 * @param {Array} params - Query parameters
 * @returns {Promise<import('pg').QueryResult>}
 */
async function query(text, params) {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    if (duration > 1000) {
      logger.warn('Slow query detected', { text, duration, rows: result.rowCount });
    }
    return result;
  } catch (error) {
    logger.error('Query failed', { text, error: error.message });
    throw error;
  }
}

/**
 * Get a client from the pool for transactions
 * @returns {Promise<import('pg').PoolClient>}
 */
async function getClient() {
  return pool.connect();
}

/**
 * Execute a transaction
 * @param {Function} callback - Function receiving a client, should run queries and return result
 * @returns {Promise<*>} Result of the callback
 */
async function transaction(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Create all database tables for the payroll system
 * @returns {Promise<void>}
 */
async function createTables() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ─── Companies ─────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS companies (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) NOT NULL,
        pin VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(255),
        phone VARCHAR(50),
        address TEXT,
        city VARCHAR(100),
        county VARCHAR(100),
        postal_code VARCHAR(20),
        registration_number VARCHAR(100),
        logo_url TEXT,
        settings JSONB DEFAULT '{}',
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // ─── Departments ───────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        code VARCHAR(50) NOT NULL,
        description TEXT,
        head_id UUID,
        budget DECIMAL(15, 2) DEFAULT 0,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(company_id, code)
      )
    `);

    // ─── Designations ──────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS designations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        code VARCHAR(50) NOT NULL,
        min_salary DECIMAL(15, 2),
        max_salary DECIMAL(15, 2),
        grade VARCHAR(50),
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(company_id, code)
      )
    `);

    // ─── Employees ─────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS employees (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        employee_number VARCHAR(50) NOT NULL,
        national_id VARCHAR(50) NOT NULL,
        kra_pin VARCHAR(50) NOT NULL,
        first_name VARCHAR(100) NOT NULL,
        middle_name VARCHAR(100),
        last_name VARCHAR(100) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        phone VARCHAR(50),
        date_of_birth DATE,
        gender VARCHAR(20) DEFAULT 'other',
        marital_status VARCHAR(20) DEFAULT 'single',
        nationality VARCHAR(100) DEFAULT 'Kenyan',
        address TEXT,
        city VARCHAR(100),
        county VARCHAR(100),
        postal_code VARCHAR(20),
        department_id UUID REFERENCES departments(id),
        designation_id UUID REFERENCES designations(id),
        manager_id UUID REFERENCES employees(id),
        employment_type VARCHAR(30) DEFAULT 'full_time',
        employment_status VARCHAR(30) DEFAULT 'active',
        hire_date DATE NOT NULL,
        confirmation_date DATE,
        termination_date DATE,
        basic_salary DECIMAL(15, 2) NOT NULL DEFAULT 0,
        bank_name VARCHAR(255),
        bank_branch VARCHAR(255),
        bank_account VARCHAR(100),
        bank_code VARCHAR(50),
        mobile_money_number VARCHAR(50),
        payment_method VARCHAR(30) DEFAULT 'bank_transfer',
        nhif_number VARCHAR(50),
        nssf_number VARCHAR(50),
        sha_number VARCHAR(50),
        tax_exemption BOOLEAN DEFAULT false,
        tax_exemption_amount DECIMAL(15, 2) DEFAULT 0,
        is_disabled BOOLEAN DEFAULT false,
        has_mortgage BOOLEAN DEFAULT false,
        retirement_contribution DECIMAL(15, 2) DEFAULT 0,
        insurance_premium DECIMAL(15, 2) DEFAULT 0,
        avatar_url TEXT,
        documents JSONB DEFAULT '[]',
        emergency_contact JSONB DEFAULT '{}',
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(company_id, employee_number),
        UNIQUE(company_id, national_id),
        UNIQUE(email)
      )
    `);

    // Add foreign key for department head after employees table exists
    await client.query(`
      DO $$ BEGIN
        ALTER TABLE departments
          ADD CONSTRAINT fk_department_head
          FOREIGN KEY (head_id) REFERENCES employees(id)
          ON DELETE SET NULL;
      EXCEPTION WHEN duplicate_object THEN null;
      END $$;
    `);

    // ─── Allowances ────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS allowances (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        code VARCHAR(50) NOT NULL,
        description TEXT,
        type VARCHAR(30) DEFAULT 'fixed',
        default_amount DECIMAL(15, 2) DEFAULT 0,
        is_taxable BOOLEAN DEFAULT true,
        is_pensionable BOOLEAN DEFAULT false,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(company_id, code)
      )
    `);

    // ─── Deductions ────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS deductions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        code VARCHAR(50) NOT NULL,
        description TEXT,
        type VARCHAR(30) DEFAULT 'fixed',
        default_amount DECIMAL(15, 2) DEFAULT 0,
        is_statutory BOOLEAN DEFAULT false,
        is_recurring BOOLEAN DEFAULT true,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(company_id, code)
      )
    `);

    // ─── Employee Allowances ───────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS employee_allowances (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        allowance_id UUID NOT NULL REFERENCES allowances(id) ON DELETE CASCADE,
        amount DECIMAL(15, 2) NOT NULL DEFAULT 0,
        effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
        effective_to DATE,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(employee_id, allowance_id)
      )
    `);

    // ─── Employee Deductions ───────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS employee_deductions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        deduction_id UUID NOT NULL REFERENCES deductions(id) ON DELETE CASCADE,
        amount DECIMAL(15, 2) NOT NULL DEFAULT 0,
        start_date DATE NOT NULL DEFAULT CURRENT_DATE,
        end_date DATE,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(employee_id, deduction_id)
      )
    `);

    // ─── Benefits ──────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS benefits (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        code VARCHAR(50) NOT NULL,
        description TEXT,
        type VARCHAR(30) NOT NULL,
        taxable_value DECIMAL(15, 2) DEFAULT 0,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(company_id, code)
      )
    `);

    // ─── Employee Benefits ─────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS employee_benefits (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        benefit_id UUID NOT NULL REFERENCES benefits(id) ON DELETE CASCADE,
        taxable_value DECIMAL(15, 2) DEFAULT 0,
        effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
        effective_to DATE,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(employee_id, benefit_id)
      )
    `);

    // ─── Payroll Periods ───────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS payroll_periods (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        name VARCHAR(100) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        pay_date DATE NOT NULL,
        status VARCHAR(30) DEFAULT 'open',
        is_archived BOOLEAN DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(company_id, start_date, end_date)
      )
    `);

    // ─── Payroll Runs ──────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS payroll_runs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        period_id UUID NOT NULL REFERENCES payroll_periods(id) ON DELETE CASCADE,
        run_number VARCHAR(50) NOT NULL,
        status VARCHAR(30) DEFAULT 'draft',
        processed_by UUID REFERENCES employees(id),
        approved_by UUID REFERENCES employees(id),
        processed_at TIMESTAMPTZ,
        approved_at TIMESTAMPTZ,
        notes TEXT,
        total_gross DECIMAL(15, 2) DEFAULT 0,
        total_deductions DECIMAL(15, 2) DEFAULT 0,
        total_net DECIMAL(15, 2) DEFAULT 0,
        total_employer_cost DECIMAL(15, 2) DEFAULT 0,
        employee_count INTEGER DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(company_id, period_id, run_number)
      )
    `);

    // ─── Payslips ──────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS payslips (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        payroll_run_id UUID NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
        employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        employee_number VARCHAR(50) NOT NULL,
        employee_name VARCHAR(255) NOT NULL,
        department VARCHAR(255),
        designation VARCHAR(255),
        period_start DATE NOT NULL,
        period_end DATE NOT NULL,
        pay_date DATE NOT NULL,

        basic_salary DECIMAL(15, 2) NOT NULL DEFAULT 0,
        overtime_amount DECIMAL(15, 2) DEFAULT 0,
        leave_pay_amount DECIMAL(15, 2) DEFAULT 0,
        total_allowances DECIMAL(15, 2) DEFAULT 0,
        gross_salary DECIMAL(15, 2) NOT NULL DEFAULT 0,

        nssf_employee DECIMAL(15, 2) DEFAULT 0,
        sha_employee DECIMAL(15, 2) DEFAULT 0,
        housing_levy_employee DECIMAL(15, 2) DEFAULT 0,
        paye DECIMAL(15, 2) DEFAULT 0,
        personal_relief DECIMAL(15, 2) DEFAULT 0,
        insurance_relief DECIMAL(15, 2) DEFAULT 0,
        other_reliefs DECIMAL(15, 2) DEFAULT 0,
        total_statutory_deductions DECIMAL(15, 2) DEFAULT 0,

        total_custom_deductions DECIMAL(15, 2) DEFAULT 0,
        total_deductions DECIMAL(15, 2) DEFAULT 0,
        net_salary DECIMAL(15, 2) NOT NULL DEFAULT 0,

        nssf_employer DECIMAL(15, 2) DEFAULT 0,
        sha_employer DECIMAL(15, 2) DEFAULT 0,
        housing_levy_employer DECIMAL(15, 2) DEFAULT 0,
        total_employer_contribution DECIMAL(15, 2) DEFAULT 0,
        total_employer_cost DECIMAL(15, 2) DEFAULT 0,

        allowances_detail JSONB DEFAULT '[]',
        deductions_detail JSONB DEFAULT '[]',
        benefits_detail JSONB DEFAULT '[]',

        status VARCHAR(30) DEFAULT 'generated',
        is_emailed BOOLEAN DEFAULT false,
        emailed_at TIMESTAMPTZ,
        pdf_generated BOOLEAN DEFAULT false,
        pdf_url TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(payroll_run_id, employee_id)
      )
    `);

    // ─── Attendance ────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS attendance (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        date DATE NOT NULL,
        clock_in TIMESTAMPTZ,
        clock_out TIMESTAMPTZ,
        hours_worked DECIMAL(5, 2) DEFAULT 0,
        overtime_hours DECIMAL(5, 2) DEFAULT 0,
        status VARCHAR(20) DEFAULT 'present',
        notes TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(employee_id, date)
      )
    `);

    // ─── Leave Requests ────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS leave_requests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        leave_type VARCHAR(50) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        days DECIMAL(5, 1) NOT NULL,
        reason TEXT,
        status VARCHAR(30) DEFAULT 'pending',
        approved_by UUID REFERENCES employees(id),
        approved_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // ─── Leave Balances ────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS leave_balances (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        leave_type VARCHAR(50) NOT NULL,
        year INTEGER NOT NULL,
        entitled DECIMAL(5, 1) DEFAULT 0,
        taken DECIMAL(5, 1) DEFAULT 0,
        carried_over DECIMAL(5, 1) DEFAULT 0,
        balance DECIMAL(5, 1) DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(employee_id, leave_type, year)
      )
    `);

    // ─── Loan Requests ─────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS loan_requests (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        loan_type VARCHAR(50) NOT NULL,
        amount DECIMAL(15, 2) NOT NULL,
        interest_rate DECIMAL(5, 2) DEFAULT 0,
        monthly_deduction DECIMAL(15, 2) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE,
        status VARCHAR(30) DEFAULT 'pending',
        approved_by UUID REFERENCES employees(id),
        approved_at TIMESTAMPTZ,
        remaining_balance DECIMAL(15, 2) DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // ─── Loan Payments ─────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS loan_payments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        loan_id UUID NOT NULL REFERENCES loan_requests(id) ON DELETE CASCADE,
        amount DECIMAL(15, 2) NOT NULL,
        payment_date DATE NOT NULL,
        payslip_id UUID REFERENCES payslips(id),
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // ─── Users (Authentication) ────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        employee_id UUID REFERENCES employees(id) ON DELETE SET NULL,
        company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL DEFAULT 'employee',
        is_active BOOLEAN DEFAULT true,
        last_login TIMESTAMPTZ,
        password_changed_at TIMESTAMPTZ,
        failed_login_attempts INTEGER DEFAULT 0,
        locked_until TIMESTAMPTZ,
        refresh_token TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // ─── Audit Logs ────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
        user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        action VARCHAR(50) NOT NULL,
        entity_type VARCHAR(100) NOT NULL,
        entity_id UUID,
        old_values JSONB,
        new_values JSONB,
        ip_address VARCHAR(45),
        user_agent TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // ─── System Settings ───────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS system_settings (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        setting_key VARCHAR(100) NOT NULL,
        setting_value JSONB NOT NULL,
        description TEXT,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(company_id, setting_key)
      )
    `);

    // ─── Notifications ─────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        type VARCHAR(50) DEFAULT 'info',
        is_read BOOLEAN DEFAULT false,
        link TEXT,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // ─── Public Holidays ───────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS public_holidays (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        date DATE NOT NULL,
        year INTEGER GENERATED ALWAYS AS (EXTRACT(YEAR FROM date)) STORED,
        is_recurring BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW()
      )
    `);

    // ─── Bank Branches ─────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS bank_branches (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        bank_name VARCHAR(255) NOT NULL,
        branch_name VARCHAR(255) NOT NULL,
        branch_code VARCHAR(50) NOT NULL,
        bank_code VARCHAR(50) NOT NULL,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(bank_code, branch_code)
      )
    `);

    // ─── Indexes ───────────────────────────────────────────────────────────
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_employees_company ON employees(company_id)',
      'CREATE INDEX IF NOT EXISTS idx_employees_department ON employees(department_id)',
      'CREATE INDEX IF NOT EXISTS idx_employees_status ON employees(employment_status)',
      'CREATE INDEX IF NOT EXISTS idx_payslips_employee ON payslips(employee_id)',
      'CREATE INDEX IF NOT EXISTS idx_payslips_run ON payslips(payroll_run_id)',
      'CREATE INDEX IF NOT EXISTS idx_payslips_period ON payslips(period_start, period_end)',
      'CREATE INDEX IF NOT EXISTS idx_payroll_runs_company ON payroll_runs(company_id)',
      'CREATE INDEX IF NOT EXISTS idx_payroll_runs_status ON payroll_runs(status)',
      'CREATE INDEX IF NOT EXISTS idx_attendance_employee ON attendance(employee_id)',
      'CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date)',
      'CREATE INDEX IF NOT EXISTS idx_leave_requests_employee ON leave_requests(employee_id)',
      'CREATE INDEX IF NOT EXISTS idx_audit_logs_company ON audit_logs(company_id)',
      'CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id)',
      'CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at)',
      'CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read)',
      'CREATE INDEX IF NOT EXISTS idx_users_company ON users(company_id)',
      'CREATE INDEX IF NOT EXISTS idx_loan_requests_employee ON loan_requests(employee_id)',
      'CREATE INDEX IF NOT EXISTS idx_payroll_periods_company ON payroll_periods(company_id)',
    ];

    for (const idx of indexes) {
      await client.query(idx);
    }

    await client.query('COMMIT');
    logger.info('All database tables and indexes created successfully');
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('Failed to create tables', { error: error.message });
    throw error;
  } finally {
    client.release();
  }
}

// Run table creation if called directly
if (require.main === module) {
  createTables()
    .then(() => {
      logger.info('Migration complete');
      process.exit(0);
    })
    .catch((err) => {
      logger.error('Migration failed', { error: err.message });
      process.exit(1);
    });
}

module.exports = {
  pool,
  query,
  getClient,
  transaction,
  testConnection,
  createTables,
};
