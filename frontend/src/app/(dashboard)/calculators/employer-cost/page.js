'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';
import { Building2, ArrowLeft, Info } from 'lucide-react';
import Link from 'next/link';

const NSSF_RATE = 0.06;
const TIER_I_UPPER = 7000;
const TIER_II_UPPER = 36000;
const SHA_RATE = 0.0275;
const HOUSING_LEVY_RATE = 0.015;

function calculateEmployerCost(basicSalary, houseAllowance = 0, transportAllowance = 0, otherAllowances = 0) {
  const grossSalary = basicSalary + houseAllowance + transportAllowance + otherAllowances;

  // Employer NSSF
  const tierI = Math.min(grossSalary, TIER_I_UPPER) * NSSF_RATE;
  const tierII = Math.max(0, Math.min(grossSalary, TIER_II_UPPER) - TIER_I_UPPER) * NSSF_RATE;
  const employerNssf = tierI + tierII;

  // Employer SHA
  const employerSha = grossSalary * SHA_RATE;

  // Employer Housing Levy
  const employerHousingLevy = grossSalary * HOUSING_LEVY_RATE;

  const totalEmployerContributions = employerNssf + employerSha + employerHousingLevy;
  const totalEmployerCost = grossSalary + totalEmployerContributions;

  return {
    grossSalary,
    earnings: { basicSalary, houseAllowance, transportAllowance, otherAllowances },
    employerNssf,
    employerSha,
    employerHousingLevy,
    totalEmployerContributions,
    totalEmployerCost,
  };
}

export default function EmployerCostPage() {
  const [inputs, setInputs] = useState({
    basicSalary: '',
    houseAllowance: '',
    transportAllowance: '',
    otherAllowances: '',
  });
  const [result, setResult] = useState(null);

  const handleChange = (field) => (e) => {
    setInputs((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleCalculate = () => {
    const parsed = {};
    for (const [key, val] of Object.entries(inputs)) {
      parsed[key] = parseFloat(val) || 0;
    }
    setResult(calculateEmployerCost(parsed.basicSalary, parsed.houseAllowance, parsed.transportAllowance, parsed.otherAllowances));
  };

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <Link href="/calculators" className="inline-flex items-center gap-1 text-sm text-indigo-600 dark:text-indigo-400 hover:underline mb-2">
            <ArrowLeft size={14} /> Back to Calculators
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Employer Cost Calculator</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Total cost of employment including all employer contributions
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <Card title="Salary Components">
              <div className="space-y-4">
                <Input label="Basic Salary (KES)" type="number" placeholder="0.00" value={inputs.basicSalary} onChange={handleChange('basicSalary')} />
                <Input label="House Allowance (KES)" type="number" placeholder="0.00" value={inputs.houseAllowance} onChange={handleChange('houseAllowance')} />
                <Input label="Transport Allowance (KES)" type="number" placeholder="0.00" value={inputs.transportAllowance} onChange={handleChange('transportAllowance')} />
                <Input label="Other Allowances (KES)" type="number" placeholder="0.00" value={inputs.otherAllowances} onChange={handleChange('otherAllowances')} />
                <Button onClick={handleCalculate} className="w-full" icon={Building2}>
                  Calculate Employer Cost
                </Button>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-2">
            {result ? (
              <>
                <Card title="Gross Salary" className="mb-6">
                  <div className="space-y-2">
                    <DetailRow label="Basic Salary" value={result.earnings.basicSalary} />
                    <DetailRow label="House Allowance" value={result.earnings.houseAllowance} />
                    <DetailRow label="Transport Allowance" value={result.earnings.transportAllowance} />
                    <DetailRow label="Other Allowances" value={result.earnings.otherAllowances} />
                    <div className="flex justify-between items-center py-2 pt-3 border-t border-gray-200 dark:border-gray-700">
                      <span className="font-semibold text-gray-900 dark:text-white">Gross Salary</span>
                      <span className="text-indigo-600 dark:text-indigo-400 font-semibold">{formatCurrency(result.grossSalary)}</span>
                    </div>
                  </div>
                </Card>

                <Card title="Employer Contributions" className="mb-6">
                  <div className="space-y-3">
                    <DetailRow label="Employer NSSF (6%)" value={result.employerNssf} />
                    <DetailRow label="Employer SHA (2.75%)" value={result.employerSha} />
                    <DetailRow label="Employer Housing Levy (1.5%)" value={result.employerHousingLevy} />
                    <div className="flex justify-between items-center py-2 pt-3 border-t border-gray-200 dark:border-gray-700">
                      <span className="font-semibold text-gray-900 dark:text-white">Total Employer Contributions</span>
                      <span className="text-indigo-600 dark:text-indigo-400 font-semibold">{formatCurrency(result.totalEmployerContributions)}</span>
                    </div>
                  </div>
                </Card>

                <Card className="bg-indigo-50 dark:bg-indigo-950 border-indigo-200 dark:border-indigo-800">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-bold text-gray-900 dark:text-white">Total Employer Cost</span>
                    <span className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{formatCurrency(result.totalEmployerCost)}</span>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    This is {formatCurrency(result.totalEmployerContributions)} more than the gross salary ({((result.totalEmployerContributions / result.grossSalary) * 100).toFixed(1)}% additional cost)
                  </p>
                </Card>

                <div className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400 mt-4">
                  <Info size={14} className="mt-0.5 shrink-0" />
                  <p>
                    Employer contributions include NSSF (6% up to KES 36,000), SHA (2.75%), and Housing Levy (1.5%).
                    Total employer cost = Gross Salary + all employer contributions.
                  </p>
                </div>
              </>
            ) : (
              <Card>
                <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                  <Building2 size={48} className="mx-auto mb-4 opacity-30" />
                  <p>Enter salary components and click Calculate to see total employer cost</p>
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
