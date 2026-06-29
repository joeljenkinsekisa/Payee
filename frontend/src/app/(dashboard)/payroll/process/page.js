'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Calendar,
  Users,
  Calculator,
  CheckCircle2,
  Play,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Select from '@/components/ui/Select';
import Input from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';
import api from '@/lib/api';
import { formatCurrency, MONTHS } from '@/lib/utils';

const STEPS = [
  { id: 1, title: 'Select Period', icon: Calendar },
  { id: 2, title: 'Preview Calculations', icon: Calculator },
  { id: 3, title: 'Review Summary', icon: Users },
  { id: 4, title: 'Confirm & Process', icon: CheckCircle2 },
];

export default function PayrollProcessPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Step 1: Period selection
  const [month, setMonth] = useState('');
  const [year, setYear] = useState(new Date().getFullYear().toString());

  // Step 2: Employee calculations
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [deptFilter, setDeptFilter] = useState('');
  const [calculating, setCalculating] = useState(false);
  const [editedEmployees, setEditedEmployees] = useState({});

  // Step 3 & 4: Summary
  const [summary, setSummary] = useState(null);

  const monthOptions = MONTHS.map((m, i) => ({ value: (i + 1).toString(), label: m }));
  const yearOptions = [];
  const currentYear = new Date().getFullYear();
  for (let y = currentYear; y >= currentYear - 3; y--) {
    yearOptions.push({ value: y.toString(), label: y.toString() });
  }

  const deptOptions = departments.map((d) => ({ value: d.id || d._id || d.name, label: d.name }));

  useEffect(() => {
    async function loadDepartments() {
      try {
        const res = await api.departments.list();
        const data = res.data?.departments || res.data || [];
        setDepartments(Array.isArray(data) ? data : []);
      } catch {
        // departments optional
      }
    }
    loadDepartments();
  }, []);

  const handleNext = async () => {
    if (currentStep === 1) {
      if (!month || !year) {
        toast.error('Please select month and year');
        return;
      }
      await fetchCalculations();
    } else if (currentStep === 2) {
      computeSummary();
    } else if (currentStep === 3) {
      // Ready for confirmation
    }
    if (currentStep < 4) setCurrentStep((s) => s + 1);
  };

  const handleBack = () => {
    if (currentStep > 1) setCurrentStep((s) => s - 1);
  };

  const fetchCalculations = async () => {
    setCalculating(true);
    setEmployees([]);
    try {
      const res = await api.payroll.calculate({ month, year });
      const data = res.data?.employees || res.data?.payroll || res.data || [];
      const list = Array.isArray(data) ? data : [];
      setEmployees(list);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to calculate payroll');
    } finally {
      setCalculating(false);
    }
  };

  const computeSummary = () => {
    const filtered = getFilteredEmployees();
    const totals = filtered.reduce(
      (acc, emp) => {
        const gross = emp.grossPay || emp.calculated?.grossPay || 0;
        const ded = emp.totalDeductions || emp.calculated?.totalDeductions || 0;
        const net = emp.netPay || emp.calculated?.netPay || 0;
        const paye = emp.deductions?.paye || emp.calculated?.deductions?.paye || 0;
        const nssf = emp.deductions?.nssf || emp.calculated?.deductions?.nssf || 0;
        const sha = emp.deductions?.sha || emp.calculated?.deductions?.sha || 0;
        const housingLevy = emp.deductions?.housingLevy || emp.calculated?.deductions?.housingLevy || 0;

        return {
          count: acc.count + 1,
          gross: acc.gross + gross,
          paye: acc.paye + paye,
          nssf: acc.nssf + nssf,
          sha: acc.sha + sha,
          housingLevy: acc.housingLevy + housingLevy,
          totalDeductions: acc.totalDeductions + ded,
          netPay: acc.netPay + net,
        };
      },
      { count: 0, gross: 0, paye: 0, nssf: 0, sha: 0, housingLevy: 0, totalDeductions: 0, netPay: 0 }
    );
    setSummary(totals);
  };

  const handleProcess = async () => {
    setProcessing(true);
    try {
      const payload = {
        month,
        year,
        employees: getFilteredEmployees().map((emp) => {
          const edits = editedEmployees[emp.id || emp.employeeId] || {};
          return {
            employeeId: emp.id || emp.employeeId,
            overtimeHours: edits.overtimeHours ?? emp.overtimeHours ?? 0,
            leaveDays: edits.leaveDays ?? emp.leaveDays ?? 0,
          };
        }),
      };
      await api.payroll.runs.create(payload);
      toast.success('Payroll processed successfully!');
      router.push('/payroll');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to process payroll');
    } finally {
      setProcessing(false);
    }
  };

  const getFilteredEmployees = () => {
    if (!deptFilter) return employees;
    return employees.filter((emp) => {
      const deptId = emp.department?.id || emp.department?._id || emp.departmentId || emp.department;
      return deptId === deptFilter || emp.department?.name === deptFilter;
    });
  };

  const handleEditEmployee = (empId, field, value) => {
    setEditedEmployees((prev) => ({
      ...prev,
      [empId]: {
        ...prev[empId],
        [field]: value === '' ? '' : Number(value),
      },
    }));
  };

  const filteredEmployees = getFilteredEmployees();
  const monthName = month ? MONTHS[parseInt(month) - 1] : '';

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        {/* Back Button */}
        <button
          onClick={() => router.push('/payroll')}
          className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
        >
          <ArrowLeft size={16} />
          Back to Payroll
        </button>

        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Process Payroll</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Calculate salaries and generate payslips for {monthName} {year}
          </p>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center justify-between max-w-3xl">
          {STEPS.map((step, idx) => {
            const isActive = currentStep === step.id;
            const isCompleted = currentStep > step.id;
            const StepIcon = step.icon;
            return (
              <div key={step.id} className="flex items-center flex-1">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                      isCompleted
                        ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                        : isActive
                        ? 'bg-indigo-600 text-white'
                        : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-500'
                    }`}
                  >
                    {isCompleted ? <Check size={18} /> : <StepIcon size={18} />}
                  </div>
                  <span
                    className={`text-sm font-medium hidden sm:block ${
                      isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {step.title}
                  </span>
                </div>
                {idx < STEPS.length - 1 && (
                  <div className="flex-1 mx-3">
                    <div
                      className={`h-0.5 ${
                        isCompleted ? 'bg-green-300 dark:bg-green-700' : 'bg-gray-200 dark:bg-gray-700'
                      }`}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Step Content */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-6 min-h-[400px]">
          {/* Step 1: Select Period */}
          {currentStep === 1 && (
            <div className="max-w-md mx-auto space-y-6">
              <div className="text-center mb-6">
                <Calendar size={48} className="mx-auto text-indigo-600 dark:text-indigo-400 mb-3" />
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Select Payroll Period</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Choose the month and year for this payroll run
                </p>
              </div>
              <Select
                label="Month"
                options={monthOptions}
                placeholder="Select month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
              <Select
                label="Year"
                options={yearOptions}
                placeholder="Select year"
                value={year}
                onChange={(e) => setYear(e.target.value)}
              />
            </div>
          )}

          {/* Step 2: Preview Calculations */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Preview Calculations</h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Adjust overtime hours and leave days before processing
                  </p>
                </div>
                {departments.length > 0 && (
                  <div className="w-64">
                    <Select
                      options={[{ value: '', label: 'All Departments' }, ...deptOptions]}
                      value={deptFilter}
                      onChange={(e) => setDeptFilter(e.target.value)}
                      placeholder="All Departments"
                    />
                  </div>
                )}
              </div>

              {calculating ? (
                <div className="flex items-center justify-center py-16">
                  <div className="text-center">
                    <Loader2 size={32} className="animate-spin text-indigo-600 mx-auto mb-3" />
                    <p className="text-sm text-gray-500 dark:text-gray-400">Calculating payroll...</p>
                  </div>
                </div>
              ) : filteredEmployees.length === 0 ? (
                <div className="text-center py-16">
                  <AlertTriangle size={48} className="mx-auto text-amber-400 mb-3" />
                  <p className="text-gray-500 dark:text-gray-400">No employees found for this period</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700">
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Employee</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Department</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Basic Salary</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Gross Pay</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Overtime Hrs</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Leave Days</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Deductions</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Net Pay</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {filteredEmployees.map((emp) => {
                        const empId = emp.id || emp.employeeId;
                        const edits = editedEmployees[empId] || {};
                        return (
                          <tr key={empId} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                            <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                              {emp.firstName || emp.employee?.firstName || ''}{' '}
                              {emp.lastName || emp.employee?.lastName || ''}
                            </td>
                            <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                              {emp.department?.name || emp.departmentName || '—'}
                            </td>
                            <td className="px-4 py-3 text-right text-gray-900 dark:text-white">
                              {formatCurrency(emp.basicSalary || emp.salary)}
                            </td>
                            <td className="px-4 py-3 text-right font-medium text-gray-900 dark:text-white">
                              {formatCurrency(emp.grossPay || emp.calculated?.grossPay)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                className="w-20 text-right rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white px-2 py-1 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                value={edits.overtimeHours ?? emp.overtimeHours ?? 0}
                                onChange={(e) => handleEditEmployee(empId, 'overtimeHours', e.target.value)}
                              />
                            </td>
                            <td className="px-4 py-3 text-right">
                              <input
                                type="number"
                                min="0"
                                max="31"
                                className="w-20 text-right rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-white px-2 py-1 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                                value={edits.leaveDays ?? emp.leaveDays ?? 0}
                                onChange={(e) => handleEditEmployee(empId, 'leaveDays', e.target.value)}
                              />
                            </td>
                            <td className="px-4 py-3 text-right text-red-600 dark:text-red-400">
                              {formatCurrency(emp.totalDeductions || emp.calculated?.totalDeductions)}
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-green-600 dark:text-green-400">
                              {formatCurrency(emp.netPay || emp.calculated?.netPay)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Step 3: Review Summary */}
          {currentStep === 3 && summary && (
            <div className="space-y-6">
              <div className="text-center mb-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Review Summary</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {monthName} {year} - {summary.count} employees
                </p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 max-w-4xl mx-auto">
                <Card className="text-center">
                  <p className="text-3xl font-bold text-indigo-600 dark:text-indigo-400">{summary.count}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Employees</p>
                </Card>
                <Card className="text-center">
                  <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">{formatCurrency(summary.gross)}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Total Gross</p>
                </Card>
                <Card className="text-center">
                  <p className="text-3xl font-bold text-red-600 dark:text-red-400">{formatCurrency(summary.totalDeductions)}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Total Deductions</p>
                </Card>
                <Card className="text-center">
                  <p className="text-3xl font-bold text-green-600 dark:text-green-400">{formatCurrency(summary.netPay)}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Net Pay</p>
                </Card>
              </div>

              <div className="max-w-2xl mx-auto">
                <div className="bg-gray-50 dark:bg-gray-800/50 rounded-lg p-4">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Deduction Breakdown</h3>
                  <div className="space-y-2">
                    <SummaryRow label="PAYE" value={summary.paye} />
                    <SummaryRow label="NSSF" value={summary.nssf} />
                    <SummaryRow label="SHA" value={summary.sha} />
                    <SummaryRow label="Housing Levy" value={summary.housingLevy} />
                    <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                      <SummaryRow label="Total Deductions" value={summary.totalDeductions} bold />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Confirm */}
          {currentStep === 4 && (
            <div className="text-center space-y-6 max-w-lg mx-auto">
              <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} className="text-green-600 dark:text-green-400" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Ready to Process</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
                  You are about to process <strong>{summary?.count || filteredEmployees.length}</strong> employees
                  for <strong>{monthName} {year}</strong>.
                </p>
              </div>

              <div className="bg-amber-50 dark:bg-amber-900/20 rounded-lg p-4 text-left">
                <div className="flex items-start gap-3">
                  <AlertTriangle size={20} className="text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                  <div className="text-sm text-amber-800 dark:text-amber-300">
                    <p className="font-semibold mb-1">Please confirm:</p>
                    <ul className="list-disc list-inside space-y-1 text-amber-700 dark:text-amber-400">
                      <li>All employee data is accurate</li>
                      <li>Overtime and leave days are correct</li>
                      <li>This action will create a new payroll run</li>
                    </ul>
                  </div>
                </div>
              </div>

              {summary && (
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-lg font-bold text-blue-600 dark:text-blue-400">{formatCurrency(summary.gross)}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Total Gross</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-red-600 dark:text-red-400">{formatCurrency(summary.totalDeductions)}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Deductions</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-green-600 dark:text-green-400">{formatCurrency(summary.netPay)}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Net Pay</p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            icon={ArrowLeft}
            onClick={handleBack}
            disabled={currentStep === 1}
          >
            Back
          </Button>
          <div className="flex items-center gap-3">
            {currentStep === 4 ? (
              <Button
                variant="success"
                icon={processing ? Loader2 : Play}
                loading={processing}
                onClick={handleProcess}
                size="lg"
              >
                Confirm & Process
              </Button>
            ) : (
              <Button
                icon={ArrowRight}
                onClick={handleNext}
                disabled={(currentStep === 1 && (!month || !year)) || (currentStep === 2 && calculating)}
                loading={currentStep === 1 && calculating}
              >
                Next
              </Button>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

function SummaryRow({ label, value, bold = false }) {
  return (
    <div className="flex justify-between items-center">
      <span className={`text-sm ${bold ? 'font-bold text-gray-900 dark:text-white' : 'text-gray-600 dark:text-gray-400'}`}>
        {label}
      </span>
      <span className={`text-sm ${bold ? 'font-bold text-gray-900 dark:text-white' : 'text-gray-900 dark:text-white'}`}>
        {formatCurrency(value)}
      </span>
    </div>
  );
}
