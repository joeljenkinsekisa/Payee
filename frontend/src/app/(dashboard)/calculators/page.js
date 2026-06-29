'use client';

import DashboardLayout from '@/components/layout/DashboardLayout';
import Link from 'next/link';
import {
  Calculator,
  Coins,
  Shield,
  Home,
  Wallet,
  TrendingUp,
  Clock,
  Building2,
} from 'lucide-react';

const calculators = [
  {
    title: 'PAYE Calculator',
    description: 'Calculate Pay As You Earn income tax with band breakdown and reliefs',
    icon: Calculator,
    href: '/calculators/paye',
    color: 'bg-indigo-500',
  },
  {
    title: 'NSSF Calculator',
    description: 'Compute Tier I and Tier II NSSF contributions for employee and employer',
    icon: Shield,
    href: '/calculators/nssf',
    color: 'bg-blue-500',
  },
  {
    title: 'SHA Calculator',
    description: 'Calculate Social Health Insurance contributions at 2.75%',
    icon: Shield,
    href: '/calculators/sha',
    color: 'bg-green-500',
  },
  {
    title: 'Housing Levy Calculator',
    description: 'Compute Affordable Housing Levy at 1.5% for employee and employer',
    icon: Home,
    href: '/calculators/housing-levy',
    color: 'bg-amber-500',
  },
  {
    title: 'Net Pay Calculator',
    description: 'Full breakdown of all earnings and deductions to determine net pay',
    icon: Wallet,
    href: '/calculators/net-pay',
    color: 'bg-emerald-500',
  },
  {
    title: 'Gross-Up Calculator',
    description: 'Determine the gross salary needed for a desired net pay amount',
    icon: TrendingUp,
    href: '/calculators/gross-up',
    color: 'bg-purple-500',
  },
  {
    title: 'Overtime Calculator',
    description: 'Calculate overtime pay with normal (1.5x) and weekend/holiday (2x) rates',
    icon: Clock,
    href: '/calculators/overtime',
    color: 'bg-orange-500',
  },
  {
    title: 'Employer Cost Calculator',
    description: 'Total cost of employment including all employer contributions',
    icon: Building2,
    href: '/calculators/employer-cost',
    color: 'bg-cyan-500',
  },
];

export default function CalculatorsPage() {
  return (
    <DashboardLayout>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Payroll Calculators
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Quick access to Kenya payroll computation tools using 2026 rates
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {calculators.map((calc) => {
          const Icon = calc.icon;
          return (
            <Link key={calc.href} href={calc.href}>
              <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm hover:shadow-md transition-shadow cursor-pointer p-6 group">
                <div className="flex items-start gap-4">
                  <div className={`${calc.color} rounded-lg p-3 text-white group-hover:scale-110 transition-transform`}>
                    <Icon size={24} />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      {calc.title}
                    </h3>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                      {calc.description}
                    </p>
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </DashboardLayout>
  );
}
