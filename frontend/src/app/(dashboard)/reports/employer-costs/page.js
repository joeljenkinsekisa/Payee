'use client';

import { useState, useEffect } from 'react';
import {
  Calculator,
  ArrowLeft,
  Loader2,
  Shield,
  Heart,
  Home,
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

const MOCK_STACKED = [
  { department: 'Engineering', salary: 4200000, nssf: 420000, sha: 210000, housing: 168000 },
  { department: 'Sales', salary: 2800000, nssf: 280000, sha: 140000, housing: 112000 },
  { department: 'Finance', salary: 1850000, nssf: 185000, sha: 92500, housing: 74000 },
  { department: 'Marketing', salary: 1500000, nssf: 150000, sha: 75000, housing: 60000 },
  { department: 'Operations', salary: 1550000, nssf: 155000, sha: 77500, housing: 62000 },
  { department: 'HR', salary: 950000, nssf: 95000, sha: 47500, housing: 38000 },
];

const MOCK_BREAKDOWN = [
  { name: 'Salaries', value: 12850000, fill: '#6366f1' },
  { name: 'NSSF (Employer)', value: 1285000, fill: '#8b5cf6' },
  { name: 'SHA (Employer)', value: 642500, fill: '#ec4899' },
  { name: 'Housing Levy', value: 514000, fill: '#f59e0b' },
];

const monthOptions = generateMonthOptions();

export default function EmployerCostsPage() {
  const [period, setPeriod] = useState(monthOptions[0]?.value || '');
  const [loading, setLoading] = useState(false);
  const [stacked, setStacked] = useState(MOCK_STACKED);
  const [breakdown, setBreakdown] = useState(MOCK_BREAKDOWN);

  const totals = {
    salary: stacked.reduce((s, d) => s + d.salary, 0),
    nssf: stacked.reduce((s, d) => s + d.nssf, 0),
    sha: stacked.reduce((s, d) => s + d.sha, 0),
    housing: stacked.reduce((s, d) => s + d.housing, 0),
  };
  const grandTotal = totals.salary + totals.nssf + totals.sha + totals.housing;

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await api.reports.employerCosts({ period });
        const d = res.data;
        if (d.stacked) setStacked(d.stacked);
        if (d.breakdown) setBreakdown(d.breakdown);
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
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Employer Cost Analysis</h1>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Total employer costs including statutory contributions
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
              <KPICard title="Total Gross Salaries" value={formatCurrency(totals.salary)} icon={Calculator} />
              <KPICard title="NSSF (Employer)" value={formatCurrency(totals.nssf)} icon={Shield} />
              <KPICard title="SHA (Employer)" value={formatCurrency(totals.sha)} icon={Heart} />
              <KPICard title="Housing Levy" value={formatCurrency(totals.housing)} icon={Home} />
              <KPICard title="Grand Total Cost" value={formatCurrency(grandTotal)} icon={Calculator} />
            </div>

            <Card title="Cost Breakdown by Department (Stacked)">
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stacked} barCategoryGap="20%">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-gray-700" />
                    <XAxis dataKey="department" tick={{ fontSize: 11 }} stroke="#9ca3af" />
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
                    <Bar dataKey="salary" name="Salary" stackId="a" fill="#6366f1" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="nssf" name="NSSF Employer" stackId="a" fill="#8b5cf6" />
                    <Bar dataKey="sha" name="SHA Employer" stackId="a" fill="#ec4899" />
                    <Bar dataKey="housing" name="Housing Levy" stackId="a" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title="Cost Proportions">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={breakdown}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {breakdown.map((entry, i) => (
                        <Cell key={i} fill={entry.fill} />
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
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
