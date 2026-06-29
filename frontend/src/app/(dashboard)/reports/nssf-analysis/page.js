'use client';

import { useState, useEffect } from 'react';
import {
  Shield,
  ArrowLeft,
  Loader2,
  Users,
  TrendingUp,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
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

const MOCK_TIER_DISTRIBUTION = [
  { name: 'Tier I', value: 45, fill: '#6366f1' },
  { name: 'Tier II', value: 55, fill: '#22c55e' },
];

const MOCK_DEPT_NSSF = [
  { department: 'Engineering', employee: 168000, employer: 168000, total: 336000 },
  { department: 'Sales', employee: 96000, employer: 96000, total: 192000 },
  { department: 'Finance', employee: 72000, employer: 72000, total: 144000 },
  { department: 'Marketing', employee: 60000, employer: 60000, total: 120000 },
  { department: 'Operations', employee: 48000, employer: 48000, total: 96000 },
  { department: 'HR', employee: 36000, employer: 36000, total: 72000 },
];

const MOCK_EMPLOYEES = [
  { name: 'James Mwangi', gross: 250000, tierI: 2160, tierII: 17280, totalEmployee: 19440, employerContribution: 19440 },
  { name: 'Sarah Ochieng', gross: 180000, tierI: 2160, tierII: 12000, totalEmployee: 14160, employerContribution: 14160 },
  { name: 'Peter Kamau', gross: 350000, tierI: 2160, tierII: 21600, totalEmployee: 23760, employerContribution: 23760 },
  { name: 'Mary Wanjiku', gross: 120000, tierI: 2160, tierII: 7200, totalEmployee: 9360, employerContribution: 9360 },
  { name: 'David Otieno', gross: 450000, tierI: 2160, tierII: 21600, totalEmployee: 23760, employerContribution: 23760 },
  { name: 'Grace Njeri', gross: 95000, tierI: 2160, tierII: 5160, totalEmployee: 7320, employerContribution: 7320 },
  { name: 'John Kipchoge', gross: 500000, tierI: 2160, tierII: 21600, totalEmployee: 23760, employerContribution: 23760 },
  { name: 'Alice Auma', gross: 150000, tierI: 2160, tierII: 9600, totalEmployee: 11760, employerContribution: 11760 },
];

const monthOptions = generateMonthOptions();

export default function NssfAnalysisPage() {
  const [period, setPeriod] = useState(monthOptions[0]?.value || '');
  const [loading, setLoading] = useState(false);
  const [tierDistribution, setTierDistribution] = useState(MOCK_TIER_DISTRIBUTION);
  const [deptNssf, setDeptNssf] = useState(MOCK_DEPT_NSSF);
  const [employees, setEmployees] = useState(MOCK_EMPLOYEES);

  const totalEmployeeNssf = employees.reduce((s, e) => s + e.totalEmployee, 0);
  const totalEmployerNssf = employees.reduce((s, e) => s + e.employerContribution, 0);
  const totalNssf = totalEmployeeNssf + totalEmployerNssf;
  const avgContribution = employees.length ? Math.round(totalNssf / employees.length) : 0;

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await api.reports.nssfAnalysis({ period });
        const d = res.data;
        if (d.tierDistribution) setTierDistribution(d.tierDistribution);
        if (d.departmentNssf) setDeptNssf(d.departmentNssf);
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
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">NSSF Analysis</h1>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                National Social Security Fund contributions breakdown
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
                title="Total Employee NSSF"
                value={formatCurrency(totalEmployeeNssf)}
                icon={Shield}
              />
              <KPICard
                title="Total Employer NSSF"
                value={formatCurrency(totalEmployerNssf)}
                icon={Shield}
              />
              <KPICard
                title="Total NSSF"
                value={formatCurrency(totalNssf)}
                icon={TrendingUp}
              />
              <KPICard
                title="Avg Contribution"
                value={formatCurrency(avgContribution)}
                icon={Users}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card title="NSSF by Department">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={deptNssf} barCategoryGap="20%">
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
                      <Bar dataKey="employee" name="Employee" fill="#6366f1" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="employer" name="Employer" fill="#22c55e" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card title="Tier I vs Tier II Distribution">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={tierDistribution}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {tierDistribution.map((entry, i) => (
                          <Cell key={i} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => [`${value} employees`, 'Count']} />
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
              </Card>
            </div>

            <Card title="Employee NSSF Breakdown">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider bg-gray-50 dark:bg-gray-800/50">
                      <th className="px-6 py-3">Employee</th>
                      <th className="px-6 py-3 text-right">Gross Pay</th>
                      <th className="px-6 py-3 text-right">Tier I</th>
                      <th className="px-6 py-3 text-right">Tier II</th>
                      <th className="px-6 py-3 text-right">Total Employee</th>
                      <th className="px-6 py-3 text-right">Employer Contribution</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {employees.map((e, i) => (
                      <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{e.name}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(e.gross)}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(e.tierI)}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(e.tierII)}</td>
                        <td className="px-6 py-4 text-right font-medium text-indigo-600 dark:text-indigo-400">{formatCurrency(e.totalEmployee)}</td>
                        <td className="px-6 py-4 text-right font-medium text-green-600 dark:text-green-400">{formatCurrency(e.employerContribution)}</td>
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
