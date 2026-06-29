'use strict';

/**
 * Kenya 2026 Payroll Constants
 * Based on Kenya Revenue Authority (KRA) and regulatory body guidelines
 */

// ─── PAYE Tax Bands (Monthly) ────────────────────────────────────────────────
const PAYE_BANDS = [
  { min: 0, max: 24000, rate: 0.10 },
  { min: 24001, max: 32333, rate: 0.25 },
  { min: 32334, max: 500000, rate: 0.30 },
  { min: 500001, max: 800000, rate: 0.325 },
  { min: 800001, max: Infinity, rate: 0.35 },
];

// Annual PAYE bands (for annualized calculations)
const PAYE_BANDS_ANNUAL = [
  { min: 0, max: 288000, rate: 0.10 },
  { min: 288001, max: 388000, rate: 0.25 },
  { min: 388001, max: 6000000, rate: 0.30 },
  { min: 6000001, max: 9600000, rate: 0.325 },
  { min: 9600001, max: Infinity, rate: 0.35 },
];

// ─── Tax Reliefs ──────────────────────────────────────────────────────────────
const PERSONAL_RELIEF_MONTHLY = 2880;
const PERSONAL_RELIEF_ANNUAL = 34560;

const INSURANCE_RELIEF_RATE = 0.15;
const INSURANCE_RELIEF_MAX_ANNUAL = 60000;
const INSURANCE_RELIEF_MAX_MONTHLY = 5000;

const DISABLED_PERSON_RELIEF_MONTHLY = 1500;
const DISABLED_PERSON_RELIEF_ANNUAL = 18000;

const OWNER_OCCUPIED_INTEREST_RELIEF_MAX_ANNUAL = 120000;
const OWNER_OCCUPIED_INTEREST_RELIEF_MAX_MONTHLY = 10000;

const RETIREMENT_CONTRIBUTION_RELIEF_MAX_ANNUAL = 360000;
const RETIREMENT_CONTRIBUTION_RELIEF_MAX_MONTHLY = 30000;

const INVESTMENT_RELIEF_MAX_ANNUAL = 50000;

const EXEMPT_INCOME_LIMIT_MONTHLY = 25000;

// ─── NSSF (National Social Security Fund) ────────────────────────────────────
const NSSF_LOWER_EARNINGS_LIMIT = 7000;   // Tier I ceiling
const NSSF_UPPER_EARNINGS_LIMIT = 36000;  // Tier II ceiling

const NSSF_TIER_I_RATE_EMPLOYEE = 0.06;
const NSSF_TIER_I_RATE_EMPLOYER = 0.06;
const NSSF_TIER_II_RATE_EMPLOYEE = 0.06;
const NSSF_TIER_II_RATE_EMPLOYER = 0.06;

// Maximum NSSF contributions
const NSSF_MAX_TIER_I_EMPLOYEE = 7000 * 0.06;   // 420
const NSSF_MAX_TIER_I_EMPLOYER = 7000 * 0.06;   // 420
const NSSF_MAX_TIER_II_EMPLOYEE = (36000 - 7000) * 0.06; // 1740
const NSSF_MAX_TIER_II_EMPLOYER = (36000 - 7000) * 0.06; // 1740
const NSSF_MAX_TOTAL_EMPLOYEE = NSSF_MAX_TIER_I_EMPLOYEE + NSSF_MAX_TIER_II_EMPLOYEE; // 2160
const NSSF_MAX_TOTAL_EMPLOYER = NSSF_MAX_TIER_I_EMPLOYER + NSSF_MAX_TIER_II_EMPLOYER; // 2160

// ─── SHA (Social Health Authority) ───────────────────────────────────────────
const SHA_RATE_EMPLOYEE = 0.0275;
const SHA_RATE_EMPLOYER = 0.0275;
const SHA_MIN_EARNINGS = 0;
const SHA_MAX_EARNINGS = Infinity; // No upper limit

// ─── Housing Levy (Affordable Housing Levy) ──────────────────────────────────
const HOUSING_LEVY_RATE_EMPLOYEE = 0.015;
const HOUSING_LEVY_RATE_EMPLOYER = 0.015;

// ─── Overtime ─────────────────────────────────────────────────────────────────
const OVERTIME_NORMAL_HOURS_PER_WEEK = 52;
const OVERTIME_HOURS_PER_DAY = 8;
const OVERTIME_WEEKLY_LIMIT = 48;
const OVERTIME_RATE_NORMAL = 1.5;    // 1.5x for first 9 hours overtime per week
const OVERTIME_RATE_WEEKEND = 2.0;   // 2x for weekend work
const OVERTIME_RATE_HOLIDAY = 2.0;   // 2x for public holidays

// ─── Leave ────────────────────────────────────────────────────────────────────
const ANNUAL_LEAVE_DAYS = 21;
const PUBLIC_HOLIDAYS_PER_YEAR = 12; // Kenya public holidays

// ─── Working Days ─────────────────────────────────────────────────────────────
const WORKING_DAYS_PER_MONTH = 22;
const WORKING_DAYS_PER_YEAR = 264;
const WORKING_HOURS_PER_DAY = 8;
const WORKING_HOURS_PER_MONTH = 176;

// ─── Salary Thresholds ───────────────────────────────────────────────────────
const MINIMUM_WAGE = 15000; // Kenya minimum wage 2026
const NHIF_LOWER_LIMIT = 0;
const NHIF_UPPER_LIMIT = 100000;

// ─── Employee Types ───────────────────────────────────────────────────────────
const EMPLOYEE_TYPES = {
  FULL_TIME: 'full_time',
  PART_TIME: 'part_time',
  CONTRACT: 'contract',
  INTERN: 'intern',
  CONSULTANT: 'consultant',
};

// ─── Payroll Status ───────────────────────────────────────────────────────────
const PAYROLL_STATUS = {
  DRAFT: 'draft',
  PENDING_APPROVAL: 'pending_approval',
  APPROVED: 'approved',
  PROCESSED: 'processed',
  PAID: 'paid',
  CANCELLED: 'cancelled',
};

// ─── Payment Methods ──────────────────────────────────────────────────────────
const PAYMENT_METHODS = {
  BANK_TRANSFER: 'bank_transfer',
  MOBILE_MONEY: 'mobile_money',
  CHEQUE: 'cheque',
  CASH: 'cash',
};

// ─── Gender Options ───────────────────────────────────────────────────────────
const GENDER = {
  MALE: 'male',
  FEMALE: 'female',
  OTHER: 'other',
};

// ─── Employment Status ────────────────────────────────────────────────────────
const EMPLOYMENT_STATUS = {
  ACTIVE: 'active',
  ON_LEAVE: 'on_leave',
  SUSPENDED: 'suspended',
  TERMINATED: 'terminated',
  RESIGNED: 'resigned',
  RETIRED: 'retired',
};

// ─── Roles ────────────────────────────────────────────────────────────────────
const ROLES = {
  SUPER_ADMIN: 'super_admin',
  HR_MANAGER: 'hr_manager',
  PAYROLL_OFFICER: 'payroll_officer',
  ACCOUNTANT: 'accountant',
  EMPLOYEE: 'employee',
  DEPARTMENT_HEAD: 'department_head',
};

// ─── Default Settings (overridable from DB) ───────────────────────────────────
const DEFAULT_SETTINGS = {
  paye_bands: PAYE_BANDS,
  personal_relief_monthly: PERSONAL_RELIEF_MONTHLY,
  insurance_relief_rate: INSURANCE_RELIEF_RATE,
  insurance_relief_max_monthly: INSURANCE_RELIEF_MAX_MONTHLY,
  nssf_lower_earnings_limit: NSSF_LOWER_EARNINGS_LIMIT,
  nssf_upper_earnings_limit: NSSF_UPPER_EARNINGS_LIMIT,
  nssf_employee_rate: NSSF_TIER_I_RATE_EMPLOYEE,
  nssf_employer_rate: NSSF_TIER_I_RATE_EMPLOYER,
  sha_employee_rate: SHA_RATE_EMPLOYEE,
  sha_employer_rate: SHA_RATE_EMPLOYER,
  housing_levy_employee_rate: HOUSING_LEVY_RATE_EMPLOYEE,
  housing_levy_employer_rate: HOUSING_LEVY_RATE_EMPLOYER,
  working_days_per_month: WORKING_DAYS_PER_MONTH,
  working_hours_per_day: WORKING_HOURS_PER_DAY,
  overtime_rate_normal: OVERTIME_RATE_NORMAL,
  overtime_rate_weekend: OVERTIME_RATE_WEEKEND,
  annual_leave_days: ANNUAL_LEAVE_DAYS,
  minimum_wage: MINIMUM_WAGE,
  company_name: process.env.COMPANY_NAME || 'Payee Company Ltd',
  company_pin: process.env.COMPANY_PIN || '',
  pay_frequency: 'monthly',
};

module.exports = {
  PAYE_BANDS,
  PAYE_BANDS_ANNUAL,
  PERSONAL_RELIEF_MONTHLY,
  PERSONAL_RELIEF_ANNUAL,
  INSURANCE_RELIEF_RATE,
  INSURANCE_RELIEF_MAX_ANNUAL,
  INSURANCE_RELIEF_MAX_MONTHLY,
  DISABLED_PERSON_RELIEF_MONTHLY,
  DISABLED_PERSON_RELIEF_ANNUAL,
  OWNER_OCCUPIED_INTEREST_RELIEF_MAX_ANNUAL,
  OWNER_OCCUPIED_INTEREST_RELIEF_MAX_MONTHLY,
  RETIREMENT_CONTRIBUTION_RELIEF_MAX_ANNUAL,
  RETIREMENT_CONTRIBUTION_RELIEF_MAX_MONTHLY,
  INVESTMENT_RELIEF_MAX_ANNUAL,
  EXEMPT_INCOME_LIMIT_MONTHLY,
  NSSF_LOWER_EARNINGS_LIMIT,
  NSSF_UPPER_EARNINGS_LIMIT,
  NSSF_TIER_I_RATE_EMPLOYEE,
  NSSF_TIER_I_RATE_EMPLOYER,
  NSSF_TIER_II_RATE_EMPLOYEE,
  NSSF_TIER_II_RATE_EMPLOYER,
  NSSF_MAX_TIER_I_EMPLOYEE,
  NSSF_MAX_TIER_I_EMPLOYER,
  NSSF_MAX_TIER_II_EMPLOYEE,
  NSSF_MAX_TIER_II_EMPLOYER,
  NSSF_MAX_TOTAL_EMPLOYEE,
  NSSF_MAX_TOTAL_EMPLOYER,
  SHA_RATE_EMPLOYEE,
  SHA_RATE_EMPLOYER,
  SHA_MIN_EARNINGS,
  SHA_MAX_EARNINGS,
  HOUSING_LEVY_RATE_EMPLOYEE,
  HOUSING_LEVY_RATE_EMPLOYER,
  OVERTIME_NORMAL_HOURS_PER_WEEK,
  OVERTIME_HOURS_PER_DAY,
  OVERTIME_WEEKLY_LIMIT,
  OVERTIME_RATE_NORMAL,
  OVERTIME_RATE_WEEKEND,
  OVERTIME_RATE_HOLIDAY,
  ANNUAL_LEAVE_DAYS,
  PUBLIC_HOLIDAYS_PER_YEAR,
  WORKING_DAYS_PER_MONTH,
  WORKING_DAYS_PER_YEAR,
  WORKING_HOURS_PER_DAY,
  WORKING_HOURS_PER_MONTH,
  MINIMUM_WAGE,
  NHIF_LOWER_LIMIT,
  NHIF_UPPER_LIMIT,
  EMPLOYEE_TYPES,
  PAYROLL_STATUS,
  PAYMENT_METHODS,
  GENDER,
  EMPLOYMENT_STATUS,
  ROLES,
  DEFAULT_SETTINGS,
};
