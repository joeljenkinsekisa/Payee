'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Building2,
  ArrowLeft,
  Users,
  Wallet,
  TrendingUp,
  Loader2,
  Edit,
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
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import StatusBadge from '@/components/ui/StatusBadge';
import api from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

const MOCK_DEPT = {
  id: 1,
  name: 'Engineering',
  manager: 'James Mwangi',
  employeeCount: 45,
  monthlyPayroll: 4200000,
  averageSalary: 93333,
  budget: 5000000,
};

const MOCK_EMPLOYEES = [
  { id: 1, firstName: 'James', lastName: 'Mwangi', jobTitle: 'Engineering Manager', salary: 250000, status: 'active' },
  { id: 2, firstName: 'Sarah', lastName: 'Ochieng', jobTitle: 'Senior Developer', salary: 180000, status: 'active' },
  { id: 3, firstName: 'Peter', lastName: 'Kamau', jobTitle: 'Full Stack Developer', salary: 150000, status: 'active' },
  { id: 4, firstName: 'Mary', lastName: 'Wanjiku', jobTitle: 'Frontend Developer', salary: 120000, status: 'active' },
  { id: 5, firstName: 'David', lastName: 'Otieno', jobTitle: 'Backend Developer', salary: 140000, status: 'active' },
  { id: 6, firstName: 'Grace', lastName: 'Njeri', jobTitle: 'DevOps Engineer', salary: 160000, status: 'active' },
  { id: 7, firstName: 'John', lastName: 'Kipchoge', jobTitle: 'Junior Developer', salary: 80000, status: 'active' },
  { id: 8, firstName: 'Alice', lastName: 'Auma', jobTitle: 'QA Engineer', salary: 110000, status: 'on_leave' },
];

const MOCK_BUDGET = [
  { month: 'Jan', budget: 5000000, actual: 4100000 },
  { month: 'Feb', budget: 5000000, actual: 4150000 },
  { month: 'Mar', budget: 5000000, actual: 4200000 },
  { month: 'Apr', budget: 5000000, actual: 4180000 },
  { month: 'May', budget: 5000000, actual: 4220000 },
  { month: 'Jun', budget: 5000000, actual: 4200000 },
];

export default function DepartmentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [dept, setDept] = useState(MOCK_DEPT);
  const [employees, setEmployees] = useState(MOCK_EMPLOYEES);
  const [budget, setBudget] = useState(MOCK_BUDGET);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await api.departments.list();
        const depts = res.data?.departments || res.data || [];
        const found = Array.isArray(depts) ? depts.find((d) => String(d.id) === String(params.id)) : null;
        if (found) {
          setDept(found);
        }
      } catch {
        // use mock
      }

      try {
        const empRes = await api.employees.list({ department: params.id });
        const empData = empRes.data?.employees || empRes.data || [];
        if (Array.isArray(empData) && empData.length > 0) {
          setEmployees(empData);
        }
      } catch {
        // use mock
      }

      setLoading(false);
    }
    load();
  }, [params.id]);

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/departments')}
            className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{dept.name}</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Manager: {dept.manager || 'Not assigned'}
            </p>
          </div>
          <Button variant="secondary" icon={Edit} onClick={() => router.push('/departments')}>
            Edit Department
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={32} className="animate-spin text-indigo-600" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <KPICard title="Employee Count" value={dept.employeeCount || employees.length} icon={Users} />
              <KPICard title="Monthly Payroll" value={formatCurrency(dept.monthlyPayroll)} icon={Wallet} />
              <KPICard title="Average Salary" value={formatCurrency(dept.averageSalary)} icon={TrendingUp} />
              <KPICard title="Department Budget" value={formatCurrency(dept.budget)} icon={Building2} />
            </div>

            <Card title="Budget vs Actual Spending">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={budget} barCategoryGap="25%">
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" className="dark:stroke-gray-700" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="#9ca3af" />
                    <YAxis
                      tick={{ fontSize: 12 }}
                      stroke="#9ca3af"
                      tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                    />
                    <Tooltip
                      formatter={(value, name) => [formatCurrency(value), name === 'budget' ? 'Budget' : 'Actual']}
                      contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                    />
                    <Legend />
                    <Bar dataKey="budget" name="Budget" fill="#e5e7eb" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="actual" name="Actual" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card title={`Employees in ${dept.name}`} subtitle={`${employees.length} members`}>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider bg-gray-50 dark:bg-gray-800/50">
                      <th className="px-6 py-3">Name</th>
                      <th className="px-6 py-3">Job Title</th>
                      <th className="px-6 py-3 text-right">Salary</th>
                      <th className="px-6 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {employees.map((emp) => (
                      <tr
                        key={emp.id}
                        onClick={() => router.push(`/employees/${emp.id}`)}
                        className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors cursor-pointer"
                      >
                        <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">
                          {emp.firstName} {emp.lastName}
                        </td>
                        <td className="px-6 py-4 text-gray-600 dark:text-gray-400">{emp.jobTitle || '—'}</td>
                        <td className="px-6 py-4 text-right font-medium text-gray-900 dark:text-white">
                          {formatCurrency(emp.salary)}
                        </td>
                        <td className="px-6 py-4">
                          <StatusBadge status={emp.status || 'active'} />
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
