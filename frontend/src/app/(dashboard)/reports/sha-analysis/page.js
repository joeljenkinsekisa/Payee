'use client';

import { useState, useEffect } from 'react';
import {
  Heart,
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

const MOCK_DEPT_SHA = [
  { department: 'Engineering', employee: 33600, employer: 33600, total: 67200 },
  { department: 'Sales', employee: 19200, employer: 19200, total: 38400 },
  { department: 'Finance', employee: 14400, employer: 14400, total: 28800 },
  { department: 'Marketing', employee: 12000, employer: 12000, total: 24000 },
  { department: 'Operations', employee: 9600, employer: 9600, total: 19200 },
  { department: 'HR', employee: 7200, employer: 7200, total: 14400 },
];

const MOCK_EMPLOYEES = [
  { name: 'James Mwangi', gross: 250000, employee: 4167, employer: 4167, total: 8334 },
  { name: 'Sarah Ochieng', gross: 180000, employee: 3000, employer: 3000, total: 6000 },
  { name: 'Peter Kamau', gross: 350000, employee: 5833, employer: 5833, total: 11666 },
  { name: 'Mary Wanjiku', gross: 120000, employee: 2000, employer: 2000, total: 4000 },
  { name: 'David Otieno', gross: 450000, employee: 7500, employer: 7500, total: 15000 },
  { name: 'Grace Njeri', gross: 95000, employee: 1583, employer: 1583, total: 3166 },
  { name: 'John Kipchoge', gross: 500000, employee: 8333, employer: 8333, total: 16666 },
  { name: 'Alice Auma', gross: 150000, employee: 2500, employer: 2500, total: 5000 },
];

const monthOptions = generateMonthOptions();

export default function ShaAnalysisPage() {
  const [period, setPeriod] = useState(monthOptions[0]?.value || '');
  const [loading, setLoading] = useState(false);
  const [deptSha, setDeptSha] = useState(MOCK_DEPT_SHA);
  const [employees, setEmployees] = useState(MOCK_EMPLOYEES);

  const totalEmployeeSha = employees.reduce((s, e) => s + e.employee, 0);
  const totalEmployerSha = employees.reduce((s, e) => s + e.employer, 0);
  const totalSha = totalEmployeeSha + totalEmployerSha;
  const avgContribution = employees.length ? Math.round(totalSha / employees.length) : 0;

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await api.reports.shaAnalysis({ period });
        const d = res.data;
        if (d.departmentSha) setDeptSha(d.departmentSha);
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
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">SHA Analysis</h1>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Social Health Authority contributions breakdown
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
                title="Total Employee SHA"
                value={formatCurrency(totalEmployeeSha)}
                icon={Heart}
              />
              <KPICard
                title="Total Employer SHA"
                value={formatCurrency(totalEmployerSha)}
                icon={Heart}
              />
              <KPICard
                title="Total SHA"
                value={formatCurrency(totalSha)}
                icon={TrendingUp}
              />
              <KPICard
                title="Avg Contribution"
                value={formatCurrency(avgContribution)}
                icon={Users}
              />
            </div>

            <Card title="SHA by Department">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={deptSha} barCategoryGap="20%">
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
                    <Bar dataKey="employee" name="Employee" fill="#ec4899" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="employer" name="Employer" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="Employee SHA Details">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider bg-gray-50 dark:bg-gray-800/50">
                      <th className="px-6 py-3">Employee</th>
                      <th className="px-6 py-3 text-right">Gross Pay</th>
                      <th className="px-6 py-3 text-right">Employee SHA</th>
                      <th className="px-6 py-3 text-right">Employer SHA</th>
                      <th className="px-6 py-3 text-right">Total SHA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {employees.map((e, i) => (
                      <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{e.name}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(e.gross)}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(e.employee)}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(e.employer)}</td>
                        <td className="px-6 py-4 text-right font-medium text-purple-600 dark:text-purple-400">{formatCurrency(e.total)}</td>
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
