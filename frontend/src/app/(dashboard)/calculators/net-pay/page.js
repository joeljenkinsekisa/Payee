'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';
import { Wallet, ArrowLeft, Info, ChevronDown, ChevronUp } from 'lucide-react';
import Link from 'next/link';

const TAX_BANDS = [
  { min: 0, max: 24000, rate: 0.10 },
  { min: 24001, max: 32333, rate: 0.25 },
  { min: 32334, max: 500000, rate: 0.30 },
  { min: 500001, max: 800000, rate: 0.325 },
  { min: 800001, max: Infinity, rate: 0.35 },
];

const PERSONAL_RELIEF = 2880;
const INSURANCE_RELIEF_RATE = 0.15;
const MAX_INSURANCE_RELIEF = 5000;
const NSSF_RATE = 0.06;
const TIER_I_UPPER = 7000;
const TIER_II_UPPER = 36000;
const SHA_RATE = 0.0275;
const HOUSING_LEVY_RATE = 0.015;

function calculateNetPay(inputs) {
  const {
    basicSalary = 0,
    houseAllowance = 0,
    transportAllowance = 0,
    otherAllowances = 0,
    insurancePremium = 0,
    pensionContribution = 0,
    otherDeductions = 0,
  } = inputs;

  const grossSalary = basicSalary + houseAllowance + transportAllowance + otherAllowances;

  // NSSF
  const tierI = Math.min(grossSalary, TIER_I_UPPER) * NSSF_RATE;
  const tierII = Math.max(0, Math.min(grossSalary, TIER_II_UPPER) - TIER_I_UPPER) * NSSF_RATE;
  const nssf = tierI + tierII;

  // SHA
  const sha = grossSalary * SHA_RATE;

  // Housing Levy
  const housingLevy = grossSalary * HOUSING_LEVY_RATE;

  // PAYE
  const taxableIncome = Math.max(0, grossSalary - nssf - pensionContribution);
  let remaining = taxableIncome;
  let totalTax = 0;
  for (const band of TAX_BANDS) {
    if (remaining <= 0) break;
    const bandWidth = band.max === Infinity ? remaining : band.max - band.min + 1;
    const amountInBand = Math.min(remaining, bandWidth);
    totalTax += amountInBand * band.rate;
    remaining -= amountInBand;
  }

  const monthlyInsurance = insurancePremium / 12;
  const insuranceRelief = Math.min(monthlyInsurance * INSURANCE_RELIEF_RATE, MAX_INSURANCE_RELIEF);
  const totalReliefs = PERSONAL_RELIEF + insuranceRelief;
  const paye = Math.max(0, totalTax - totalReliefs);

  const totalDeductions = nssf + sha + housingLevy + paye + otherDeductions;
  const netPay = grossSalary - totalDeductions;

  return {
    grossSalary,
    earnings: { basicSalary, houseAllowance, transportAllowance, otherAllowances },
    nssf: { tierI, tierII, total: nssf },
    sha,
    housingLevy,
    paye: { taxableIncome, totalTax, insuranceRelief, personalRelief: PERSONAL_RELIEF, totalReliefs, netPaye: paye },
    otherDeductions,
    totalDeductions,
    netPay,
  };
}

export default function NetPayPage() {
  const [inputs, setInputs] = useState({
    basicSalary: '',
    houseAllowance: '',
    transportAllowance: '',
    otherAllowances: '',
    insurancePremium: '',
    pensionContribution: '',
    otherDeductions: '',
  });
  const [result, setResult] = useState(null);
  const [showEarnings, setShowEarnings] = useState(true);
  const [showDeductions, setShowDeductions] = useState(true);

  const handleChange = (field) => (e) => {
    setInputs((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleCalculate = () => {
    const parsed = {};
    for (const [key, val] of Object.entries(inputs)) {
      parsed[key] = parseFloat(val) || 0;
    }
    setResult(calculateNetPay(parsed));
  };

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <Link href="/calculators" className="inline-flex items-center gap-1 text-sm text-indigo-600 dark:text-indigo-400 hover:underline mb-2">
            <ArrowLeft size={14} /> Back to Calculators
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Net Pay Calculator</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Complete breakdown of all earnings and deductions
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <Card title="Earnings">
              <div className="space-y-4">
                <Input label="Basic Salary (KES)" type="number" placeholder="0.00" value={inputs.basicSalary} onChange={handleChange('basicSalary')} />
                <Input label="House Allowance (KES)" type="number" placeholder="0.00" value={inputs.houseAllowance} onChange={handleChange('houseAllowance')} />
                <Input label="Transport Allowance (KES)" type="number" placeholder="0.00" value={inputs.transportAllowance} onChange={handleChange('transportAllowance')} />
                <Input label="Other Allowances (KES)" type="number" placeholder="0.00" value={inputs.otherAllowances} onChange={handleChange('otherAllowances')} />
              </div>
            </Card>
            <Card title="Deductions" className="mt-4">
              <div className="space-y-4">
                <Input label="Annual Insurance Premium (KES)" type="number" placeholder="0.00" value={inputs.insurancePremium} onChange={handleChange('insurancePremium')} />
                <Input label="Monthly Pension Contribution (KES)" type="number" placeholder="0.00" value={inputs.pensionContribution} onChange={handleChange('pensionContribution')} />
                <Input label="Other Deductions (KES)" type="number" placeholder="0.00" value={inputs.otherDeductions} onChange={handleChange('otherDeductions')} />
              </div>
            </Card>
            <Button onClick={handleCalculate} className="w-full mt-4" icon={Wallet}>
              Calculate Net Pay
            </Button>
          </div>

          <div className="lg:col-span-2">
            {result ? (
              <>
                <Card title="Earnings Breakdown" className="mb-4">
                  <button
                    onClick={() => setShowEarnings(!showEarnings)}
                    className="w-full flex items-center justify-between text-sm text-gray-500 dark:text-gray-400 mb-2"
                  >
                    <span>Toggle breakdown</span>
                    {showEarnings ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  {showEarnings && (
                    <div className="space-y-2">
                      <DetailRow label="Basic Salary" value={result.earnings.basicSalary} />
                      <DetailRow label="House Allowance" value={result.earnings.houseAllowance} />
                      <DetailRow label="Transport Allowance" value={result.earnings.transportAllowance} />
                      <DetailRow label="Other Allowances" value={result.earnings.otherAllowances} />
                      <div className="flex justify-between items-center py-2 pt-3 border-t border-gray-200 dark:border-gray-700 font-semibold">
                        <span className="text-gray-900 dark:text-white">Gross Salary</span>
                        <span className="text-indigo-600 dark:text-indigo-400">{formatCurrency(result.grossSalary)}</span>
                      </div>
                    </div>
                  )}
                </Card>

                <Card title="Deductions Breakdown" className="mb-4">
                  <button
                    onClick={() => setShowDeductions(!showDeductions)}
                    className="w-full flex items-center justify-between text-sm text-gray-500 dark:text-gray-400 mb-2"
                  >
                    <span>Toggle breakdown</span>
                    {showDeductions ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  {showDeductions && (
                    <div className="space-y-2">
                      <DetailRow label="NSSF (Tier I)" value={result.nssf.tierI} />
                      <DetailRow label="NSSF (Tier II)" value={result.nssf.tierII} />
                      <DetailRow label="SHA (2.75%)" value={result.sha} />
                      <DetailRow label="Housing Levy (1.5%)" value={result.housingLevy} />
                      <DetailRow label="PAYE (after reliefs)" value={result.paye.netPaye} />
                      <DetailRow label="Other Deductions" value={result.otherDeductions} />
                      <div className="flex justify-between items-center py-2 pt-3 border-t border-gray-200 dark:border-gray-700 font-semibold">
                        <span className="text-gray-900 dark:text-white">Total Deductions</span>
                        <span className="text-red-600 dark:text-red-400">{formatCurrency(result.totalDeductions)}</span>
                      </div>
                    </div>
                  )}
                </Card>

                <Card className="bg-indigo-50 dark:bg-indigo-950 border-indigo-200 dark:border-indigo-800">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-bold text-gray-900 dark:text-white">Net Pay</span>
                    <span className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{formatCurrency(result.netPay)}</span>
                  </div>
                </Card>

                <div className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400 mt-4">
                  <Info size={14} className="mt-0.5 shrink-0" />
                  <p>
                    PAYE calculated on taxable income (gross less NSSF and pension). Personal relief of {formatCurrency(2880)}/month
                    and insurance relief (15% of premium, max {formatCurrency(5000)}/month) applied.
                  </p>
                </div>
              </>
            ) : (
              <Card>
                <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                  <Wallet size={48} className="mx-auto mb-4 opacity-30" />
                  <p>Enter your salary details and click Calculate to see net pay breakdown</p>
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="flex justify-between items-center py-1.5">
      <span className="text-sm text-gray-600 dark:text-gray-300">{label}</span>
      <span className="text-sm text-gray-900 dark:text-white">{formatCurrency(value)}</span>
    </div>
  );
}
