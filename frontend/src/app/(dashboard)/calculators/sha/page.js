'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';
import { Shield, ArrowLeft, Info } from 'lucide-react';
import Link from 'next/link';

const SHA_RATE = 0.0275;

function calculateSHA(grossSalary) {
  const employeeContribution = grossSalary * SHA_RATE;
  const employerContribution = grossSalary * SHA_RATE;

  return {
    grossSalary,
    employeeContribution,
    employerContribution,
    total: employeeContribution + employerContribution,
  };
}

export default function SHAPage() {
  const [grossSalary, setGrossSalary] = useState('');
  const [result, setResult] = useState(null);

  const handleCalculate = () => {
    const salary = parseFloat(grossSalary) || 0;
    setResult(calculateSHA(salary));
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <Link href="/calculators" className="inline-flex items-center gap-1 text-sm text-indigo-600 dark:text-indigo-400 hover:underline mb-2">
            <ArrowLeft size={14} /> Back to Calculators
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">SHA Calculator</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Social Health Insurance contributions at 2.75%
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
            <Button onClick={handleCalculate} icon={Shield}>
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
                    <span className="text-gray-600 dark:text-gray-300">Employee Contribution</span>
                    <span className="text-gray-400 dark:text-gray-500 text-xs ml-1">(2.75%)</span>
                  </div>
                  <span className="text-gray-900 dark:text-white font-medium">{formatCurrency(result.employeeContribution)}</span>
                </div>
                <div className="flex justify-between items-center py-3 border-b border-gray-100 dark:border-gray-800">
                  <div>
                    <span className="text-gray-600 dark:text-gray-300">Employer Contribution</span>
                    <span className="text-gray-400 dark:text-gray-500 text-xs ml-1">(2.75%)</span>
                  </div>
                  <span className="text-gray-900 dark:text-white font-medium">{formatCurrency(result.employerContribution)}</span>
                </div>
                <div className="flex justify-between items-center py-3 pt-4 border-t-2 border-gray-200 dark:border-gray-600">
                  <span className="font-semibold text-gray-900 dark:text-white">Total SHA Contribution</span>
                  <span className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{formatCurrency(result.total)}</span>
                </div>
              </div>
            </Card>

            <div className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400 mt-4">
              <Info size={14} className="mt-0.5 shrink-0" />
              <p>
                SHA (Social Health Insurance) rate is 2.75% for both employee and employer,
                calculated on gross salary. No upper limit applies.
              </p>
            </div>
          </>
        ) : (
          <Card>
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">
              <Shield size={48} className="mx-auto mb-4 opacity-30" />
              <p>Enter your gross salary and click Calculate to see SHA contributions</p>
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
