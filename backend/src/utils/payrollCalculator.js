'use strict';

const {
  PAYE_BANDS,
  PERSONAL_RELIEF_MONTHLY,
  INSURANCE_RELIEF_RATE,
  INSURANCE_RELIEF_MAX_MONTHLY,
  NSSF_LOWER_EARNINGS_LIMIT,
  NSSF_UPPER_EARNINGS_LIMIT,
  NSSF_TIER_I_RATE_EMPLOYEE,
  NSSF_TIER_I_RATE_EMPLOYER,
  NSSF_TIER_II_RATE_EMPLOYEE,
  NSSF_TIER_II_RATE_EMPLOYER,
  SHA_RATE_EMPLOYEE,
  SHA_RATE_EMPLOYER,
  HOUSING_LEVY_RATE_EMPLOYEE,
  HOUSING_LEVY_RATE_EMPLOYER,
  WORKING_DAYS_PER_MONTH,
  WORKING_HOURS_PER_DAY,
  OVERTIME_RATE_NORMAL,
  DEFAULT_SETTINGS,
} = require('../config/constants');

/**
 * Round to 2 decimal places
 * @param {number} value
 * @returns {number}
 */
function round(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Clamp a value between min and max
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Calculate gross salary from basic salary and allowances
 * @param {number} basicSalary - Employee's basic monthly salary
 * @param {Array<{amount: number, is_taxable: boolean}>} [allowances=[]] - List of allowances
 * @returns {{ taxableAllowances: number, nonTaxableAllowances: number, totalAllowances: number, grossSalary: number }}
 */
function calculateGrossSalary(basicSalary, allowances = []) {
  let taxableAllowances = 0;
  let nonTaxableAllowances = 0;

  for (const allowance of allowances) {
    const amt = parseFloat(allowance.amount) || 0;
    if (allowance.is_taxable) {
      taxableAllowances += amt;
    } else {
      nonTaxableAllowances += amt;
    }
  }

  const totalAllowances = taxableAllowances + nonTaxableAllowances;
  const grossSalary = basicSalary + totalAllowances;

  return {
    taxableAllowances: round(taxableAllowances),
    nonTaxableAllowances: round(nonTaxableAllowances),
    totalAllowances: round(totalAllowances),
    grossSalary: round(grossSalary),
  };
}

/**
 * Calculate NSSF contributions (Tier I and Tier II)
 * Tier I: on first KES 7,000 — employee 6%, employer 6%
 * Tier II: on KES 7,001 to 36,000 — employee 6%, employer 6%
 *
 * @param {number} grossSalary - Employee's gross salary
 * @param {Object} [settings] - Optional override settings
 * @returns {{ tier1Employee: number, tier1Employer: number, tier2Employee: number, tier2Employer: number, totalEmployee: number, totalEmployer: number, pensionableEarnings: number }}
 */
function calculateNSSF(grossSalary, settings = {}) {
  const lowerLimit = settings.nssf_lower_earnings_limit || NSSF_LOWER_EARNINGS_LIMIT;
  const upperLimit = settings.nssf_upper_earnings_limit || NSSF_UPPER_EARNINGS_LIMIT;
  const tier1RateEmp = settings.nssf_employee_rate || NSSF_TIER_I_RATE_EMPLOYEE;
  const tier1RateEr = settings.nssf_employer_rate || NSSF_TIER_I_RATE_EMPLOYER;
  const tier2RateEmp = settings.nssf_tier_ii_rate_employee || NSSF_TIER_II_RATE_EMPLOYEE;
  const tier2RateEr = settings.nssf_tier_ii_rate_employer || NSSF_TIER_II_RATE_EMPLOYER;

  // Pensionable earnings capped at upper limit
  const pensionableEarnings = Math.min(grossSalary, upperLimit);

  // Tier I: earnings up to lower limit
  const tier1Base = Math.min(pensionableEarnings, lowerLimit);
  const tier1Employee = round(tier1Base * tier1RateEmp);
  const tier1Employer = round(tier1Base * tier1RateEr);

  // Tier II: earnings between lower and upper limit
  const tier2Base = Math.max(0, pensionableEarnings - lowerLimit);
  const tier2Employee = round(tier2Base * tier2RateEmp);
  const tier2Employer = round(tier2Base * tier2RateEr);

  return {
    tier1Employee,
    tier1Employer,
    tier2Employee,
    tier2Employer,
    totalEmployee: round(tier1Employee + tier2Employee),
    totalEmployer: round(tier1Employer + tier2Employer),
    pensionableEarnings,
  };
}

/**
 * Calculate SHA (Social Health Authority) contributions
 * Employee: 2.75% of gross salary
 * Employer: 2.75% of gross salary
 *
 * @param {number} grossSalary - Employee's gross salary
 * @param {Object} [settings] - Optional override settings
 * @returns {{ employee: number, employer: number, total: number }}
 */
function calculateSHA(grossSalary, settings = {}) {
  const empRate = settings.sha_employee_rate || SHA_RATE_EMPLOYEE;
  const erRate = settings.sha_employer_rate || SHA_RATE_EMPLOYER;

  const employee = round(grossSalary * empRate);
  const employer = round(grossSalary * erRate);

  return {
    employee,
    employer,
    total: round(employee + employer),
  };
}

/**
 * Calculate Housing Levy (Affordable Housing Levy)
 * Employee: 1.5% of gross salary
 * Employer: 1.5% of gross salary
 *
 * @param {number} grossSalary - Employee's gross salary
 * @param {Object} [settings] - Optional override settings
 * @returns {{ employee: number, employer: number, total: number }}
 */
function calculateHousingLevy(grossSalary, settings = {}) {
  const empRate = settings.housing_levy_employee_rate || HOUSING_LEVY_RATE_EMPLOYEE;
  const erRate = settings.housing_levy_employer_rate || HOUSING_LEVY_RATE_EMPLOYER;

  const employee = round(grossSalary * empRate);
  const employer = round(grossSalary * erRate);

  return {
    employee,
    employer,
    total: round(employee + employer),
  };
}

/**
 * Calculate insurance relief
 * 15% of annual premium, max KES 60,000/year (5,000/month)
 *
 * @param {number} annualInsurance - Annual insurance premium
 * @param {Object} [settings] - Optional override settings
 * @returns {{ annualRelief: number, monthlyRelief: number }}
 */
function calculateInsuranceRelief(annualInsurance, settings = {}) {
  const rate = settings.insurance_relief_rate || INSURANCE_RELIEF_RATE;
  const maxMonthly = settings.insurance_relief_max_monthly || INSURANCE_RELIEF_MAX_MONTHLY;

  const annualRelief = Math.min(annualInsurance * rate, maxMonthly * 12);
  const monthlyRelief = round(annualRelief / 12);

  return {
    annualRelief: round(annualRelief),
    monthlyRelief: clamp(monthlyRelief, 0, maxMonthly),
  };
}

/**
 * Calculate taxable income
 * Gross salary - NSSF employee contribution + taxable benefits
 * NSSF is deducted before tax (pension deduction)
 *
 * @param {number} grossSalary - Employee's gross salary (including taxable allowances)
 * @param {number} nssfEmployee - Employee's NSSF contribution
 * @param {number} [taxableBenefits=0] - Monthly value of taxable benefits
 * @param {number} [exemptIncome=0] - Exempt income amount
 * @returns {{ taxableIncome: number, benefitsTotal: number }}
 */
function calculateTaxableIncome(grossSalary, nssfEmployee, taxableBenefits = 0, exemptIncome = 0) {
  // NSSF is deducted from gross to arrive at taxable income
  const benefitsTotal = round(taxableBenefits);
  const taxableIncome = round(Math.max(0, grossSalary + benefitsTotal - nssfEmployee - exemptIncome));

  return {
    taxableIncome,
    benefitsTotal,
  };
}

/**
 * Calculate PAYE using Kenya 2026 progressive tax bands
 *
 * @param {number} taxableIncome - Monthly taxable income
 * @param {Object} [reliefs={}] - Tax reliefs to apply
 * @param {number} [reliefs.personalRelief=2880] - Monthly personal relief
 * @param {number} [reliefs.insuranceRelief=0] - Monthly insurance relief
 * @param {number} [reliefs.disabledPersonRelief=0] - Disabled person relief
 * @param {number} [reliefs.ownerOccupiedInterest=0] - Owner-occupied interest relief
 * @param {number} [reliefs.retirementContributionRelief=0] - Retirement contribution relief
 * @param {Object} [settings] - Optional override settings
 * @returns {{ taxBeforeRelief: number, totalReliefs: number, paye: number, effectiveRate: number, breakdown: Array }}
 */
function calculatePAYE(taxableIncome, reliefs = {}, settings = {}) {
  const bands = settings.paye_bands || PAYE_BANDS;

  let taxBeforeRelief = 0;
  let remainingIncome = taxableIncome;
  const breakdown = [];

  for (const band of bands) {
    if (remainingIncome <= 0) break;

    const bandWidth = band.max === Infinity ? Infinity : band.max - band.min + 1;
    const bandIncome = Math.min(remainingIncome, bandWidth);
    const tax = round(bandIncome * band.rate);

    taxBeforeRelief += tax;
    remainingIncome -= bandIncome;

    if (bandIncome > 0) {
      breakdown.push({
        band: `KES ${band.min.toLocaleString()} - ${band.max === Infinity ? 'and above' : band.max.toLocaleString()}`,
        rate: `${(band.rate * 100).toFixed(1)}%`,
        taxableAmount: round(bandIncome),
        tax: round(tax),
      });
    }
  }

  taxBeforeRelief = round(taxBeforeRelief);

  // Apply reliefs
  const personalRelief = reliefs.personalRelief !== undefined
    ? reliefs.personalRelief
    : (settings.personal_relief_monthly || PERSONAL_RELIEF_MONTHLY);

  const insuranceRelief = round(reliefs.insuranceRelief || 0);
  const disabledPersonRelief = round(reliefs.disabledPersonRelief || 0);
  const ownerOccupiedInterest = round(reliefs.ownerOccupiedInterest || 0);
  const retirementContributionRelief = round(reliefs.retirementContributionRelief || 0);

  const totalReliefs = round(
    personalRelief + insuranceRelief + disabledPersonRelief +
    ownerOccupiedInterest + retirementContributionRelief
  );

  // PAYE = Tax before relief - Total reliefs (cannot be negative)
  const paye = round(Math.max(0, taxBeforeRelief - totalReliefs));

  // Effective tax rate
  const effectiveRate = taxableIncome > 0 ? round((paye / taxableIncome) * 100) : 0;

  return {
    taxBeforeRelief,
    personalRelief: round(personalRelief),
    insuranceRelief,
    disabledPersonRelief,
    ownerOccupiedInterest,
    retirementContributionRelief,
    totalReliefs,
    paye,
    effectiveRate,
    breakdown,
  };
}

/**
 * Calculate overtime pay
 * Normal overtime: 1.5x hourly rate
 * Weekend/holiday: 2x hourly rate
 *
 * @param {number} basicSalary - Employee's basic monthly salary
 * @param {number} overtimeHours - Number of overtime hours worked
 * @param {Object} [options={}] - Calculation options
 * @param {number} [options.hoursPerDay=8] - Standard working hours per day
 * @param {number} [options.workingDays=22] - Working days per month
 * @param {number} [options.rate=1.5] - Overtime multiplier
 * @param {number} [settings] - Optional override settings
 * @returns {{ hourlyRate: number, overtimePay: number, overtimeHours: number, rate: number }}
 */
function calculateOvertime(basicSalary, overtimeHours, options = {}, settings = {}) {
  const hoursPerDay = settings.working_hours_per_day || options.hoursPerDay || WORKING_HOURS_PER_DAY;
  const workingDays = settings.working_days_per_month || options.workingDays || WORKING_DAYS_PER_MONTH;
  const rate = options.rate || settings.overtime_rate_normal || OVERTIME_RATE_NORMAL;

  // Hourly rate = monthly salary / (working days * hours per day)
  const hourlyRate = round(basicSalary / (workingDays * hoursPerDay));
  const overtimePay = round(overtimeHours * hourlyRate * rate);

  return {
    hourlyRate,
    overtimePay,
    overtimeHours,
    rate,
  };
}

/**
 * Calculate leave pay for days taken
 *
 * @param {number} basicSalary - Employee's basic monthly salary
 * @param {number} leaveDays - Number of leave days
 * @param {Object} [options={}] - Calculation options
 * @param {number} [options.workingDays=22] - Working days per month
 * @returns {{ dailyRate: number, leavePay: number }}
 */
function calculateLeavePay(basicSalary, leaveDays, options = {}) {
  const workingDays = options.workingDays || WORKING_DAYS_PER_MONTH;
  const dailyRate = round(basicSalary / workingDays);
  const leavePay = round(dailyRate * leaveDays);

  return {
    dailyRate,
    leavePay,
  };
}

/**
 * Calculate total employer costs including all contributions
 *
 * @param {number} grossSalary - Employee's gross salary
 * @param {Object} contributions - Employer contribution breakdown
 * @param {number} contributions.nssfEmployer - Employer NSSF
 * @param {number} contributions.shaEmployer - Employer SHA
 * @param {number} contributions.housingLevyEmployer - Employer Housing Levy
 * @returns {{ totalContributions: number, totalEmployerCost: number, breakdown: Object }}
 */
function calculateEmployerCosts(grossSalary, contributions = {}) {
  const nssfEmployer = round(contributions.nssfEmployer || 0);
  const shaEmployer = round(contributions.shaEmployer || 0);
  const housingLevyEmployer = round(contributions.housingLevyEmployer || 0);

  const totalContributions = round(nssfEmployer + shaEmployer + housingLevyEmployer);
  const totalEmployerCost = round(grossSalary + totalContributions);

  return {
    nssfEmployer,
    shaEmployer,
    housingLevyEmployer,
    totalContributions,
    totalEmployerCost,
  };
}

/**
 * Calculate net pay from gross and all deductions
 *
 * @param {number} grossSalary - Employee's gross salary
 * @param {Object} deductions - All deduction components
 * @param {number} deductions.paye - PAYE tax
 * @param {number} deductions.nssfEmployee - NSSF employee contribution
 * @param {number} deductions.shaEmployee - SHA employee contribution
 * @param {number} deductions.housingLevyEmployee - Housing Levy employee
 * @param {number} deductions.customDeductions - Total custom/voluntary deductions
 * @returns {{ totalDeductions: number, netPay: number, breakdown: Object }}
 */
function calculateNetPay(grossSalary, deductions = {}) {
  const paye = round(deductions.paye || 0);
  const nssfEmployee = round(deductions.nssfEmployee || 0);
  const shaEmployee = round(deductions.shaEmployee || 0);
  const housingLevyEmployee = round(deductions.housingLevyEmployee || 0);
  const customDeductions = round(deductions.customDeductions || 0);

  const totalStatutory = round(paye + nssfEmployee + shaEmployee + housingLevyEmployee);
  const totalDeductions = round(totalStatutory + customDeductions);
  const netPay = round(Math.max(0, grossSalary - totalDeductions));

  return {
    paye,
    nssfEmployee,
    shaEmployee,
    housingLevyEmployee,
    totalStatutoryDeductions: totalStatutory,
    customDeductions,
    totalDeductions,
    netPay,
  };
}

/**
 * FULL PAYROLL PROCESSING FUNCTION
 * Processes a complete payroll calculation for a single employee
 *
 * @param {Object} employee - Employee record from database
 * @param {number} employee.basic_salary - Basic monthly salary
 * @param {Object} payrollInputs - Payroll period inputs
 * @param {Array} [payrollInputs.allowances=[]] - Employee's active allowances
 * @param {Array} [payrollInputs.deductions=[]] - Employee's custom deductions
 * @param {Array} [payrollInputs.benefits=[]] - Employee's taxable benefits
 * @param {number} [payrollInputs.overtimeHours=0] - Overtime hours in period
 * @param {number} [payrollInputs.leaveDays=0] - Leave days in period
 * @param {number} [payrollInputs.hoursWorked=0] - Actual hours worked
 * @param {Object} [settings] - Company payroll settings override
 * @returns {Object} Complete payroll breakdown
 */
function processPayroll(employee, payrollInputs, settings = {}) {
  const mergedSettings = { ...DEFAULT_SETTINGS, ...settings };

  const basicSalary = round(parseFloat(employee.basic_salary) || 0);
  const allowances = payrollInputs.allowances || [];
  const customDeductions = payrollInputs.deductions || [];
  const benefits = payrollInputs.benefits || [];
  const overtimeHours = parseFloat(payrollInputs.overtimeHours) || 0;
  const leaveDays = parseFloat(payrollInputs.leaveDays) || 0;

  // ── Step 1: Gross Salary ──────────────────────────────────────────────────
  const gross = calculateGrossSalary(basicSalary, allowances);

  // ── Step 2: Overtime Pay ──────────────────────────────────────────────────
  const overtime = calculateOvertime(basicSalary, overtimeHours, {}, mergedSettings);

  // ── Step 3: Leave Pay ─────────────────────────────────────────────────────
  const leavePay = calculateLeavePay(basicSalary, leaveDays);

  // Total gross including overtime and leave pay
  const totalGross = round(gross.grossSalary + overtime.overtimePay + leavePay.leavePay);

  // ── Step 4: NSSF (before tax deduction) ───────────────────────────────────
  const nssf = calculateNSSF(totalGross, mergedSettings);

  // ── Step 5: Taxable Benefits ──────────────────────────────────────────────
  let totalTaxableBenefits = 0;
  const benefitsDetail = [];
  for (const benefit of benefits) {
    const val = round(parseFloat(benefit.taxable_value) || 0);
    totalTaxableBenefits += val;
    benefitsDetail.push({
      name: benefit.name || benefit.code,
      taxableValue: val,
    });
  }

  // ── Step 6: Taxable Income ────────────────────────────────────────────────
  const taxable = calculateTaxableIncome(totalGross, nssf.totalEmployee, totalTaxableBenefits);

  // ── Step 7: Insurance Relief ──────────────────────────────────────────────
  const insurancePremium = parseFloat(employee.insurance_premium) || 0;
  const insuranceRelief = calculateInsuranceRelief(insurancePremium * 12, mergedSettings);

  // ── Step 8: Disability Relief ─────────────────────────────────────────────
  const disabledPersonRelief = employee.is_disabled
    ? (mergedSettings.disabled_person_relief || 1500)
    : 0;

  // ── Step 9: Owner-Occupied Interest Relief ────────────────────────────────
  const ownerOccupiedInterest = employee.has_mortgage
    ? (mergedSettings.owner_occupied_interest_relief || 10000)
    : 0;

  // ── Step 10: Retirement Contribution Relief ───────────────────────────────
  const annualRetirementContrib = (parseFloat(employee.retirement_contribution) || 0) * 12;
  const maxRetirementRelief = (mergedSettings.retirement_contribution_relief_max_annual || 360000);
  const annualRetirementRelief = Math.min(annualRetirementContrib, maxRetirementRelief);
  const monthlyRetirementRelief = round(annualRetirementRelief / 12);

  // ── Step 11: PAYE ─────────────────────────────────────────────────────────
  const paye = calculatePAYE(taxable.taxableIncome, {
    personalRelief: mergedSettings.personal_relief_monthly || PERSONAL_RELIEF_MONTHLY,
    insuranceRelief: insuranceRelief.monthlyRelief,
    disabledPersonRelief,
    ownerOccupiedInterest,
    retirementContributionRelief: monthlyRetirementRelief,
  }, mergedSettings);

  // ── Step 12: SHA ──────────────────────────────────────────────────────────
  const sha = calculateSHA(totalGross, mergedSettings);

  // ── Step 13: Housing Levy ─────────────────────────────────────────────────
  const housingLevy = calculateHousingLevy(totalGross, mergedSettings);

  // ── Step 14: Custom Deductions ────────────────────────────────────────────
  let totalCustomDeductions = 0;
  const deductionsDetail = [];
  for (const deduction of customDeductions) {
    const amt = round(parseFloat(deduction.amount) || 0);
    totalCustomDeductions += amt;
    deductionsDetail.push({
      name: deduction.name || deduction.code,
      amount: amt,
    });
  }

  // ── Step 15: Net Pay ──────────────────────────────────────────────────────
  const netPay = calculateNetPay(totalGross, {
    paye: paye.paye,
    nssfEmployee: nssf.totalEmployee,
    shaEmployee: sha.employee,
    housingLevyEmployee: housingLevy.employee,
    customDeductions: totalCustomDeductions,
  });

  // ── Step 16: Employer Costs ───────────────────────────────────────────────
  const employerCosts = calculateEmployerCosts(totalGross, {
    nssfEmployer: nssf.totalEmployer,
    shaEmployer: sha.employer,
    housingLevyEmployer: housingLevy.employer,
  });

  // ── Assemble Complete Result ──────────────────────────────────────────────
  return {
    // Employee info
    employeeId: employee.id,
    employeeNumber: employee.employee_number,
    employeeName: `${employee.first_name} ${employee.middle_name || ''} ${employee.last_name}`.trim(),
    department: employee.department_name || '',
    designation: employee.designation_name || '',

    // Salary components
    basicSalary: round(basicSalary),
    overtimePay: overtime.overtimePay,
    overtimeHours,
    leavePay: leavePay.leavePay,
    leaveDays,
    allowances: {
      taxable: gross.taxableAllowances,
      nonTaxable: gross.nonTaxableAllowances,
      total: gross.totalAllowances,
      detail: allowances.map((a) => ({
        name: a.name || a.code,
        amount: round(parseFloat(a.amount) || 0),
        isTaxable: a.is_taxable,
      })),
    },

    // Gross
    grossSalary: totalGross,

    // NSSF
    nssf: {
      tier1Employee: nssf.tier1Employee,
      tier1Employer: nssf.tier1Employer,
      tier2Employee: nssf.tier2Employee,
      tier2Employer: nssf.tier2Employer,
      totalEmployee: nssf.totalEmployee,
      totalEmployer: nssf.totalEmployer,
    },

    // SHA
    sha: {
      employee: sha.employee,
      employer: sha.employer,
      total: sha.total,
    },

    // Housing Levy
    housingLevy: {
      employee: housingLevy.employee,
      employer: housingLevy.employer,
      total: housingLevy.total,
    },

    // Tax calculation
    taxableIncome: taxable.taxableIncome,
    taxBeforeRelief: paye.taxBeforeRelief,
    reliefs: {
      personalRelief: paye.personalRelief,
      insuranceRelief: paye.insuranceRelief,
      disabledPersonRelief: paye.disabledPersonRelief,
      ownerOccupiedInterest: paye.ownerOccupiedInterest,
      retirementContributionRelief: paye.retirementContributionRelief,
      total: paye.totalReliefs,
    },
    paye: paye.paye,
    effectiveTaxRate: paye.effectiveRate,
    taxBreakdown: paye.breakdown,

    // Benefits
    benefits: {
      totalTaxableValue: totalTaxableBenefits,
      detail: benefitsDetail,
    },

    // Custom deductions
    customDeductions: {
      total: totalCustomDeductions,
      detail: deductionsDetail,
    },

    // Totals
    totalStatutoryDeductions: round(
      paye.paye + nssf.totalEmployee + sha.employee + housingLevy.employee
    ),
    totalDeductions: netPay.totalDeductions,
    netSalary: netPay.netPay,

    // Employer perspective
    employerContributions: {
      nssf: nssf.totalEmployer,
      sha: sha.employer,
      housingLevy: housingLevy.employer,
      total: employerCosts.totalContributions,
    },
    totalEmployerCost: employerCosts.totalEmployerCost,
  };
}

/**
 * Validate payroll calculation inputs
 * @param {Object} employee
 * @param {Object} payrollInputs
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validatePayrollInputs(employee, payrollInputs) {
  const errors = [];

  if (!employee) {
    errors.push('Employee record is required');
    return { valid: false, errors };
  }

  if (!employee.basic_salary || parseFloat(employee.basic_salary) <= 0) {
    errors.push('Basic salary must be greater than 0');
  }

  if (!employee.employee_number) {
    errors.push('Employee number is required');
  }

  if (payrollInputs.overtimeHours && parseFloat(payrollInputs.overtimeHours) < 0) {
    errors.push('Overtime hours cannot be negative');
  }

  if (payrollInputs.leaveDays && parseFloat(payrollInputs.leaveDays) < 0) {
    errors.push('Leave days cannot be negative');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

module.exports = {
  round,
  clamp,
  calculateGrossSalary,
  calculateNSSF,
  calculateSHA,
  calculateHousingLevy,
  calculateInsuranceRelief,
  calculateTaxableIncome,
  calculatePAYE,
  calculateOvertime,
  calculateLeavePay,
  calculateEmployerCosts,
  calculateNetPay,
  processPayroll,
  validatePayrollInputs,
};
