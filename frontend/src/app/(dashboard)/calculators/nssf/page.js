'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';
import { Shield, ArrowLeft, Info } from 'lucide-react';
import Link from 'next/link';

const TIER_I_UPPER = 7000;
const TIER_II_UPPER = 36000;
const RATE = 0.06;

function calculateNSSF(grossSalary) {
  const tierIEmployee = Math.min(grossSalary, TIER_I_UPPER) * RATE;
  const tierIEmployer = tierIEmployee;

  const tierIIEmployee = Math.max(0, Math.min(grossSalary, TIER_II_UPPER) - TIER_I_UPPER) * RATE;
  const tierIIEmployer = tierIIEmployee;

  return {
    tierIEmployee,
    tierIEmployer,
    tierIIEmployee,
    tierIIEmployer,
    totalEmployee: tierIEmployee + tierIIEmployee,
    totalEmployer: tierIEmployer + tierIIEmployer,
    totalNSSF: tierIEmployee + tierIIEmployee + tierIEmployer + tierIIEmployer,
  };
}

export default function NSSFPage() {
  const [grossSalary, setGrossSalary] = useState('');
  const [result, setResult] = useState(null);

  const handleCalculate = () => {
    const salary = parseFloat(grossSalary) || 0;
    setResult(calculateNSSF(salary));
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <Link href="/calculators" className="inline-flex items-center gap-1 text-sm text-indigo-600 dark:text-indigo-400 hover:underline mb-2">
            <ArrowLeft size={14} /> Back to Calculators
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">NSSF Calculator</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Compute National Social Security Fund contributions (Tier I &amp; II)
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
            <Card title="Results" className="mb-6">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 dark:border-gray-700">
                      <th className="text-left py-3 text-gray-500 dark:text-gray-400 font-medium">Contribution</th>
                      <th className="text-right py-3 text-gray-500 dark:text-gray-400 font-medium">Employee</th>
                      <th className="text-right py-3 text-gray-500 dark:text-gray-400 font-medium">Employer</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-gray-100 dark:border-gray-800">
                      <td className="py-3 text-gray-900 dark:text-white">
                        <span className="font-medium">Tier I</span>
                        <span className="text-gray-500 dark:text-gray-400 ml-1">(0 – 7,000 @ 6%)</span>
                      </td>
                      <td className="py-3 text-right text-gray-900 dark:text-white">{formatCurrency(result.tierIEmployee)}</td>
                      <td className="py-3 text-right text-gray-900 dark:text-white">{formatCurrency(result.tierIEmployer)}</td>
                    </tr>
                    <tr className="border-b border-gray-100 dark:border-gray-800">
                      <td className="py-3 text-gray-900 dark:text-white">
                        <span className="font-medium">Tier II</span>
                        <span className="text-gray-500 dark:text-gray-400 ml-1">(7,001 – 36,000 @ 6%)</span>
                      </td>
                      <td className="py-3 text-right text-gray-900 dark:text-white">{formatCurrency(result.tierIIEmployee)}</td>
                      <td className="py-3 text-right text-gray-900 dark:text-white">{formatCurrency(result.tierIIEmployer)}</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr className="font-semibold border-t-2 border-gray-200 dark:border-gray-600">
                      <td className="py-3 text-gray-900 dark:text-white">Total</td>
                      <td className="py-3 text-right text-indigo-600 dark:text-indigo-400">{formatCurrency(result.totalEmployee)}</td>
                      <td className="py-3 text-right text-indigo-600 dark:text-indigo-400">{formatCurrency(result.totalEmployer)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700 flex justify-between items-center">
                <span className="font-semibold text-gray-900 dark:text-white">Total NSSF (Both)</span>
                <span className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{formatCurrency(result.totalNSSF)}</span>
              </div>
            </Card>

            <div className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400">
              <Info size={14} className="mt-0.5 shrink-0" />
              <p>
                NSSF rate: 6% for both employee and employer. Tier I covers the first KES 7,000; Tier II covers KES 7,001 to KES 36,000.
                Maximum employee contribution is KES 2,160/month.
              </p>
            </div>
          </>
        ) : (
          <Card>
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">
              <Shield size={48} className="mx-auto mb-4 opacity-30" />
              <p>Enter your gross salary and click Calculate to see NSSF breakdown</p>
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
