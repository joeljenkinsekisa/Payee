'use client';

import { useState, useEffect } from 'react';
import {
  Wallet,
  Users,
  TrendingUp,
  FileMinus,
  Download,
  ArrowLeft,
  Loader2,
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
import Button from '@/components/ui/Button';
import Select from '@/components/ui/Select';
import Card from '@/components/ui/Card';
import api from '@/lib/api';
import { formatCurrency, generateMonthOptions, MONTHS } from '@/lib/utils';

const MOCK_MONTHLY = [
  { month: 'Jul', payroll: 10800000 },
  { month: 'Aug', payroll: 11000000 },
  { month: 'Sep', payroll: 11200000 },
  { month: 'Oct', payroll: 11450000 },
  { month: 'Nov', payroll: 11600000 },
  { month: 'Dec', payroll: 12100000 },
  { month: 'Jan', payroll: 11200000 },
  { month: 'Feb', payroll: 11500000 },
  { month: 'Mar', payroll: 11800000 },
  { month: 'Apr', payroll: 12100000 },
  { month: 'May', payroll: 12450000 },
  { month: 'Jun', payroll: 12850000 },
];

const MOCK_DEPARTMENTS = [
  { department: 'Engineering', employees: 45, gross: 4200000, deductions: 1050000, net: 3150000 },
  { department: 'Sales', employees: 30, gross: 2800000, deductions: 700000, net: 2100000 },
  { department: 'Finance', employees: 18, gross: 1850000, deductions: 462500, net: 1387500 },
  { department: 'Marketing', employees: 20, gross: 1500000, deductions: 375000, net: 1125000 },
  { department: 'Operations', employees: 15, gross: 1550000, deductions: 387500, net: 1162500 },
  { department: 'HR', employees: 12, gross: 950000, deductions: 237500, net: 712500 },
];

const MOCK_KPI = {
  totalPayroll: 12850000,
  totalEmployees: 142,
  averageSalary: 90492,
  totalDeductions: 3215000,
};

const monthOptions = generateMonthOptions();

export default function PayrollSummaryPage() {
  const [period, setPeriod] = useState(monthOptions[0]?.value || '');
  const [loading, setLoading] = useState(false);
  const [kpi, setKpi] = useState(MOCK_KPI);
  const [monthly, setMonthly] = useState(MOCK_MONTHLY);
  const [departments, setDepartments] = useState(MOCK_DEPARTMENTS);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await api.reports.payrollSummary({ period });
        const d = res.data;
        if (d.kpi) setKpi(d.kpi);
        if (d.monthlyTrend) setMonthly(d.monthlyTrend);
        if (d.departments) setDepartments(d.departments);
      } catch {
        // use mock
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [period]);

  const handleExport = () => {
    const headers = ['Department', 'Employees', 'Gross', 'Deductions', 'Net'];
    const rows = departments.map((d) =>
      [d.department, d.employees, d.gross, d.deductions, d.net].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payroll-summary-${period || 'all'}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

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
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Payroll Summary</h1>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Overview of payroll data across all departments
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Select
              options={monthOptions}
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              placeholder="All Periods"
              className="w-48"
            />
            <Button variant="secondary" icon={Download} onClick={handleExport}>
              Export
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={32} className="animate-spin text-indigo-600" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <KPICard title="Total Payroll" value={formatCurrency(kpi.totalPayroll)} icon={Wallet} />
              <KPICard title="Total Employees" value={kpi.totalEmployees.toLocaleString()} icon={Users} />
              <KPICard title="Average Salary" value={formatCurrency(kpi.averageSalary)} icon={TrendingUp} />
              <KPICard title="Total Deductions" value={formatCurrency(kpi.totalDeductions)} icon={FileMinus} />
            </div>

            <Card title="Monthly Payroll Trend (Last 12 Months)">
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthly} barCategoryGap="20%">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-gray-700" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                    <YAxis
                      tick={{ fontSize: 12 }}
                      stroke="#9ca3af"
                      tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                    />
                    <Tooltip
                      formatter={(value) => [formatCurrency(value), 'Payroll']}
                      contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                    />
                    <Legend />
                    <Bar dataKey="payroll" name="Total Payroll" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="Department-wise Summary">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider bg-gray-50 dark:bg-gray-800/50">
                      <th className="px-6 py-3">Department</th>
                      <th className="px-6 py-3 text-right">Employees</th>
                      <th className="px-6 py-3 text-right">Gross Pay</th>
                      <th className="px-6 py-3 text-right">Deductions</th>
                      <th className="px-6 py-3 text-right">Net Pay</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {departments.map((d) => (
                      <tr key={d.department} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{d.department}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{d.employees}</td>
                        <td className="px-6 py-4 text-right font-medium text-gray-900 dark:text-white">{formatCurrency(d.gross)}</td>
                        <td className="px-6 py-4 text-right text-red-600 dark:text-red-400">{formatCurrency(d.deductions)}</td>
                        <td className="px-6 py-4 text-right font-medium text-gray-900 dark:text-white">{formatCurrency(d.net)}</td>
                      </tr>
                    ))}
                    <tr className="bg-gray-50 dark:bg-gray-800/50 font-semibold">
                      <td className="px-6 py-4 text-gray-900 dark:text-white">Total</td>
                      <td className="px-6 py-4 text-right text-gray-900 dark:text-white">
                        {departments.reduce((s, d) => s + d.employees, 0)}
                      </td>
                      <td className="px-6 py-4 text-right text-gray-900 dark:text-white">
                        {formatCurrency(departments.reduce((s, d) => s + d.gross, 0))}
                      </td>
                      <td className="px-6 py-4 text-right text-red-600 dark:text-red-400">
                        {formatCurrency(departments.reduce((s, d) => s + d.deductions, 0))}
                      </td>
                      <td className="px-6 py-4 text-right text-gray-900 dark:text-white">
                        {formatCurrency(departments.reduce((s, d) => s + d.net, 0))}
                      </td>
                    </tr>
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
