'use client';

import { useState } from 'react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';
import { Clock, ArrowLeft, Info } from 'lucide-react';
import Link from 'next/link';

const NORMAL_OT_RATE = 1.5;
const WEEKEND_OT_RATE = 2.0;
const WORKING_DAYS_PER_MONTH = 22;

function calculateOvertime(basicSalary, hoursPerDay, overtimeHours, daysWorked, weekendOTHours = 0) {
  const dailyRate = basicSalary / WORKING_DAYS_PER_MONTH;
  const hourlyRate = dailyRate / hoursPerDay;

  const normalPay = dailyRate * daysWorked;
  const normalOTPay = overtimeHours * hourlyRate * NORMAL_OT_RATE;
  const weekendOTPay = weekendOTHours * hourlyRate * WEEKEND_OT_RATE;

  return {
    basicSalary,
    dailyRate,
    hourlyRate,
    normalPay,
    overtimeHours,
    normalOTPay,
    weekendOTHours,
    weekendOTPay,
    totalOTPay: normalOTPay + weekendOTPay,
    totalPay: normalPay + normalOTPay + weekendOTPay,
  };
}

export default function OvertimePage() {
  const [basicSalary, setBasicSalary] = useState('');
  const [hoursPerDay, setHoursPerDay] = useState('8');
  const [overtimeHours, setOvertimeHours] = useState('');
  const [daysWorked, setDaysWorked] = useState('22');
  const [weekendOTHours, setWeekendOTHours] = useState('');
  const [result, setResult] = useState(null);

  const handleCalculate = () => {
    const salary = parseFloat(basicSalary) || 0;
    const hours = parseFloat(hoursPerDay) || 8;
    const ot = parseFloat(overtimeHours) || 0;
    const days = parseFloat(daysWorked) || 22;
    const weekendOt = parseFloat(weekendOTHours) || 0;
    setResult(calculateOvertime(salary, hours, ot, days, weekendOt));
  };

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto">
        <div className="mb-6">
          <Link href="/calculators" className="inline-flex items-center gap-1 text-sm text-indigo-600 dark:text-indigo-400 hover:underline mb-2">
            <ArrowLeft size={14} /> Back to Calculators
          </Link>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Overtime Calculator</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Calculate overtime pay at 1.5x (normal) and 2x (weekend/holiday) rates
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <Card title="Inputs">
              <div className="space-y-4">
                <Input
                  label="Basic Monthly Salary (KES)"
                  type="number"
                  placeholder="0.00"
                  value={basicSalary}
                  onChange={(e) => setBasicSalary(e.target.value)}
                />
                <Input
                  label="Working Hours Per Day"
                  type="number"
                  placeholder="8"
                  value={hoursPerDay}
                  onChange={(e) => setHoursPerDay(e.target.value)}
                />
                <Input
                  label="Days Worked This Month"
                  type="number"
                  placeholder="22"
                  value={daysWorked}
                  onChange={(e) => setDaysWorked(e.target.value)}
                />
                <Input
                  label="Normal Overtime Hours (1.5x)"
                  type="number"
                  placeholder="0"
                  value={overtimeHours}
                  onChange={(e) => setOvertimeHours(e.target.value)}
                />
                <Input
                  label="Weekend/Holiday OT Hours (2x)"
                  type="number"
                  placeholder="0"
                  value={weekendOTHours}
                  onChange={(e) => setWeekendOTHours(e.target.value)}
                />
                <Button onClick={handleCalculate} className="w-full" icon={Clock}>
                  Calculate
                </Button>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-2">
            {result ? (
              <>
                <Card title="Pay Breakdown" className="mb-6">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center py-2 border-b border-gray-100 dark:border-gray-800">
                      <span className="text-sm text-gray-600 dark:text-gray-300">Hourly Rate</span>
                      <span className="text-sm text-gray-900 dark:text-white font-medium">{formatCurrency(result.hourlyRate)}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b border-gray-100 dark:border-gray-800">
                      <span className="text-sm text-gray-600 dark:text-gray-300">Daily Rate</span>
                      <span className="text-sm text-gray-900 dark:text-white font-medium">{formatCurrency(result.dailyRate)}</span>
                    </div>
                    <div className="border-t border-gray-200 dark:border-gray-700 pt-3 mt-3">
                      <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase mb-3">Earnings</p>
                      <div className="flex justify-between items-center py-1.5">
                        <span className="text-sm text-gray-600 dark:text-gray-300">Normal Pay ({daysWorked} days)</span>
                        <span className="text-sm text-gray-900 dark:text-white">{formatCurrency(result.normalPay)}</span>
                      </div>
                      {result.overtimeHours > 0 && (
                        <div className="flex justify-between items-center py-1.5">
                          <span className="text-sm text-gray-600 dark:text-gray-300">
                            Normal OT ({result.overtimeHours}h × 1.5x)
                          </span>
                          <span className="text-sm text-gray-900 dark:text-white">{formatCurrency(result.normalOTPay)}</span>
                        </div>
                      )}
                      {result.weekendOTHours > 0 && (
                        <div className="flex justify-between items-center py-1.5">
                          <span className="text-sm text-gray-600 dark:text-gray-300">
                            Weekend/Holiday OT ({result.weekendOTHours}h × 2x)
                          </span>
                          <span className="text-sm text-gray-900 dark:text-white">{formatCurrency(result.weekendOTPay)}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex justify-between items-center py-2 pt-3 border-t-2 border-gray-200 dark:border-gray-600">
                      <span className="font-semibold text-gray-900 dark:text-white">Total Overtime Pay</span>
                      <span className="text-indigo-600 dark:text-indigo-400 font-semibold">{formatCurrency(result.totalOTPay)}</span>
                    </div>
                    <div className="flex justify-between items-center py-3 bg-indigo-50 dark:bg-indigo-950 rounded-lg px-4">
                      <span className="font-bold text-gray-900 dark:text-white">Total Pay</span>
                      <span className="text-xl font-bold text-indigo-600 dark:text-indigo-400">{formatCurrency(result.totalPay)}</span>
                    </div>
                  </div>
                </Card>

                <div className="flex items-start gap-2 text-xs text-gray-500 dark:text-gray-400">
                  <Info size={14} className="mt-0.5 shrink-0" />
                  <p>
                    Normal overtime is paid at 1.5× the hourly rate. Weekend and public holiday overtime is paid at 2× the hourly rate.
                    Hourly rate is calculated as: Basic Salary ÷ {WORKING_DAYS_PER_MONTH} working days ÷ hours per day.
                  </p>
                </div>
              </>
            ) : (
              <Card>
                <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                  <Clock size={48} className="mx-auto mb-4 opacity-30" />
                  <p>Enter your salary details and overtime hours to calculate pay</p>
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
