'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';
import { Calculator, ArrowLeft, Info } from 'lucide-react';
import Link from 'next/link';

const TAX_BANDS = [
  { min: 0, max: 24000, rate: 0.10, label: 'First KES 24,000' },
  { min: 24001, max: 32333, rate: 0.25, label: 'Next KES 8,333' },
  { min: 32334, max: 500000, rate: 0.30, label: 'Next KES 467,667' },
  { min: 500001, max: 800000, rate: 0.325, label: 'Next KES 300,000' },
  { min: 800001, max: Infinity, rate: 0.35, label: 'Above KES 800,000' },
];

const PERSONAL_RELIEF = 2880;
const MAX_INSURANCE_RELIEF = 5000;
const INSURANCE_RELIEF_RATE = 0.15;

function calculatePAYE(grossSalary, insurancePremium = 0, pensionContribution = 0, isDisabled = false) {
  const monthlyInsurance = insurancePremium / 12;

  // NSSF deduction (Tier I: 0-7000 at 6%, Tier II: 7001-36000 at 6%)
  const tierI = Math.min(grossSalary, 7000) * 0.06;
  const tierII = Math.max(0, Math.min(grossSalary, 36000) - 7000) * 0.06;
  const nssfDeduction = tierI + tierII;

  const taxableIncome = Math.max(0, grossSalary - nssfDeduction - pensionContribution);

  // Calculate tax by bands
  let remaining = taxableIncome;
  let totalTax = 0;
  const bandBreakdown = [];

  for (const band of TAX_BANDS) {
    if (remaining <= 0) {
      bandBreakdown.push({ ...band, amountInBand: 0, tax: 0 });
      continue;
    }
    const bandWidth = band.max === Infinity ? remaining : band.max - band.min + 1;
    const amountInBand = Math.min(remaining, bandWidth);
    const tax = amountInBand * band.rate;
    remaining -= amountInBand;
    totalTax += tax;
    bandBreakdown.push({ ...band, amountInBand, tax });
  }

  // Reliefs
  const insuranceRelief = Math.min(monthlyInsurance * INSURANCE_RELIEF_RATE, MAX_INSURANCE_RELIEF);
  const pensionRelief = Math.min(pensionContribution, 20000); // Max 20,000/month pension relief
  const disabilityRelief = isDisabled ? Math.min(taxableIncome * 0.15, 40000) : 0; // 15% or 40,000 max

  const totalReliefs = PERSONAL_RELIEF + insuranceRelief + pensionRelief + disabilityRelief;
  const netPAYE = Math.max(0, totalTax - totalReliefs);

  return {
    grossSalary,
    nssfDeduction,
    taxableIncome,
    totalTax,
    bandBreakdown,
    personalRelief: PERSONAL_RELIEF,
    insuranceRelief,
    pensionRelief,
    disabilityRelief,
    totalReliefs,
    netPAYE,
    netSalary: grossSalary - nssfDeduction - pensionContribution - netPAYE,
  };
}

export default function PAYECalculatorPage() {
  const [grossSalary, setGrossSalary] = useState('');
  const [insurancePremium, setInsurancePremium] = useState('');
  const [pensionContribution, setPensionContribution] = useState('');
  const [isDisabled, setIsDisabled] = useState(false);
  const [result, setResult] = useState(null);

  const handleCalculate = () => {
    const salary = parseFloat(grossSalary) || 0;
    const insurance = parseFloat(insurancePremium) || 0;
    const pension = parseFloat(pensionContribution) || 0;
    setResult(calculatePAYE(salary, insurance, pension, isDisabled));
  };

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <Link href="/calculators" className="inline-flex items-center gap-1 text-sm text-indigo-600 dark:text-indigo-400 hover:underline mb-2">
            <ArrowLeft size={14} /> Back to Calculators
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">PAYE Calculator</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Calculate Kenya income tax using 2026 rates and reliefs
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <Card title="Inputs">
              <div className="space-y-4">
                <Input
                  label="Gross Monthly Salary (KES)"
                  type="number"
                  placeholder="0.00"
                  value={grossSalary}
                  onChange={(e) => setGrossSalary(e.target.value)}
                />
                <Input
                  label="Annual Insurance Premium (KES)"
                  type="number"
                  placeholder="0.00"
                  value={insurancePremium}
                  onChange={(e) => setInsurancePremium(e.target.value)}
                />
                <Input
                  label="Monthly Pension Contribution (KES)"
                  type="number"
                  placeholder="0.00"
                  value={pensionContribution}
                  onChange={(e) => setPensionContribution(e.target.value)}
                />
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="disability"
                    checked={isDisabled}
                    onChange={(e) => setIsDisabled(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 dark:border-gray-600 dark:bg-gray-800"
                  />
                  <label htmlFor="disability" className="text-sm text-gray-700 dark:text-gray-300">
                    Person with disability
                  </label>
                </div>
                <Button onClick={handleCalculate} className="w-full" icon={Calculator}>
                  Calculate PAYE
                </Button>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-2">
            {result ? (
              <>
                <Card title="Results" className="mb-6">
                  <div className="space-y-3">
                    <ResultRow label="Gross Salary" value={result.grossSalary} />
                    <ResultRow label="NSSF Deduction" value={result.nssfDeduction} />
                    <ResultRow label="Taxable Income" value={result.taxableIncome} highlight />
                    <ResultRow label="Tax Before Reliefs" value={result.totalTax} />
                    <div className="border-t border-gray-200 dark:border-gray-700 pt-3 mt-3">
                      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-2">Reliefs</p>
                      <ResultRow label="Personal Relief" value={result.personalRelief} indent />
                      <ResultRow label="Insurance Relief" value={result.insuranceRelief} indent />
                      <ResultRow label="Pension Relief" value={result.pensionRelief} indent />
                      <ResultRow label="Disability Relief" value={result.disabilityRelief} indent />
                      <ResultRow label="Total Reliefs" value={result.totalReliefs} />
                    </div>
                    <ResultRow label="Net PAYE" value={result.netPAYE} highlight />
                    <ResultRow label="Net Salary" value={result.netSalary} bold />
                  </div>
                </Card>

                <Card title="Tax Band Breakdown">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-200 dark:border-gray-700">
                          <th className="text-left py-2 text-gray-500 dark:text-gray-400 font-medium">Band</th>
                          <th className="text-right py-2 text-gray-500 dark:text-gray-400 font-medium">Rate</th>
                          <th className="text-right py-2 text-gray-500 dark:text-gray-400 font-medium">Amount in Band</th>
                          <th className="text-right py-2 text-gray-500 dark:text-gray-400 font-medium">Tax</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.bandBreakdown.map((band, i) => (
                          <tr key={i} className="border-b border-gray-100 dark:border-gray-800">
                            <td className="py-2 text-gray-900 dark:text-white">{band.label}</td>
                            <td className="py-2 text-right text-gray-600 dark:text-gray-300">{(band.rate * 100).toFixed(0)}%</td>
                            <td className="py-2 text-right text-gray-900 dark:text-white">{formatCurrency(band.amountInBand)}</td>
                            <td className="py-2 text-right text-gray-900 dark:text-white">{formatCurrency(band.tax)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="font-semibold">
                          <td className="py-2 text-gray-900 dark:text-white">Total</td>
                          <td></td>
                          <td className="py-2 text-right text-gray-900 dark:text-white">{formatCurrency(result.taxableIncome)}</td>
                          <td className="py-2 text-right text-gray-900 dark:text-white">{formatCurrency(result.totalTax)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </Card>

                <div className="mt-4 flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400">
                  <Info size={14} className="mt-0.5 shrink-0" />
                  <p>
                    Personal relief: {formatCurrency(2880)}/month. Insurance relief: 15% of premium, max {formatCurrency(5000)}/month.
                    Pension relief: max {formatCurrency(20000)}/month. Disability relief: 15% of taxable income, max {formatCurrency(40000)}/month.
                  </p>
                </div>
              </>
            ) : (
              <Card>
                <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                  <Calculator size={48} className="mx-auto mb-4 opacity-30" />
                  <p>Enter your salary details and click Calculate to see results</p>
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

function ResultRow({ label, value, highlight = false, bold = false, indent = false }) {
  return (
    <div className={`flex justify-between items-center ${indent ? 'pl-4' : ''} ${bold ? 'font-bold text-lg' : ''}`}>
      <span className={`text-sm ${highlight ? 'font-semibold text-indigo-600 dark:text-indigo-400' : 'text-gray-600 dark:text-gray-300'}`}>
        {label}
      </span>
      <span className={`${bold ? 'text-lg font-bold text-indigo-600 dark:text-indigo-400' : highlight ? 'font-semibold text-gray-900 dark:text-white' : 'text-gray-900 dark:text-white'}`}>
        {formatCurrency(value)}
      </span>
    </div>
  );
}
