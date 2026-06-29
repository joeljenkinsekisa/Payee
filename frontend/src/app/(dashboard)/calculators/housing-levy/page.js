'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';
import { Home, ArrowLeft, Info } from 'lucide-react';
import Link from 'next/link';

const HOUSING_LEVY_RATE = 0.015;

function calculateHousingLevy(grossSalary) {
  const employeeContribution = grossSalary * HOUSING_LEVY_RATE;
  const employerContribution = grossSalary * HOUSING_LEVY_RATE;

  return {
    grossSalary,
    employeeContribution,
    employerContribution,
    total: employeeContribution + employerContribution,
  };
}

export default function HousingLevyPage() {
  const [grossSalary, setGrossSalary] = useState('');
  const [result, setResult] = useState(null);

  const handleCalculate = () => {
    const salary = parseFloat(grossSalary) || 0;
    setResult(calculateHousingLevy(salary));
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <Link href="/calculators" className="inline-flex items-center gap-1 text-sm text-indigo-600 dark:text-indigo-400 hover:underline mb-2">
            <ArrowLeft size={14} /> Back to Calculators
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Housing Levy Calculator</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Affordable Housing Levy at 1.5% for employee and employer
          </p>
        </div>

        <Card title="Inputs" className="mb-6">
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <Input
                label="Gross Monthly Salary (KES)"
                type="number"
                placeholder="0.00"
                value={grossSalary}
                onChange={(e) => setGrossSalary(e.target.value)}
              />
            </div>
            <Button onClick={handleCalculate} icon={Home}>
              Calculate
            </Button>
          </div>
        </Card>

        {result ? (
          <>
            <Card title="Results">
              <div className="space-y-4">
                <div className="flex justify-between items-center py-3 border-b border-gray-100 dark:border-gray-800">
                  <span className="text-gray-600 dark:text-gray-300">Gross Salary</span>
                  <span className="text-gray-900 dark:text-white font-medium">{formatCurrency(result.grossSalary)}</span>
                </div>
                <div className="flex justify-between items-center py-3 border-b border-gray-100 dark:border-gray-800">
                  <div>
                    <span className="text-gray-600 dark:text-gray-300">Employee Levy</span>
                    <span className="text-gray-400 dark:text-gray-500 text-xs ml-1">(1.5%)</span>
                  </div>
                  <span className="text-gray-900 dark:text-white font-medium">{formatCurrency(result.employeeContribution)}</span>
                </div>
                <div className="flex justify-between items-center py-3 border-b border-gray-100 dark:border-gray-800">
                  <div>
                    <span className="text-gray-600 dark:text-gray-300">Employer Levy</span>
                    <span className="text-gray-400 dark:text-gray-500 text-xs ml-1">(1.5%)</span>
                  </div>
                  <span className="text-gray-900 dark:text-white font-medium">{formatCurrency(result.employerContribution)}</span>
                </div>
                <div className="flex justify-between items-center py-3 pt-4 border-t-2 border-gray-200 dark:border-gray-600">
                  <span className="font-semibold text-gray-900 dark:text-white">Total Housing Levy</span>
                  <span className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{formatCurrency(result.total)}</span>
                </div>
              </div>
            </Card>

            <div className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400 mt-4">
              <Info size={14} className="mt-0.5 shrink-0" />
              <p>
                The Affordable Housing Levy is 1.5% of gross salary, contributed by both employee and employer.
                This funds the government&apos;s affordable housing programme.
              </p>
            </div>
          </>
        ) : (
          <Card>
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">
              <Home size={48} className="mx-auto mb-4 opacity-30" />
              <p>Enter your gross salary and click Calculate to see Housing Levy breakdown</p>
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
