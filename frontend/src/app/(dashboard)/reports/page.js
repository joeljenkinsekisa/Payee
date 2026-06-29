'use client';

import { useRouter } from 'next/navigation';
import {
  FileText,
  Building2,
  Receipt,
  Shield,
  Heart,
  Home,
  Calculator,
  BarChart3,
  GitCompareArrows,
  CalendarDays,
} from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';

const REPORTS = [
  {
    title: 'Payroll Summary',
    description: 'Overall payroll overview with department-wise breakdown and monthly trends.',
    icon: FileText,
    href: '/reports/payroll-summary',
    color: 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400',
  },
  {
    title: 'Department Payroll',
    description: 'Payroll breakdown by department with employee counts and totals.',
    icon: Building2,
    href: '/reports/department-payroll',
    color: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400',
  },
  {
    title: 'Tax Analysis',
    description: 'PAYE tax band distribution and effective tax rates by department.',
    icon: Receipt,
    href: '/reports/tax-analysis',
    color: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
  },
  {
    title: 'NSSF Analysis',
    description: 'NSSF contribution analysis for employees and employers.',
    icon: Shield,
    href: '/reports/nssf-analysis',
    color: 'bg-violet-50 dark:bg-violet-900/20 text-violet-600 dark:text-violet-400',
  },
  {
    title: 'SHA Analysis',
    description: 'Social Health Insurance contribution breakdown and trends.',
    icon: Heart,
    href: '/reports/sha-analysis',
    color: 'bg-pink-50 dark:bg-pink-900/20 text-pink-600 dark:text-pink-400',
  },
  {
    title: 'Housing Levy Analysis',
    description: 'Affordable Housing Levy calculations and employer/employee split.',
    icon: Home,
    href: '/reports/housing-levy-analysis',
    color: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400',
  },
  {
    title: 'Employer Costs',
    description: 'Total employer cost analysis including statutory contributions.',
    icon: Calculator,
    href: '/reports/employer-costs',
    color: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400',
  },
  {
    title: 'Salary Distribution',
    description: 'Salary range histogram, statistics, and band distribution.',
    icon: BarChart3,
    href: '/reports/salary-distribution',
    color: 'bg-cyan-50 dark:bg-cyan-900/20 text-cyan-600 dark:text-cyan-400',
  },
  {
    title: 'Monthly Comparison',
    description: 'Month-over-month payroll comparison and variance analysis.',
    icon: GitCompareArrows,
    href: '/reports/monthly-comparison',
    color: 'bg-teal-50 dark:bg-teal-900/20 text-teal-600 dark:text-teal-400',
  },
  {
    title: 'Yearly Comparison',
    description: 'Year-over-year payroll trends and annual summaries.',
    icon: CalendarDays,
    href: '/reports/yearly-comparison',
    color: 'bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400',
  },
];

export default function ReportsPage() {
  const router = useRouter();

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Reports</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Comprehensive payroll reports and analytics
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {REPORTS.map((report) => {
            const Icon = report.icon;
            return (
              <button
                key={report.href}
                onClick={() => router.push(report.href)}
                className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-6 text-left hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-600 transition-all group"
              >
                <div className="flex items-start gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${report.color}`}>
                    <Icon size={24} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base font-semibold text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      {report.title}
                    </h3>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                      {report.description}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
}
