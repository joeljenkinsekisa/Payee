'use client';

import { useState, useEffect } from 'react';
import {
  Calendar,
  ArrowLeft,
  Loader2,
  TrendingUp,
  TrendingDown,
  BarChart3,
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

const generateMockMonthlyData = (year) => [
  { month: 'Jan', gross: 2850000, deductions: 684000, net: 2166000 },
  { month: 'Feb', gross: 2920000, deductions: 700800, net: 2219200 },
  { month: 'Mar', gross: 3100000, deductions: 744000, net: 2356000 },
  { month: 'Apr', gross: 2980000, deductions: 715200, net: 2264800 },
  { month: 'May', gross: 3250000, deductions: 780000, net: 2470000 },
  { month: 'Jun', gross: 3050000, deductions: 732000, net: 2318000 },
  { month: 'Jul', gross: 3180000, deductions: 763200, net: 2416800 },
  { month: 'Aug', gross: 3300000, deductions: 792000, net: 2508000 },
  { month: 'Sep', gross: 3420000, deductions: 820800, net: 2599200 },
  { month: 'Oct', gross: 3150000, deductions: 756000, net: 2394000 },
  { month: 'Nov', gross: 3380000, deductions: 811200, net: 2568800 },
  { month: 'Dec', gross: 3500000, deductions: 840000, net: 2660000 },
];

const yearOptions = Array.from({ length: 5 }, (_, i) => ({
  value: String(CURRENT_YEAR - i),
  label: String(CURRENT_YEAR - i),
}));

export default function MonthlyComparisonPage() {
  const [year, setYear] = useState(String(CURRENT_YEAR));
  const [loading, setLoading] = useState(false);
  const [monthlyData, setMonthlyData] = useState([]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await api.reports.monthlyComparison({ year });
        const d = res.data;
        if (d.monthlyData) setMonthlyData(d.monthlyData);
        else setMonthlyData(generateMockMonthlyData(Number(year)));
      } catch {
        setMonthlyData(generateMockMonthlyData(Number(year)));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [year]);

  const totalGross = monthlyData.reduce((s, m) => s + m.gross, 0);
  const totalDeductions = monthlyData.reduce((s, m) => s + m.deductions, 0);
  const totalNet = monthlyData.reduce((s, m) => s + m.net, 0);
  const avgMonthly = monthlyData.length ? Math.round(totalNet / monthlyData.length) : 0;

  const buildMoMComparison = () => {
    if (monthlyData.length < 2) return [];
    const comparisons = [];
    for (let i = 1; i < monthlyData.length; i++) {
      const prev = monthlyData[i - 1];
      const curr = monthlyData[i];
      const grossChange = prev.gross > 0 ? ((curr.gross - prev.gross) / prev.gross * 100).toFixed(1) : 0;
      const netChange = prev.net > 0 ? ((curr.net - prev.net) / prev.net * 100).toFixed(1) : 0;
      comparisons.push({
        month: `${prev.month} → ${curr.month}`,
        prevGross: prev.gross,
        currGross: curr.gross,
        grossChange: Number(grossChange),
        prevNet: prev.net,
        currNet: curr.net,
        netChange: Number(netChange),
      });
    }
    return comparisons;
  };

  const buildTableData = () => {
    return monthlyData.map((m, i) => {
      const prev = i > 0 ? monthlyData[i - 1] : null;
      const grossMoM = prev ? ((m.gross - prev.gross) / prev.gross * 100).toFixed(1) : null;
      const deductionsMoM = prev ? ((m.deductions - prev.deductions) / prev.deductions * 100).toFixed(1) : null;
      const netMoM = prev ? ((m.net - prev.net) / prev.net * 100).toFixed(1) : null;
      return { ...m, grossMoM, deductionsMoM, netMoM };
    });
  };

  const momComparison = buildMoMComparison();
  const tableData = buildTableData();

  // Pick 2 consecutive months for the side-by-side comparison chart
  const lastIdx = Math.max(monthlyData.length - 1, 1);
  const comp1 = monthlyData[lastIdx - 1] || monthlyData[0] || { month: 'N/A', gross: 0, deductions: 0, net: 0 };
  const comp2 = monthlyData[lastIdx] || { month: 'N/A', gross: 0, deductions: 0, net: 0 };
  const sideBySideData = [
    { name: 'Gross Pay', [comp1.month]: comp1.gross, [comp2.month]: comp2.gross },
    { name: 'Deductions', [comp1.month]: comp1.deductions, [comp2.month]: comp2.deductions },
    { name: 'Net Pay', [comp1.month]: comp1.net, [comp2.month]: comp2.net },
  ];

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
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Monthly Comparison</h1>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Month-over-month payroll trends and analysis
              </p>
            </div>
          </div>
          <Select
            options={yearOptions}
            value={year}
            onChange={(e) => setYear(e.target.value)}
            placeholder="Select Year"
            className="w-36"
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
                title="Total Gross Pay"
                value={formatCurrency(totalGross)}
                icon={TrendingUp}
              />
              <KPICard
                title="Total Deductions"
                value={formatCurrency(totalDeductions)}
                icon={TrendingDown}
              />
              <KPICard
                title="Total Net Pay"
                value={formatCurrency(totalNet)}
                icon={BarChart3}
              />
              <KPICard
                title="Avg Monthly Net"
                value={formatCurrency(avgMonthly)}
                icon={Calendar}
              />
            </div>

            <Card title="Monthly Trend">
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-gray-700" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                    <YAxis
                      tick={{ fontSize: 12 }}
                      stroke="#9ca3af"
                      tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                    />
                    <Tooltip
                      formatter={(value, name) => [formatCurrency(value), name === 'gross' ? 'Gross Pay' : name === 'deductions' ? 'Deductions' : 'Net Pay']}
                      contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                    />
                    <Legend />
                    <Line type="monotone" dataKey="gross" name="Gross Pay" stroke="#6366f1" strokeWidth={2} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="deductions" name="Deductions" stroke="#ef4444" strokeWidth={2} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="net" name="Net Pay" stroke="#22c55e" strokeWidth={2} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title={`Month-over-Month Comparison: ${comp1.month} vs ${comp2.month}`}>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={sideBySideData} barCategoryGap="25%">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-gray-700" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#9ca3af" />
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
                    <Bar dataKey={comp1.month} fill="#6366f1" radius={[6, 6, 0, 0]} />
                    <Bar dataKey={comp2.month} fill="#22c55e" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="Month-by-Month Breakdown">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider bg-gray-50 dark:bg-gray-800/50">
                      <th className="px-6 py-3">Month</th>
                      <th className="px-6 py-3 text-right">Gross Pay</th>
                      <th className="px-6 py-3 text-right">MoM %</th>
                      <th className="px-6 py-3 text-right">Deductions</th>
                      <th className="px-6 py-3 text-right">MoM %</th>
                      <th className="px-6 py-3 text-right">Net Pay</th>
                      <th className="px-6 py-3 text-right">MoM %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {tableData.map((m, i) => (
                      <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">
                          {MONTHS[i] || m.month}
                        </td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(m.gross)}</td>
                        <td className="px-6 py-4 text-right">
                          {m.grossMoM !== null ? (
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                              Number(m.grossMoM) > 0
                                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                : Number(m.grossMoM) < 0
                                ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
                            }`}>
                              {Number(m.grossMoM) > 0 ? '+' : ''}{m.grossMoM}%
                            </span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{formatCurrency(m.deductions)}</td>
                        <td className="px-6 py-4 text-right">
                          {m.deductionsMoM !== null ? (
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                              Number(m.deductionsMoM) > 0
                                ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                : Number(m.deductionsMoM) < 0
                                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
                            }`}>
                              {Number(m.deductionsMoM) > 0 ? '+' : ''}{m.deductionsMoM}%
                            </span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right font-medium text-green-600 dark:text-green-400">{formatCurrency(m.net)}</td>
                        <td className="px-6 py-4 text-right">
                          {m.netMoM !== null ? (
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                              Number(m.netMoM) > 0
                                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                                : Number(m.netMoM) < 0
                                ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                                : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
                            }`}>
                              {Number(m.netMoM) > 0 ? '+' : ''}{m.netMoM}%
                            </span>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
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
