'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Users,
  Wallet,
  TrendingUp,
  FileMinus,
  Play,
  UserPlus,
  FileText,
  Loader2,
} from 'lucide-react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import DashboardLayout from '@/components/layout/DashboardLayout';
import KPICard from '@/components/ui/KPICard';
import api from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

const PAYE_COLOR = '#6366f1';
const NSSF_COLOR = '#8b5cf6';
const SHA_COLOR = '#ec4899';
const HOUSING_COLOR = '#f59e0b';
const OTHER_COLOR = '#6b7280';

const PIE_COLORS = [PAYE_COLOR, NSSF_COLOR, SHA_COLOR, HOUSING_COLOR, OTHER_COLOR];

const MOCK_KPI = {
  totalEmployees: 142,
  monthlyPayroll: 12850000,
  averageSalary: 90492,
  totalDeductions: 3215000,
  employeeChange: 5.2,
  payrollChange: 3.8,
  salaryChange: -1.2,
  deductionChange: 2.1,
};

const MOCK_TREND = [
  { month: 'Jan', payroll: 11200000 },
  { month: 'Feb', payroll: 11500000 },
  { month: 'Mar', payroll: 11800000 },
  { month: 'Apr', payroll: 12100000 },
  { month: 'May', payroll: 12450000 },
  { month: 'Jun', payroll: 12850000 },
];

const MOCK_DEPT = [
  { department: 'Engineering', total: 4200000 },
  { department: 'Sales', total: 2800000 },
  { department: 'Marketing', total: 1500000 },
  { department: 'Finance', total: 1850000 },
  { department: 'HR', total: 950000 },
  { department: 'Operations', total: 1550000 },
];

const MOCK_DEDUCTIONS = [
  { name: 'PAYE', value: 1450000 },
  { name: 'NSSF', value: 580000 },
  { name: 'SHA', value: 420000 },
  { name: 'Housing Levy', value: 514000 },
  { name: 'Other', value: 251000 },
];

const MOCK_RUNS = [
  { id: 1, month: 'June 2026', status: 'paid', employees: 142, total: 12850000, date: '2026-06-28' },
  { id: 2, month: 'May 2026', status: 'paid', employees: 140, total: 12450000, date: '2026-05-29' },
  { id: 3, month: 'April 2026', status: 'paid', employees: 138, total: 12100000, date: '2026-04-28' },
  { id: 4, month: 'March 2026', status: 'paid', employees: 137, total: 11800000, date: '2026-03-27' },
  { id: 5, month: 'February 2026', status: 'paid', employees: 136, total: 11500000, date: '2026-02-27' },
];

const STATUS_COLORS = {
  paid: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  processed: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  draft: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
};

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [kpi, setKpi] = useState(MOCK_KPI);
  const [trend, setTrend] = useState(MOCK_TREND);
  const [dept, setDept] = useState(MOCK_DEPT);
  const [deductions, setDeductions] = useState(MOCK_DEDUCTIONS);
  const [runs, setRuns] = useState(MOCK_RUNS);

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true);
      try {
        const res = await api.reports.dashboard();
        const d = res.data;
        if (d.kpi) setKpi(d.kpi);
        if (d.payrollTrend) setTrend(d.payrollTrend);
        if (d.departmentPayroll) setDept(d.departmentPayroll);
        if (d.deductionBreakdown) setDeductions(d.deductionBreakdown);
        if (d.recentRuns) setRuns(d.recentRuns);
      } catch {
        // Use mock data as fallback
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Loader2 size={32} className="animate-spin text-indigo-600" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        {/* Page Header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Overview of your payroll operations
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            title="Total Employees"
            value={kpi.totalEmployees.toLocaleString()}
            change={kpi.employeeChange}
            icon={Users}
          />
          <KPICard
            title="Monthly Payroll"
            value={formatCurrency(kpi.monthlyPayroll)}
            change={kpi.payrollChange}
            icon={Wallet}
          />
          <KPICard
            title="Average Salary"
            value={formatCurrency(kpi.averageSalary)}
            change={kpi.salaryChange}
            icon={TrendingUp}
          />
          <KPICard
            title="Total Deductions"
            value={formatCurrency(kpi.totalDeductions)}
            change={kpi.deductionChange}
            icon={FileMinus}
          />
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Payroll Trend */}
          <div className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-6">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Payroll Trend</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-gray-700" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    stroke="#9ca3af"
                    tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                  />
                  <Tooltip
                    formatter={(value) => [formatCurrency(value), 'Payroll']}
                    contentStyle={{
                      backgroundColor: '#fff',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="payroll"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    dot={{ fill: '#6366f1', r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Deduction Breakdown */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-6">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Deduction Breakdown</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deductions}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {deductions.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Legend
                    verticalAlign="bottom"
                    iconType="circle"
                    iconSize={8}
                    formatter={(value) => (
                      <span className="text-xs text-gray-600 dark:text-gray-400">{value}</span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Department Chart + Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Department Payroll */}
          <div className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-6">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Department-wise Payroll</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dept} barCategoryGap="20%">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-gray-700" />
                  <XAxis dataKey="department" tick={{ fontSize: 11 }} stroke="#9ca3af" />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    stroke="#9ca3af"
                    tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                  />
                  <Tooltip
                    formatter={(value) => [formatCurrency(value), 'Total']}
                    contentStyle={{
                      backgroundColor: '#fff',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="total" fill="#6366f1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-6">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Quick Actions</h3>
            <div className="space-y-3">
              <button
                onClick={() => router.push('/payroll')}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-indigo-50 dark:bg-indigo-900/20 hover:bg-indigo-100 dark:hover:bg-indigo-900/30 transition-colors text-left"
              >
                <div className="w-10 h-10 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center">
                  <Play size={20} className="text-indigo-600 dark:text-indigo-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">Process Payroll</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Run this month&apos;s payroll</p>
                </div>
              </button>
              <button
                onClick={() => router.push('/employees/new')}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 hover:bg-emerald-100 dark:hover:bg-emerald-900/30 transition-colors text-left"
              >
                <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
                  <UserPlus size={20} className="text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">Add Employee</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Register a new employee</p>
                </div>
              </button>
              <button
                onClick={() => router.push('/payroll/payslips')}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors text-left"
              >
                <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center">
                  <FileText size={20} className="text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">Generate Payslips</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Download or email payslips</p>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Recent Payroll Runs */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">Recent Payroll Runs</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider bg-gray-50 dark:bg-gray-800/50">
                  <th className="px-6 py-3">Month</th>
                  <th className="px-6 py-3">Employees</th>
                  <th className="px-6 py-3 text-right">Total Amount</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {runs.map((run) => (
                  <tr
                    key={run.id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                  >
                    <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{run.month}</td>
                    <td className="px-6 py-4 text-gray-600 dark:text-gray-400">{run.employees}</td>
                    <td className="px-6 py-4 text-right font-medium text-gray-900 dark:text-white">
                      {formatCurrency(run.total)}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[run.status] || STATUS_COLORS.draft}`}>
                        {run.status.charAt(0).toUpperCase() + run.status.slice(1)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-500 dark:text-gray-400">{run.date}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
