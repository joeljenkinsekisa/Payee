'use client';

import { useState, useEffect } from 'react';
import {
  Home,
  ArrowLeft,
  Loader2,
  Users,
  TrendingUp,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import DashboardLayout from '@/components/layout/DashboardLayout';
import KPICard from '@/components/ui/KPICard';
import Card from '@/components/ui/Card';
import Select from '@/components/ui/Select';
import api from '@/lib/api';
import { formatCurrency, generateMonthOptions } from '@/lib/utils';

const MOCK_DEPT_LEVY = [
  { department: 'Engineering', employee: 4200, employer: 4200, total: 8400 },
  { department: 'Sales', employee: 2400, employer: 2400, total: 4800 },
  { department: 'Finance', employee: 1800, employer: 1800, total: 3600 },
  { department: 'Marketing', employee: 1500, employer: 1500, total: 3000 },
  { department: 'Operations', employee: 1200, employer: 1200, total: 2400 },
  { department: 'HR', employee: 900, employer: 900, total: 1800 },
];

const MOCK_EMPLOYEES = [
  { name: 'James Mwangi', gross: 250000, employee: 3750, employer: 3750, total: 7500 },
  { name: 'Sarah Ochieng', gross: 180000, employee: 2700, employer: 2700, total: 5400 },
  { name: 'Peter Kamau', gross: 350000, employee: 5250, employer: 5250, total: 10500 },
  { name: 'Mary Wanjiku', gross: 120000, employee: 1800, employer: 1800, total: 3600 },
  { name: 'David Otieno', gross: 450000, employee: 6750, employer: 6750, total: 13500 },
  { name: 'Grace Njeri', gross: 95000, employee: 1425, employer: 1425, total: 2850 },
  { name: 'John Kipchoge', gross: 500000, employee: 7500, employer: 7500, total: 15000 },
  { name: 'Alice Auma', gross: 150000, employee: 2250, employer: 2250, total: 4500 },
];

const monthOptions = generateMonthOptions();

export default function HousingLevyAnalysisPage() {
  const [period, setPeriod] = useState(monthOptions[0]?.value || '');
  const [loading, setLoading] = useState(false);
  const [deptLevy, setDeptLevy] = useState(MOCK_DEPT_LEVY);
  const [employees, setEmployees] = useState(MOCK_EMPLOYEES);

  const totalEmployeeLevy = employees.reduce((s, e) => s + e.employee, 0);
  const totalEmployerLevy = employees.reduce((s, e) => s + e.employer, 0);
  const totalLevy = totalEmployeeLevy + totalEmployerLevy;
  const avgLevy = employees.length ? Math.round(totalLevy / employees.length) : 0;

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await api.reports.housingLevyAnalysis({ period });
        const d = res.data;
        if (d.departmentLevy) setDeptLevy(d.departmentLevy);
        if (d.employees) setEmployees(d.employees);
      } catch {
        // use mock
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [period]);

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => window.history.back()}
              className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
            >
              <ArrowLeft size={20} />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Housing Levy Analysis</h1>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Affordable Housing Levy contributions breakdown
              </p>
            </div>
          </div>
          <Select
            options={monthOptions}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            placeholder="All Periods"
            className="w-48"
          />
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={32} className="animate-spin text-indigo-600" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <KPICard
                title="Total Employee Levy"
                value={formatCurrency(totalEmployeeLevy)}
                icon={Home}
              />
              <KPICard
                title="Total Employer Levy"
                value={formatCurrency(totalEmployerLevy)}
                icon={Home}
              />
              <KPICard
                title="Total"
                value={formatCurrency(totalLevy)}
                icon={TrendingUp}
              />
              <KPICard
                title="Avg"
                value={formatCurrency(avgLevy)}
                icon={Users}
              />
            </div>

            <Card title="Levy by Department">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptLevy} barCategoryGap="20%">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-gray-700" />
                    <XAxis dataKey="department" tick={{ fontSize: 11 }} stroke="#9ca3af" />
                    <YAxis
                      tick={{ fontSize: 12 }}
                      stroke="#9ca3af"
                      tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`}
                    />
                    <Tooltip
                      formatter={(value, name) => [formatCurrency(value), name === 'employee' ? 'Employee' : name === 'employer' ? 'Employer' : 'Total']}
                      contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                    />
                    <Legend />
                    <Bar dataKey="employee" name="Employee" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="employer" name="Employer" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="Employee Levy Breakdown">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider bg-gray-50 dark:bg-gray-800/50">
                      <th className="px-6 py-3">Employee</th>
                      <th className="px-6 py-3 text-right">Gross Pay</th>
                      <th className="px-6 py-3 text-right">Employee Levy</th>
                      <th className="px-6 py-3 text-right">Employer Levy</th>
                      <th className="px-6 py-3 text-right">Total Levy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {employees.map((e, i) => (
                      <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{e.name}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(e.gross)}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(e.employee)}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(e.employer)}</td>
                        <td className="px-6 py-4 text-right font-medium text-amber-600 dark:text-amber-400">{formatCurrency(e.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
