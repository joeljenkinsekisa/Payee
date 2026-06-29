'use strict';

const express = require('express');
const { authenticate } = require('../middleware/auth');
const { asyncHandler, ApiError } = require('../middleware/errorHandler');
const {
  calculatePAYE, calculateNSSF, calculateSHA, calculateHousingLevy,
  calculateNetPay, calculateOvertime, calculateEmployerCosts, calculateGrossSalary,
  processPayroll,
} = require('../utils/payrollCalculator');

const router = express.Router();

router.use(authenticate);

// ─── POST /api/calculators/paye ──────────────────────────────────────────────
router.post('/paye', asyncHandler(async (req, res) => {
  const { taxable_income, personal_relief, insurance_relief, disabled_person_relief,
          owner_occupied_interest, retirement_contribution_relief } = req.body;

  if (taxable_income === undefined || taxable_income === null) {
    throw new ApiError(400, 'taxable_income is required');
  }

  const result = calculatePAYE(parseFloat(taxable_income), {
    personalRelief: personal_relief,
    insuranceRelief: insurance_relief,
    disabledPersonRelief: disabled_person_relief,
    ownerOccupiedInterest: owner_occupied_interest,
    retirementContributionRelief: retirement_contribution_relief,
  });

  res.json({ success: true, data: result });
}));

// ─── POST /api/calculators/nssf ──────────────────────────────────────────────
router.post('/nssf', asyncHandler(async (req, res) => {
  const { gross_salary } = req.body;

  if (gross_salary === undefined || gross_salary === null) {
    throw new ApiError(400, 'gross_salary is required');
  }

  const result = calculateNSSF(parseFloat(gross_salary));

  res.json({ success: true, data: result });
}));

// ─── POST /api/calculators/sha ───────────────────────────────────────────────
router.post('/sha', asyncHandler(async (req, res) => {
  const { gross_salary } = req.body;

  if (gross_salary === undefined || gross_salary === null) {
    throw new ApiError(400, 'gross_salary is required');
  }

  const result = calculateSHA(parseFloat(gross_salary));

  res.json({ success: true, data: result });
}));

// ─── POST /api/calculators/housing-levy ──────────────────────────────────────
router.post('/housing-levy', asyncHandler(async (req, res) => {
  const { gross_salary } = req.body;

  if (gross_salary === undefined || gross_salary === null) {
    throw new ApiError(400, 'gross_salary is required');
  }

  const result = calculateHousingLevy(parseFloat(gross_salary));

  res.json({ success: true, data: result });
}));

// ─── POST /api/calculators/net-pay ───────────────────────────────────────────
router.post('/net-pay', asyncHandler(async (req, res) => {
  const { gross_salary, paye, nssf_employee, sha_employee, housing_levy_employee, custom_deductions } = req.body;

  if (gross_salary === undefined || gross_salary === null) {
    throw new ApiError(400, 'gross_salary is required');
  }

  const result = calculateNetPay(parseFloat(gross_salary), {
    paye: paye || 0,
    nssfEmployee: nssf_employee || 0,
    shaEmployee: sha_employee || 0,
    housingLevyEmployee: housing_levy_employee || 0,
    customDeductions: custom_deductions || 0,
  });

  res.json({ success: true, data: result });
}));

// ─── POST /api/calculators/gross-up ──────────────────────────────────────────
router.post('/gross-up', asyncHandler(async (req, res) => {
  const { net_pay, paye_rate } = req.body;

  if (net_pay === undefined || net_pay === null) {
    throw new ApiError(400, 'net_pay is required');
  }

  // Simple gross-up calculation
  const rate = paye_rate || 0.30; // Default 30% effective rate
  const grossPay = parseFloat(net_pay) / (1 - rate);

  // Recalculate with proper PAYE
  const nssf = calculateNSSF(grossPay);
  const sha = calculateSHA(grossPay);
  const housingLevy = calculateHousingLevy(grossPay);
  const taxableIncome = grossPay - nssf.totalEmployee;
  const paye = calculatePAYE(taxableIncome);
  const net = calculateNetPay(grossPay, {
    paye: paye.paye,
    nssfEmployee: nssf.totalEmployee,
    shaEmployee: sha.employee,
    housingLevyEmployee: housingLevy.employee,
  });

  res.json({
    success: true,
    data: {
      target_net_pay: parseFloat(net_pay),
      estimated_gross: Math.round(grossPay * 100) / 100,
      calculated_net_pay: net.netPay,
      paye: paye.paye,
      nssf: nssf.totalEmployee,
      sha: sha.employee,
      housing_levy: housingLevy.employee,
      total_deductions: net.totalDeductions,
    },
  });
}));

// ─── POST /api/calculators/overtime ──────────────────────────────────────────
router.post('/overtime', asyncHandler(async (req, res) => {
  const { basic_salary, overtime_hours, rate_type = 'normal' } = req.body;

  if (basic_salary === undefined || overtime_hours === undefined) {
    throw new ApiError(400, 'basic_salary and overtime_hours are required');
  }

  const rates = { normal: 1.5, weekend: 2.0, holiday: 2.0 };
  const rate = rates[rate_type] || 1.5;

  const result = calculateOvertime(parseFloat(basic_salary), parseFloat(overtime_hours), { rate });

  res.json({ success: true, data: result });
}));

// ─── POST /api/calculators/employer-cost ─────────────────────────────────────
router.post('/employer-cost', asyncHandler(async (req, res) => {
  const { gross_salary } = req.body;

  if (gross_salary === undefined || gross_salary === null) {
    throw new ApiError(400, 'gross_salary is required');
  }

  const gross = parseFloat(gross_salary);
  const nssf = calculateNSSF(gross);
  const sha = calculateSHA(gross);
  const housingLevy = calculateHousingLevy(gross);

  const result = calculateEmployerCosts(gross, {
    nssfEmployer: nssf.totalEmployer,
    shaEmployer: sha.employer,
    housingLevyEmployer: housingLevy.employer,
  });

  res.json({
    success: true,
    data: {
      gross_salary: gross,
      ...result,
      breakdown: {
        nssf: { employer: nssf.totalEmployer },
        sha: { employer: sha.employer },
        housing_levy: { employer: housingLevy.employer },
      },
    },
  });
}));

module.exports = router;
