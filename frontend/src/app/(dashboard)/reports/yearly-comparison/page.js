'use client';

import { useState, useEffect } from 'react';
import {
  Calendar,
  ArrowLeft,
  Loader2,
  TrendingUp,
  TrendingDown,
  Users,
  DollarSign,
} from 'lucide-react';
import {
  LineChart,
  Line,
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
import { formatCurrency, MONTHS } from '@/lib/utils';

const CURRENT_YEAR = new Date().getFullYear();

const generateMockYearlyData = (year) => ({
  totalPayroll: 38000000 + (year - CURRENT_YEAR) * 2000000,
  employeeCount: 85 + (year - CURRENT_YEAR) * 5,
  avgSalary: 372500 + (year - CURRENT_YEAR) * 10000,
  monthly: [
    { month: 'Jan', gross: 2850000, net: 2166000 },
    { month: 'Feb', gross: 2920000, net: 2219200 },
    { month: 'Mar', gross: 3100000, net: 2356000 },
    { month: 'Apr', gross: 2980000, net: 2264800 },
    { month: 'May', gross: 3250000, net: 2470000 },
    { month: 'Jun', gross: 3050000, net: 2318000 },
    { month: 'Jul', gross: 3180000, net: 2416800 },
    { month: 'Aug', gross: 3300000, net: 2508000 },
    { month: 'Sep', gross: 3420000, net: 2599200 },
    { month: 'Oct', gross: 3150000, net: 2394000 },
    { month: 'Nov', gross: 3380000, net: 2568800 },
    { month: 'Dec', gross: 3500000, net: 2660000 },
  ],
});

const yearOptions = Array.from({ length: 6 }, (_, i) => ({
  value: String(CURRENT_YEAR - i),
  label: String(CURRENT_YEAR - i),
}));

export default function YearlyComparisonPage() {
  const [year1, setYear1] = useState(String(CURRENT_YEAR - 1));
  const [year2, setYear2] = useState(String(CURRENT_YEAR));
  const [loading, setLoading] = useState(false);
  const [data1, setData1] = useState(null);
  const [data2, setData2] = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [res1, res2] = await Promise.all([
          api.reports.yearlyComparison({ year: year1 }),
          api.reports.yearlyComparison({ year: year2 }),
        ]);
        setData1(res1.data || generateMockYearlyData(Number(year1)));
        setData2(res2.data || generateMockYearlyData(Number(year2)));
      } catch {
        setData1(generateMockYearlyData(Number(year1)));
        setData2(generateMockYearlyData(Number(year2)));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [year1, year2]);

  if (!data1 || !data2) return null;

  const yoyPayrollChange = data1.totalPayroll > 0
    ? ((data2.totalPayroll - data1.totalPayroll) / data1.totalPayroll * 100).toFixed(1)
    : 0;
  const yoyEmpChange = data1.employeeCount > 0
    ? ((data2.employeeCount - data1.employeeCount) / data1.employeeCount * 100).toFixed(1)
    : 0;
  const yoyAvgChange = data1.avgSalary > 0
    ? ((data2.avgSalary - data1.avgSalary) / data1.avgSalary * 100).toFixed(1)
    : 0;

  // Side-by-side bar data
  const sideBySideData = MONTHS.slice(0, 12).map((m, i) => ({
    month: m.slice(0, 3),
    [year1]: data1.monthly[i]?.gross || 0,
    [year2]: data2.monthly[i]?.gross || 0,
  }));

  // Overlay line data
  const overlayData = MONTHS.slice(0, 12).map((m, i) => ({
    month: m.slice(0, 3),
    [`Gross ${year1}`]: data1.monthly[i]?.gross || 0,
    [`Gross ${year2}`]: data2.monthly[i]?.gross || 0,
    [`Net ${year1}`]: data1.monthly[i]?.net || 0,
    [`Net ${year2}`]: data2.monthly[i]?.net || 0,
  }));

  // Year summary table
  const summaryRows = MONTHS.slice(0, 12).map((m, i) => {
    const g1 = data1.monthly[i]?.gross || 0;
    const g2 = data2.monthly[i]?.gross || 0;
    const n1 = data1.monthly[i]?.net || 0;
    const n2 = data2.monthly[i]?.net || 0;
    const grossYoY = g1 > 0 ? ((g2 - g1) / g1 * 100).toFixed(1) : 0;
    const netYoY = n1 > 0 ? ((n2 - n1) / n1 * 100).toFixed(1) : 0;
    return { month: m, gross1: g1, gross2: g2, grossYoY, net1: n1, net2: n2, netYoY };
  });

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
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Yearly Comparison</h1>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Year-over-year payroll trends and analysis
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Select
              options={yearOptions}
              value={year1}
              onChange={(e) => setYear1(e.target.value)}
              placeholder="Year 1"
              className="w-32"
            />
            <span className="text-gray-400 dark:text-gray-500 font-medium">vs</span>
            <Select
              options={yearOptions}
              value={year2}
              onChange={(e) => setYear2(e.target.value)}
              placeholder="Year 2"
              className="w-32"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={32} className="animate-spin text-indigo-600" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <KPICard
                title="Total Payroll Change"
                value={`${Number(yoyPayrollChange) >= 0 ? '+' : ''}${yoyPayrollChange}%`}
                icon={Number(yoyPayrollChange) >= 0 ? TrendingUp : TrendingDown}
              />
              <KPICard
                title="Employee Count Change"
                value={`${Number(yoyEmpChange) >= 0 ? '+' : ''}${yoyEmpChange}%`}
                icon={Users}
              />
              <KPICard
                title="Average Salary Change"
                value={`${Number(yoyAvgChange) >= 0 ? '+' : ''}${yoyAvgChange}%`}
                icon={DollarSign}
              />
            </div>

            <Card title={`Gross Pay Comparison: ${year1} vs ${year2}`}>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sideBySideData} barCategoryGap="20%">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-gray-700" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                    <YAxis
                      tick={{ fontSize: 12 }}
                      stroke="#9ca3af"
                      tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                    />
                    <Tooltip
                      formatter={(value) => [formatCurrency(value)]}
                      contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                    />
                    <Legend />
                    <Bar dataKey={year1} fill="#6366f1" radius={[6, 6, 0, 0]} />
                    <Bar dataKey={year2} fill="#22c55e" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="Monthly Trend Overlay">
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={overlayData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-gray-700" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                    <YAxis
                      tick={{ fontSize: 12 }}
                      stroke="#9ca3af"
                      tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                    />
                    <Tooltip
                      formatter={(value, name) => [formatCurrency(value), name]}
                      contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey={`Gross ${year1}`} stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey={`Gross ${year2}`} stroke="#22c55e" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey={`Net ${year1}`} stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="5 5" />
                    <Line type="monotone" dataKey={`Net ${year2}`} stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="5 5" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="Year Summary with YoY % Change">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider bg-gray-50 dark:bg-gray-800/50">
                      <th className="px-6 py-3">Month</th>
                      <th className="px-6 py-3 text-right">Gross {year1}</th>
                      <th className="px-6 py-3 text-right">Gross {year2}</th>
                      <th className="px-6 py-3 text-right">YoY %</th>
                      <th className="px-6 py-3 text-right">Net {year1}</th>
                      <th className="px-6 py-3 text-right">Net {year2}</th>
                      <th className="px-6 py-3 text-right">YoY %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {summaryRows.map((r, i) => (
                      <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{r.month}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(r.gross1)}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(r.gross2)}</td>
                        <td className="px-6 py-4 text-right">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            Number(r.grossYoY) > 0
                              ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                              : Number(r.grossYoY) < 0
                              ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                              : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
                          }`}>
                            {Number(r.grossYoY) > 0 ? '+' : ''}{r.grossYoY}%
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(r.net1)}</td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(r.net2)}</td>
                        <td className="px-6 py-4 text-right">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                            Number(r.netYoY) > 0
                              ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                              : Number(r.netYoY) < 0
                              ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                              : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
                          }`}>
                            {Number(r.netYoY) > 0 ? '+' : ''}{r.netYoY}%
                          </span>
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-gray-50 dark:bg-gray-800/50 font-semibold">
                      <td className="px-6 py-4 text-gray-900 dark:text-white">Total</td>
                      <td className="px-6 py-4 text-right text-gray-900 dark:text-white">{formatCurrency(data1.totalPayroll)}</td>
                      <td className="px-6 py-4 text-right text-gray-900 dark:text-white">{formatCurrency(data2.totalPayroll)}</td>
                      <td className="px-6 py-4 text-right">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          Number(yoyPayrollChange) > 0
                            ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                            : Number(yoyPayrollChange) < 0
                            ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                            : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
                        }`}>
                          {Number(yoyPayrollChange) > 0 ? '+' : ''}{yoyPayrollChange}%
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right text-gray-900 dark:text-white">{formatCurrency(data1.monthly.reduce((s, m) => s + m.net, 0))}</td>
                      <td className="px-6 py-4 text-right text-gray-900 dark:text-white">{formatCurrency(data2.monthly.reduce((s, m) => s + m.net, 0))}</td>
                      <td className="px-6 py-4 text-right">
                        {(() => {
                          const net1 = data1.monthly.reduce((s, m) => s + m.net, 0);
                          const net2 = data2.monthly.reduce((s, m) => s + m.net, 0);
                          const netYoY = net1 > 0 ? ((net2 - net1) / net1 * 100).toFixed(1) : 0;
                          return (
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                              Number(netYoY) > 0
                                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                : Number(netYoY) < 0
                                ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
                            }`}>
                              {Number(netYoY) > 0 ? '+' : ''}{netYoY}%
                            </span>
                          );
                        })()}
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
