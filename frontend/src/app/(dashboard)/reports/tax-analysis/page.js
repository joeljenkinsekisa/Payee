'use client';

import { useState, useEffect } from 'react';
import {
  Receipt,
  ArrowLeft,
  Loader2,
  Percent,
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

const MOCK_TAX_BANDS = [
  { name: '0 - 24,000', value: 0, fill: '#22c55e' },
  { name: '24,001 - 32,333', value: 12, fill: '#3b82f6' },
  { name: '32,334 - 500,000', value: 85, fill: '#6366f1' },
  { name: '500,001 - 800,000', value: 30, fill: '#f59e0b' },
  { name: '800,001 - 1,500,000', value: 12, fill: '#ef4444' },
  { name: 'Above 1,500,000', value: 3, fill: '#dc2626' },
];

const MOCK_DEPT_TAX = [
  { department: 'Engineering', gross: 4200000, paye: 1050000 },
  { department: 'Sales', gross: 2800000, paye: 700000 },
  { department: 'Finance', gross: 1850000, paye: 462500 },
  { department: 'Marketing', gross: 1500000, paye: 375000 },
  { department: 'Operations', gross: 1550000, paye: 387500 },
  { department: 'HR', gross: 950000, paye: 237500 },
];

const MOCK_EMPLOYEES = [
  { name: 'James Mwangi', gross: 250000, taxable: 220000, paye: 44000, rate: 17.6 },
  { name: 'Sarah Ochieng', gross: 180000, taxable: 150000, paye: 22500, rate: 12.5 },
  { name: 'Peter Kamau', gross: 350000, taxable: 320000, paye: 88000, rate: 25.1 },
  { name: 'Mary Wanjiku', gross: 120000, taxable: 90000, paye: 9000, rate: 7.5 },
  { name: 'David Otieno', gross: 450000, taxable: 420000, paye: 134400, rate: 29.9 },
  { name: 'Grace Njeri', gross: 95000, taxable: 65000, paye: 3250, rate: 3.4 },
  { name: 'John Kipchoge', gross: 500000, taxable: 470000, paye: 159800, rate: 32.0 },
  { name: 'Alice Auma', gross: 150000, taxable: 120000, paye: 15000, rate: 10.0 },
];

const monthOptions = generateMonthOptions();

export default function TaxAnalysisPage() {
  const [period, setPeriod] = useState(monthOptions[0]?.value || '');
  const [loading, setLoading] = useState(false);
  const [taxBands, setTaxBands] = useState(MOCK_TAX_BANDS);
  const [deptTax, setDeptTax] = useState(MOCK_DEPT_TAX);
  const [employees, setEmployees] = useState(MOCK_EMPLOYEES);

  const avgRate = employees.length
    ? (employees.reduce((s, e) => s + e.rate, 0) / employees.length).toFixed(1)
    : 0;

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await api.reports.taxAnalysis({ period });
        const d = res.data;
        if (d.taxBands) setTaxBands(d.taxBands);
        if (d.departmentTax) setDeptTax(d.departmentTax);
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
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Tax Analysis</h1>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                PAYE tax distribution and effective tax rates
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
                title="Avg Effective Tax Rate"
                value={`${avgRate}%`}
                icon={Percent}
              />
              <KPICard
                title="Total PAYE"
                value={formatCurrency(employees.reduce((s, e) => s + e.paye, 0))}
                icon={Receipt}
              />
              <KPICard
                title="Employees Taxed"
                value={employees.length.toLocaleString()}
                icon={Receipt}
              />
              <KPICard
                title="Total Taxable Income"
                value={formatCurrency(employees.reduce((s, e) => s + e.taxable, 0))}
                icon={Receipt}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card title="Tax Band Distribution">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={taxBands}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {taxBands.map((entry, i) => (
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

              <Card title="PAYE vs Gross by Department">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={deptTax} barCategoryGap="20%">
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-gray-700" />
                      <XAxis dataKey="department" tick={{ fontSize: 11 }} stroke="#9ca3af" />
                      <YAxis
                        tick={{ fontSize: 12 }}
                        stroke="#9ca3af"
                        tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                      />
                      <Tooltip
                        formatter={(value, name) => [formatCurrency(value), name === 'gross' ? 'Gross Pay' : 'PAYE']}
                        contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                      />
                      <Legend />
                      <Bar dataKey="gross" name="Gross Pay" fill="#6366f1" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="paye" name="PAYE" fill="#ef4444" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>

            <Card title="Employee Tax Breakdown">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider bg-gray-50 dark:bg-gray-800/50">
                      <th className="px-6 py-3">Employee</th>
                      <th className="px-6 py-3 text-right">Gross Pay</th>
                      <th className="px-6 py-3 text-right">Taxable Income</th>
                      <th className="px-6 py-3 text-right">PAYE</th>
                      <th className="px-6 py-3 text-right">Effective Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {employees.map((e, i) => (
                      <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{e.name}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(e.gross)}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(e.taxable)}</td>
                        <td className="px-6 py-4 text-right font-medium text-red-600 dark:text-red-400">{formatCurrency(e.paye)}</td>
                        <td className="px-6 py-4 text-right">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            e.rate > 25
                              ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                              : e.rate > 15
                              ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                              : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                          }`}>
                            {e.rate}%
                          </span>
                        </td>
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
