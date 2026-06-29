'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
  ArrowLeft,
  Edit,
  User,
  Briefcase,
  DollarSign,
  History,
  Heart,
  FileText,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Building2,
  CreditCard,
  Shield,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import StatusBadge from '@/components/ui/StatusBadge';
import DataTable from '@/components/ui/DataTable';
import Spinner from '@/components/ui/Spinner';
import EmptyState from '@/components/ui/EmptyState';
import api from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';

const TABS = [
  { id: 'overview', label: 'Overview', icon: User },
  { id: 'employment', label: 'Employment', icon: Briefcase },
  { id: 'salary', label: 'Salary', icon: DollarSign },
  { id: 'payroll', label: 'Payroll History', icon: History },
  { id: 'benefits', label: 'Benefits', icon: Heart },
  { id: 'documents', label: 'Documents', icon: FileText },
];

const INFO_ROW = ({ label, value }) => (
  <div className="py-3 sm:grid sm:grid-cols-3 sm:gap-4">
    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</dt>
    <dd className="mt-1 text-sm text-gray-900 dark:text-white sm:mt-0 sm:col-span-2">{value || '—'}</dd>
  </div>
);

export default function ViewEmployeePage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id;

  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [payrollHistory, setPayrollHistory] = useState([]);

  useEffect(() => {
    async function load() {
      try {
        const res = await api.employees.get(id);
        setEmployee(res.data?.employee || res.data);
      } catch {
        toast.error('Failed to load employee');
        router.push('/employees');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, router]);

  useEffect(() => {
    if (activeTab === 'payroll' && id) {
      api.employees.payrollHistory(id)
        .then((res) => {
          const data = res.data?.history || res.data?.payslips || res.data || [];
          setPayrollHistory(Array.isArray(data) ? data : []);
        })
        .catch(() => {});
    }
  }, [activeTab, id]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Spinner size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  if (!employee) return null;

  const emp = employee;
  const salary = emp.salaryStructure || emp.salary || {};
  const grossPay = [
    'basicSalary', 'houseAllowance', 'transportAllowance', 'commuterAllowance',
    'medicalAllowance', 'responsibilityAllowance', 'riskAllowance', 'hardshipAllowance',
    'leaveAllowance', 'overtimePay', 'bonus', 'commission', 'airtimeAllowance',
    'entertainmentAllowance', 'perDiem', 'mileageReimbursement', 'shiftAllowance',
    'nightDutyAllowance', 'actingAllowance', 'specialDutyAllowance', 'otherTaxableBenefits',
  ].reduce((sum, k) => sum + (Number(salary[k]) || 0), 0);

  const benefits = emp.benefits || {};
  const assignedBenefits = BENEFIT_OPTIONS.filter((b) => benefits[b.key]);

  const payrollColumns = [
    { key: 'period', label: 'Period', sortable: true, render: (val) => val || '—' },
    { key: 'grossPay', label: 'Gross Pay', sortable: true, render: (val) => formatCurrency(val) },
    { key: 'totalDeductions', label: 'Deductions', sortable: true, render: (val) => formatCurrency(val) },
    { key: 'netPay', label: 'Net Pay', sortable: true, render: (val) => formatCurrency(val) },
    { key: 'status', label: 'Status', render: (val) => <StatusBadge status={val || 'paid'} /> },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" icon={ArrowLeft} onClick={() => router.push('/employees')}>
              Back
            </Button>
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center">
                <span className="text-xl font-bold text-indigo-600 dark:text-indigo-400">
                  {emp.firstName?.[0]}{emp.lastName?.[0]}
                </span>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                  {emp.firstName} {emp.lastName}
                </h1>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {emp.employeeNumber || 'No employee number'} &middot; {emp.jobTitle || 'No job title'}
                </p>
              </div>
              <StatusBadge status={emp.status || 'active'} />
            </div>
          </div>
          <Button icon={Edit} onClick={() => router.push(`/employees/${id}/edit`)}>
            Edit
          </Button>
        </div>

        {/* Tabs */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
          <div className="flex overflow-x-auto border-b border-gray-200 dark:border-gray-700">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-2 px-5 py-3.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === t.id
                      ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400 dark:border-indigo-400'
                      : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                  }`}
                >
                  <Icon size={16} />
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="p-6">
            {/* Overview Tab */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <Card title="Personal Information">
                    <dl className="divide-y divide-gray-200 dark:divide-gray-700">
                      <INFO_ROW label="Full Name" value={`${emp.firstName} ${emp.middleName || ''} ${emp.lastName}`} />
                      <INFO_ROW label="Employee Number" value={emp.employeeNumber} />
                      <INFO_ROW label="Email" value={emp.email} />
                      <INFO_ROW label="Phone" value={emp.phone} />
                      <INFO_ROW label="Gender" value={emp.gender} />
                      <INFO_ROW label="Date of Birth" value={formatDate(emp.dateOfBirth)} />
                      <INFO_ROW label="Marital Status" value={emp.maritalStatus} />
                      <INFO_ROW label="Nationality" value={emp.nationality} />
                      <INFO_ROW label="County" value={emp.county} />
                      <INFO_ROW label="Physical Address" value={emp.physicalAddress} />
                    </dl>
                  </Card>
                  <Card title="Identification">
                    <dl className="divide-y divide-gray-200 dark:divide-gray-700">
                      <INFO_ROW label="National ID" value={emp.nationalId} />
                      <INFO_ROW label="KRA PIN" value={emp.kraPin} />
                      <INFO_ROW label="NSSF Number" value={emp.nssfNumber} />
                      <INFO_ROW label="SHA Number" value={emp.shaNumber} />
                      <INFO_ROW label="Housing Levy Number" value={emp.housingLevyNumber} />
                    </dl>
                  </Card>
                </div>
              </div>
            )}

            {/* Employment Tab */}
            {activeTab === 'employment' && (
              <Card title="Employment Details">
                <dl className="divide-y divide-gray-200 dark:divide-gray-700">
                  <INFO_ROW label="Job Title" value={emp.jobTitle} />
                  <INFO_ROW label="Department" value={emp.department?.name || emp.department} />
                  <INFO_ROW label="Reporting Manager" value={emp.reportingManager} />
                  <INFO_ROW label="Employment Type" value={emp.employmentType} />
                  <INFO_ROW label="Date Hired" value={formatDate(emp.dateHired)} />
                  <INFO_ROW label="Probation Period" value={emp.probationPeriod ? `${emp.probationPeriod} months` : '—'} />
                  <INFO_ROW label="Status" value={<StatusBadge status={emp.status || 'active'} />} />
                </dl>
              </Card>
            )}

            {/* Salary Tab */}
            {activeTab === 'salary' && (
              <Card title="Salary Structure">
                {grossPay === 0 ? (
                  <EmptyState
                    icon={DollarSign}
                    title="No salary data"
                    description="Salary structure has not been configured for this employee."
                    action={
                      <Button icon={Edit} onClick={() => router.push(`/employees/${id}/edit`)}>
                        Edit Employee
                      </Button>
                    }
                  />
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {SALARY_FIELDS.filter((f) => salary[f.key] > 0).map((f) => (
                        <div key={f.key} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
                          <span className="text-sm text-gray-600 dark:text-gray-400">{f.label}</span>
                          <span className="text-sm font-medium text-gray-900 dark:text-white">{formatCurrency(salary[f.key])}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between">
                      <span className="text-lg font-semibold text-gray-900 dark:text-white">Total Gross</span>
                      <span className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{formatCurrency(grossPay)}</span>
                    </div>
                  </>
                )}
              </Card>
            )}

            {/* Payroll History Tab */}
            {activeTab === 'payroll' && (
              <Card title="Payroll History">
                {payrollHistory.length === 0 ? (
                  <EmptyState
                    icon={History}
                    title="No payroll history"
                    description="This employee does not have any payslips yet."
                  />
                ) : (
                  <DataTable
                    columns={payrollColumns}
                    data={payrollHistory}
                    pageSize={10}
                    searchPlaceholder="Search payslips..."
                  />
                )}
              </Card>
            )}

            {/* Benefits Tab */}
            {activeTab === 'benefits' && (
              <Card title="Benefits">
                {assignedBenefits.length === 0 ? (
                  <EmptyState
                    icon={Heart}
                    title="No benefits assigned"
                    description="This employee does not have any benefits configured."
                    action={
                      <Button icon={Edit} onClick={() => router.push(`/employees/${id}/edit`)}>
                        Edit Employee
                      </Button>
                    }
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {assignedBenefits.map((b) => (
                      <div key={b.key} className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-900/10 rounded-lg border border-green-200 dark:border-green-800">
                        <Shield size={20} className="text-green-600 dark:text-green-400" />
                        <span className="text-sm font-medium text-green-800 dark:text-green-300">{b.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {/* Documents Tab */}
            {activeTab === 'documents' && (
              <EmptyState
                icon={FileText}
                title="No documents"
                description="Employee documents will appear here."
              />
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

const SALARY_FIELDS = [
  { key: 'basicSalary', label: 'Basic Salary' },
  { key: 'houseAllowance', label: 'House Allowance' },
  { key: 'transportAllowance', label: 'Transport Allowance' },
  { key: 'commuterAllowance', label: 'Commuter Allowance' },
  { key: 'medicalAllowance', label: 'Medical Allowance' },
  { key: 'responsibilityAllowance', label: 'Responsibility Allowance' },
  { key: 'riskAllowance', label: 'Risk Allowance' },
  { key: 'hardshipAllowance', label: 'Hardship Allowance' },
  { key: 'leaveAllowance', label: 'Leave Allowance' },
  { key: 'overtimePay', label: 'Overtime Pay' },
  { key: 'bonus', label: 'Bonus' },
  { key: 'commission', label: 'Commission' },
  { key: 'airtimeAllowance', label: 'Airtime Allowance' },
  { key: 'entertainmentAllowance', label: 'Entertainment Allowance' },
  { key: 'perDiem', label: 'Per Diem' },
  { key: 'mileageReimbursement', label: 'Mileage Reimbursement' },
  { key: 'shiftAllowance', label: 'Shift Allowance' },
  { key: 'nightDutyAllowance', label: 'Night Duty Allowance' },
  { key: 'actingAllowance', label: 'Acting Allowance' },
  { key: 'specialDutyAllowance', label: 'Special Duty Allowance' },
  { key: 'otherTaxableBenefits', label: 'Other Taxable Benefits' },
  { key: 'otherNonTaxableBenefits', label: 'Other Non-Taxable Benefits' },
];

const BENEFIT_OPTIONS = [
  { key: 'medicalCover', label: 'Medical Cover' },
  { key: 'lifeInsurance', label: 'Life Insurance' },
  { key: 'groupPersonalAccident', label: 'Group Personal Accident' },
  { key: 'pensionScheme', label: 'Pension Scheme' },
  { key: 'educationBenefits', label: 'Education Benefits' },
  { key: 'companyCar', label: 'Company Car' },
  { key: 'fuelBenefit', label: 'Fuel Benefit' },
  { key: 'housingBenefit', label: 'Housing Benefit' },
  { key: 'internetBenefit', label: 'Internet Benefit' },
  { key: 'mealBenefit', label: 'Meal Benefit' },
];
