'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';
import { TrendingUp, ArrowLeft, Info } from 'lucide-react';
import Link from 'next/link';

const TAX_BANDS = [
  { min: 0, max: 24000, rate: 0.10 },
  { min: 24001, max: 32333, rate: 0.25 },
  { min: 32334, max: 500000, rate: 0.30 },
  { min: 500001, max: 800000, rate: 0.325 },
  { min: 800001, max: Infinity, rate: 0.35 },
];

const PERSONAL_RELIEF = 2880;
const NSSF_RATE = 0.06;
const TIER_I_UPPER = 7000;
const TIER_II_UPPER = 36000;

function calculateTax(gross) {
  const nssf = Math.min(gross, TIER_I_UPPER) * NSSF_RATE + Math.max(0, Math.min(gross, TIER_II_UPPER) - TIER_I_UPPER) * NSSF_RATE;
  const taxableIncome = Math.max(0, gross - nssf);
  let remaining = taxableIncome;
  let totalTax = 0;
  for (const band of TAX_BANDS) {
    if (remaining <= 0) break;
    const bandWidth = band.max === Infinity ? remaining : band.max - band.min + 1;
    const amountInBand = Math.min(remaining, bandWidth);
    totalTax += amountInBand * band.rate;
    remaining -= amountInBand;
  }
  const paye = Math.max(0, totalTax - PERSONAL_RELIEF);
  const sha = gross * 0.0275;
  const housingLevy = gross * 0.015;
  const totalDeductions = nssf + sha + housingLevy + paye;
  const netPay = gross - totalDeductions;
  return { gross, nssf, taxableIncome, paye, sha, housingLevy, totalDeductions, netPay };
}

function grossUpForNetPay(targetNetPay) {
  let low = targetNetPay;
  let high = targetNetPay * 5;
  for (let i = 0; i < 100; i++) {
    const mid = (low + high) / 2;
    const result = calculateTax(mid);
    if (result.netPay < targetNetPay) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return calculateTax(Math.round((low + high) / 2));
}

export default function GrossUpPage() {
  const [netPayTarget, setNetPayTarget] = useState('');
  const [result, setResult] = useState(null);

  const handleCalculate = () => {
    const target = parseFloat(netPayTarget) || 0;
    if (target <= 0) return;
    setResult(grossUpForNetPay(target));
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <Link href="/calculators" className="inline-flex items-center gap-1 text-sm text-indigo-600 dark:text-indigo-400 hover:underline mb-2">
            <ArrowLeft size={14} /> Back to Calculators
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Gross-Up Calculator</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Find the gross salary needed for a desired net pay
          </p>
        </div>

        <Card title="Target Net Pay" className="mb-6">
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <Input
                label="Desired Monthly Net Pay (KES)"
                type="number"
                placeholder="0.00"
                value={netPayTarget}
                onChange={(e) => setNetPayTarget(e.target.value)}
              />
            </div>
            <Button onClick={handleCalculate} icon={TrendingUp}>
              Calculate
            </Button>
          </div>
        </Card>

        {result ? (
          <>
            <Card title="Required Gross Salary" className="mb-6">
              <div className="text-center py-4">
                <p className="text-sm text-gray-500 dark:text-gray-400 mb-2">You need a gross salary of</p>
                <p className="text-3xl font-bold text-indigo-600 dark:text-indigo-400">{formatCurrency(result.gross)}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">to receive {formatCurrency(parseFloat(netPayTarget))} net pay</p>
              </div>
            </Card>

            <Card title="Full Breakdown">
              <div className="space-y-3">
                <DetailRow label="Required Gross Salary" value={result.gross} bold />
                <div className="border-t border-gray-200 dark:border-gray-700 pt-3">
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-2">Deductions from this salary</p>
                  <DetailRow label="NSSF (Employee)" value={result.nssf} />
                  <DetailRow label="PAYE (after reliefs)" value={result.paye} />
                  <DetailRow label="SHA (2.75%)" value={result.sha} />
                  <DetailRow label="Housing Levy (1.5%)" value={result.housingLevy} />
                </div>
                <div className="flex justify-between items-center py-2 pt-3 border-t-2 border-gray-200 dark:border-gray-600">
                  <span className="font-semibold text-gray-900 dark:text-white">Total Deductions</span>
                  <span className="text-red-600 dark:text-red-400 font-semibold">{formatCurrency(result.totalDeductions)}</span>
                </div>
                <div className="flex justify-between items-center py-3 bg-indigo-50 dark:bg-indigo-950 rounded-lg px-4">
                  <span className="font-bold text-gray-900 dark:text-white">Net Pay</span>
                  <span className="text-xl font-bold text-indigo-600 dark:text-indigo-400">{formatCurrency(result.netPay)}</span>
                </div>
              </div>
            </Card>

            <div className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400 mt-4">
              <Info size={14} className="mt-0.5 shrink-0" />
              <p>
                This uses binary search to find the gross salary. NSSF, SHA, Housing Levy, and PAYE
                (with personal relief of {formatCurrency(2880)}/month) are all factored in.
              </p>
            </div>
          </>
        ) : (
          <Card>
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">
              <TrendingUp size={48} className="mx-auto mb-4 opacity-30" />
              <p>Enter your desired net pay and click Calculate to find the required gross salary</p>
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}

function DetailRow({ label, value, bold = false }) {
  return (
    <div className={`flex justify-between items-center py-1.5 ${bold ? 'font-semibold' : ''}`}>
      <span className={`text-sm ${bold ? 'text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-300'}`}>{label}</span>
      <span className={`text-sm ${bold ? 'text-gray-900 dark:text-white font-bold' : 'text-gray-900 dark:text-white'}`}>{formatCurrency(value)}</span>
    </div>
  );
}
