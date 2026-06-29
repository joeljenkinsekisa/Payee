'use client';

import { useState, useEffect } from 'react';
import {
  BarChart3,
  ArrowLeft,
  Loader2,
  TrendingUp,
  TrendingDown,
  Activity,
  Hash,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import DashboardLayout from '@/components/layout/DashboardLayout';
import KPICard from '@/components/ui/KPICard';
import Card from '@/components/ui/Card';
import Select from '@/components/ui/Select';
import api from '@/lib/api';
import { formatCurrency, generateMonthOptions } from '@/lib/utils';

const MOCK_HISTOGRAM = [
  { range: '< 50K', count: 8 },
  { range: '50K-100K', count: 35 },
  { range: '100K-150K', count: 42 },
  { range: '150K-200K', count: 28 },
  { range: '200K-300K', count: 18 },
  { range: '300K-500K', count: 8 },
  { range: '500K-800K', count: 2 },
  { range: '800K+', count: 1 },
];

const MOCK_BANDS = [
  { name: '< 50K', value: 8, fill: '#22c55e' },
  { name: '50K - 100K', value: 35, fill: '#3b82f6' },
  { name: '100K - 150K', value: 42, fill: '#6366f1' },
  { name: '150K - 200K', value: 28, fill: '#8b5cf6' },
  { name: '200K - 300K', value: 18, fill: '#f59e0b' },
  { name: '300K - 500K', value: 8, fill: '#ef4444' },
  { name: '500K+', value: 3, fill: '#dc2626' },
];

const MOCK_STATS = {
  mean: 142500,
  median: 125000,
  min: 35000,
  max: 850000,
  stdDev: 98500,
};

const monthOptions = generateMonthOptions();

export default function SalaryDistributionPage() {
  const [period, setPeriod] = useState(monthOptions[0]?.value || '');
  const [loading, setLoading] = useState(false);
  const [histogram, setHistogram] = useState(MOCK_HISTOGRAM);
  const [bands, setBands] = useState(MOCK_BANDS);
  const [stats, setStats] = useState(MOCK_STATS);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await api.reports.salaryDistribution({ period });
        const d = res.data;
        if (d.histogram) setHistogram(d.histogram);
        if (d.bands) setBands(d.bands);
        if (d.statistics) setStats(d.statistics);
      } catch {
        // use mock
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [period]);

  const totalEmployees = histogram.reduce((s, h) => s + h.count, 0);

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
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Salary Distribution</h1>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Analysis of salary ranges and distribution patterns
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <KPICard title="Mean Salary" value={formatCurrency(stats.mean)} icon={TrendingUp} />
              <KPICard title="Median Salary" value={formatCurrency(stats.median)} icon={Activity} />
              <KPICard title="Minimum" value={formatCurrency(stats.min)} icon={TrendingDown} />
              <KPICard title="Maximum" value={formatCurrency(stats.max)} icon={TrendingUp} />
              <KPICard title="Std Deviation" value={formatCurrency(stats.stdDev)} icon={Hash} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card title="Salary Range Histogram">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={histogram} barCategoryGap="15%">
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-gray-700" />
                      <XAxis dataKey="range" tick={{ fontSize: 11 }} stroke="#9ca3af" />
                      <YAxis tick={{ fontSize: 12 }} stroke="#9ca3af" />
                      <Tooltip
                        formatter={(value) => [`${value} employees`, 'Count']}
                        contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                      />
                      <Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card title="Salary Bands Distribution">
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={bands}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {bands.map((entry, i) => (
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

            <Card title="Salary Range Distribution">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider bg-gray-50 dark:bg-gray-800/50">
                      <th className="px-6 py-3">Salary Range</th>
                      <th className="px-6 py-3 text-right">Employees</th>
                      <th className="px-6 py-3 text-right">Percentage</th>
                      <th className="px-6 py-3">Distribution</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {histogram.map((h) => {
                      const pct = totalEmployees ? ((h.count / totalEmployees) * 100).toFixed(1) : 0;
                      return (
                        <tr key={h.range} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                          <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{h.range}</td>
                          <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{h.count}</td>
                          <td className="px-6 py-4 text-right text-gray-600 dark:text-gray-400">{pct}%</td>
                          <td className="px-6 py-4">
                            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                              <div
                                className="bg-indigo-600 h-2 rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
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
