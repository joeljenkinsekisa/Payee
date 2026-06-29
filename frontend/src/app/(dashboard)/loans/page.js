'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Landmark,
  Plus,
  Check,
  X,
  Clock,
  Filter,
  CreditCard,
  Calendar,
  Eye,
  DollarSign,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import KPICard from '@/components/ui/KPICard';
import Button from '@/components/ui/Button';
import DataTable from '@/components/ui/DataTable';
import StatusBadge from '@/components/ui/StatusBadge';
import Modal from '@/components/ui/Modal';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Spinner from '@/components/ui/Spinner';
import EmptyState from '@/components/ui/EmptyState';
import api from '@/lib/api';
import { formatCurrency, formatDate } from '@/lib/utils';

const TABS = [
  { id: 'active', label: 'Active Loans', icon: Landmark },
  { id: 'requests', label: 'Loan Requests', icon: Clock },
  { id: 'schedule', label: 'Repayment Schedule', icon: Calendar },
];

const LOAN_TYPES = [
  { value: 'staff_advance', label: 'Staff Advance' },
  { value: 'emergency_loan', label: 'Emergency Loan' },
  { value: 'development_loan', label: 'Development Loan' },
  { value: 'sacco', label: 'SACCO' },
  { value: 'education_loan', label: 'Education Loan' },
];

const REQUEST_FILTERS = ['All', 'Pending', 'Approved', 'Rejected', 'Completed'];

export default function LoansPage() {
  const [activeTab, setActiveTab] = useState('active');
  const [loading, setLoading] = useState(true);

  // Active Loans state
  const [activeLoans, setActiveLoans] = useState([]);
  const [paymentModal, setPaymentModal] = useState(null);
  const [paymentForm, setPaymentForm] = useState({ amount: '', date: '', reference: '' });
  const [paymentSaving, setPaymentSaving] = useState(false);

  // Loan Requests state
  const [loanRequests, setLoanRequests] = useState([]);
  const [requestFilter, setRequestFilter] = useState('All');
  const [addLoanModal, setAddLoanModal] = useState(false);
  const [addLoanForm, setAddLoanForm] = useState({
    employeeId: '',
    type: '',
    amount: '',
    purpose: '',
    monthlyDeduction: '',
  });
  const [addLoanSaving, setAddLoanSaving] = useState(false);
  const [approveModal, setApproveModal] = useState(null);
  const [approveForm, setApproveForm] = useState({
    approvedAmount: '',
    monthlyDeduction: '',
    startDate: '',
    numberOfMonths: '',
  });
  const [approveSaving, setApproveSaving] = useState(false);

  // Repayment Schedule state
  const [scheduleLoanId, setScheduleLoanId] = useState('');
  const [schedule, setSchedule] = useState([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [employees, setEmployees] = useState([]);

  // KPI
  const [kpi, setKpi] = useState({ active: 0, pending: 0, totalOutstanding: 0, totalRepaid: 0 });

  const fetchActiveLoans = useCallback(async () => {
    try {
      const res = await api.loans.list({ status: 'active' });
      const data = res.data?.loans || res.data || [];
      setActiveLoans(Array.isArray(data) ? data : []);
    } catch {
      setActiveLoans([]);
    }
  }, []);

  const fetchLoanRequests = useCallback(async () => {
    try {
      const res = await api.loans.list();
      const data = res.data?.loans || res.data || [];
      setLoanRequests(Array.isArray(data) ? data : []);
    } catch {
      setLoanRequests([]);
    }
  }, []);

  const fetchEmployees = useCallback(async () => {
    try {
      const res = await api.employees.list();
      const data = res.data?.employees || res.data || [];
      setEmployees(Array.isArray(data) ? data : []);
    } catch {
      setEmployees([]);
    }
  }, []);

  useEffect(() => {
    async function init() {
      setLoading(true);
      await Promise.all([fetchActiveLoans(), fetchLoanRequests(), fetchEmployees()]);
      setLoading(false);
    }
    init();
  }, [fetchActiveLoans, fetchLoanRequests, fetchEmployees]);

  useEffect(() => {
    setKpi({
      active: activeLoans.length,
      pending: loanRequests.filter((r) => r.status === 'pending').length,
      totalOutstanding: activeLoans.reduce((sum, l) => sum + (Number(l.outstandingBalance) || Number(l.amount) || 0), 0),
      totalRepaid: activeLoans.reduce((sum, l) => {
        const total = Number(l.amount) || 0;
        const outstanding = Number(l.outstandingBalance) || total;
        return sum + (total - outstanding);
      }, 0),
    });
  }, [activeLoans, loanRequests]);

  // Record Payment
  const handleRecordPayment = async () => {
    if (!paymentModal || !paymentForm.amount || !paymentForm.date) {
      toast.error('Amount and date are required');
      return;
    }
    setPaymentSaving(true);
    try {
      await api.loans.payment(paymentModal.id, {
        amount: Number(paymentForm.amount),
        date: paymentForm.date,
        reference: paymentForm.reference,
      });
      toast.success('Payment recorded successfully');
      setPaymentModal(null);
      setPaymentForm({ amount: '', date: '', reference: '' });
      fetchActiveLoans();
    } catch {
      toast.error('Failed to record payment');
    } finally {
      setPaymentSaving(false);
    }
  };

  // View Schedule
  const handleViewSchedule = async (loanId) => {
    setScheduleLoanId(loanId);
    setScheduleLoading(true);
    try {
      const res = await api.loans.schedule(loanId);
      const data = res.data?.schedule || res.data || [];
      setSchedule(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to load repayment schedule');
      setSchedule([]);
    } finally {
      setScheduleLoading(false);
    }
  };

  // Add Loan Request
  const handleAddLoan = async () => {
    if (!addLoanForm.employeeId || !addLoanForm.type || !addLoanForm.amount) {
      toast.error('Employee, type, and amount are required');
      return;
    }
    setAddLoanSaving(true);
    try {
      await api.loans.create({
        ...addLoanForm,
        amount: Number(addLoanForm.amount),
        monthlyDeduction: Number(addLoanForm.monthlyDeduction) || 0,
      });
      toast.success('Loan request created');
      setAddLoanModal(false);
      setAddLoanForm({ employeeId: '', type: '', amount: '', purpose: '', monthlyDeduction: '' });
      fetchLoanRequests();
    } catch {
      toast.error('Failed to create loan request');
    } finally {
      setAddLoanSaving(false);
    }
  };

  // Approve Loan
  const handleApproveLoan = async () => {
    if (!approveModal) return;
    if (!approveForm.approvedAmount || !approveForm.monthlyDeduction || !approveForm.startDate) {
      toast.error('Please fill in all required fields');
      return;
    }
    setApproveSaving(true);
    try {
      await api.loans.approve(approveModal.id, {
        approvedAmount: Number(approveForm.approvedAmount),
        monthlyDeduction: Number(approveForm.monthlyDeduction),
        startDate: approveForm.startDate,
        numberOfMonths: Number(approveForm.numberOfMonths) || 12,
      });
      toast.success('Loan approved');
      setApproveModal(null);
      setApproveForm({ approvedAmount: '', monthlyDeduction: '', startDate: '', numberOfMonths: '' });
      fetchLoanRequests();
      fetchActiveLoans();
    } catch {
      toast.error('Failed to approve loan');
    } finally {
      setApproveSaving(false);
    }
  };

  // Reject Loan
  const handleRejectLoan = async (loan) => {
    try {
      await api.loans.reject(loan.id);
      toast.success('Loan rejected');
      fetchLoanRequests();
    } catch {
      toast.error('Failed to reject loan');
    }
  };

  const filteredRequests = requestFilter === 'All'
    ? loanRequests
    : loanRequests.filter((r) => r.status === requestFilter.toLowerCase());

  const activeLoanColumns = [
    {
      key: 'employee',
      label: 'Employee',
      sortable: true,
      render: (_, row) => (
        <span className="text-gray-900 dark:text-white font-medium">
          {row.employee ? `${row.employee.firstName || ''} ${row.employee.lastName || ''}` : row.employeeName || '—'}
        </span>
      ),
    },
    {
      key: 'loanType',
      label: 'Loan Type',
      sortable: true,
      render: (val) => {
        const typeName = LOAN_TYPES.find((t) => t.value === val)?.label || val;
        return typeName || '—';
      },
    },
    {
      key: 'amount',
      label: 'Amount',
      sortable: true,
      render: (val) => formatCurrency(val),
    },
    {
      key: 'monthlyDeduction',
      label: 'Monthly Deduction',
      sortable: true,
      render: (val) => formatCurrency(val),
    },
    {
      key: 'outstandingBalance',
      label: 'Outstanding',
      sortable: true,
      render: (val, row) => formatCurrency(val || row.amount),
    },
    {
      key: 'startDate',
      label: 'Start Date',
      sortable: true,
      render: (val) => formatDate(val),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (val) => <StatusBadge status={val || 'active'} />,
    },
    {
      key: 'actions',
      label: '',
      render: (_, row) => (
        <div className="flex items-center gap-1">
          <button
            onClick={() => setPaymentModal(row)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 dark:hover:text-green-400"
            title="Record Payment"
          >
            <DollarSign size={16} />
          </button>
          <button
            onClick={() => {
              handleViewSchedule(row.id);
              setActiveTab('schedule');
            }}
            className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 dark:hover:text-indigo-400"
            title="View Schedule"
          >
            <Eye size={16} />
          </button>
        </div>
      ),
    },
  ];

  const requestColumns = [
    {
      key: 'employee',
      label: 'Employee',
      sortable: true,
      render: (_, row) => (
        <span className="text-gray-900 dark:text-white font-medium">
          {row.employee ? `${row.employee.firstName || ''} ${row.employee.lastName || ''}` : row.employeeName || '—'}
        </span>
      ),
    },
    {
      key: 'loanType',
      label: 'Loan Type',
      sortable: true,
      render: (val) => {
        const typeName = LOAN_TYPES.find((t) => t.value === val)?.label || val;
        return typeName || '—';
      },
    },
    {
      key: 'amount',
      label: 'Amount',
      sortable: true,
      render: (val) => formatCurrency(val),
    },
    {
      key: 'monthlyDeduction',
      label: 'Monthly Deduction',
      sortable: true,
      render: (val) => formatCurrency(val),
    },
    {
      key: 'purpose',
      label: 'Purpose',
      sortable: true,
      render: (val) => (
        <span className="text-gray-600 dark:text-gray-400 truncate max-w-[200px] block">{val || '—'}</span>
      ),
    },
    {
      key: 'requestDate',
      label: 'Request Date',
      sortable: true,
      render: (val) => formatDate(val || val?.createdAt),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (val) => <StatusBadge status={val || 'pending'} />,
    },
    {
      key: 'actions',
      label: '',
      render: (_, row) =>
        row.status === 'pending' ? (
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                setApproveModal(row);
                setApproveForm({
                  approvedAmount: row.amount || '',
                  monthlyDeduction: row.monthlyDeduction || '',
                  startDate: '',
                  numberOfMonths: '',
                });
              }}
              className="p-1.5 rounded-lg text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 dark:hover:text-green-400"
              title="Approve"
            >
              <Check size={16} />
            </button>
            <button
              onClick={() => handleRejectLoan(row)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 dark:hover:text-red-400"
              title="Reject"
            >
              <X size={16} />
            </button>
          </div>
        ) : null,
    },
  ];

  // Calculate schedule progress for selected loan
  const selectedLoan = activeLoans.find((l) => l.id === scheduleLoanId) || loanRequests.find((l) => l.id === scheduleLoanId);
  const totalSchedulePayments = schedule.reduce((sum, s) => sum + (Number(s.principal) || 0), 0);
  const scheduleProgress = selectedLoan
    ? Math.min(100, (totalSchedulePayments / (Number(selectedLoan.amount) || 1)) * 100)
    : 0;

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Loan Management</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Manage employee loans, requests, and repayment schedules
            </p>
          </div>
          {activeTab === 'requests' && (
            <Button icon={Plus} onClick={() => setAddLoanModal(true)}>
              Add Loan Request
            </Button>
          )}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard title="Active Loans" value={kpi.active} icon={Landmark} />
          <KPICard title="Pending Requests" value={kpi.pending} icon={Clock} />
          <KPICard title="Outstanding Balance" value={formatCurrency(kpi.totalOutstanding)} icon={DollarSign} />
          <KPICard title="Total Repaid" value={formatCurrency(kpi.totalRepaid)} icon={CreditCard} />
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
            {loading ? (
              <div className="flex items-center justify-center py-16">
                <Spinner size="lg" />
              </div>
            ) : (
              <>
                {/* Active Loans Tab */}
                {activeTab === 'active' && (
                  <div className="space-y-4">
                    {activeLoans.length === 0 ? (
                      <EmptyState
                        icon={Landmark}
                        title="No active loans"
                        description="Active loans will appear here once approved."
                      />
                    ) : (
                      <DataTable
                        columns={activeLoanColumns}
                        data={activeLoans}
                        pageSize={10}
                        searchPlaceholder="Search active loans..."
                      />
                    )}
                  </div>
                )}

                {/* Loan Requests Tab */}
                {activeTab === 'requests' && (
                  <div className="space-y-4">
                    {/* Filter */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <Filter size={16} className="text-gray-400 dark:text-gray-500" />
                      {REQUEST_FILTERS.map((f) => (
                        <button
                          key={f}
                          onClick={() => setRequestFilter(f)}
                          className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                            requestFilter === f
                              ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>

                    {filteredRequests.length === 0 ? (
                      <EmptyState
                        icon={Clock}
                        title="No loan requests"
                        description="No loan requests found for the selected filter."
                      />
                    ) : (
                      <DataTable
                        columns={requestColumns}
                        data={filteredRequests}
                        pageSize={10}
                        searchPlaceholder="Search loan requests..."
                      />
                    )}
                  </div>
                )}

                {/* Repayment Schedule Tab */}
                {activeTab === 'schedule' && (
                  <div className="space-y-6">
                    {/* Loan selector */}
                    <div className="max-w-md">
                      <Select
                        label="Select Loan"
                        value={scheduleLoanId}
                        onChange={(e) => {
                          setScheduleLoanId(e.target.value);
                          if (e.target.value) handleViewSchedule(e.target.value);
                          else setSchedule([]);
                        }}
                        options={[...activeLoans, ...loanRequests.filter((r) => r.status !== 'rejected')]
                          .map((l) => ({
                            value: l.id,
                            label: `${l.employee ? `${l.employee.firstName || ''} ${l.employee.lastName || ''}` : l.employeeName || 'Unknown'} - ${LOAN_TYPES.find((t) => t.value === l.loanType)?.label || l.loanType || 'Loan'}`,
                          }))}
                        placeholder="Select a loan to view schedule"
                      />
                    </div>

                    {scheduleLoading ? (
                      <div className="flex items-center justify-center py-16">
                        <Spinner size="lg" />
                      </div>
                    ) : schedule.length > 0 ? (
                      <>
                        {/* Progress bar */}
                        {selectedLoan && (
                          <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-5">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                Repayment Progress
                              </span>
                              <span className="text-sm text-gray-500 dark:text-gray-400">
                                {formatCurrency(totalSchedulePayments)} of {formatCurrency(selectedLoan.amount)}
                              </span>
                            </div>
                            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                              <div
                                className="bg-green-600 dark:bg-green-400 h-3 rounded-full transition-all"
                                style={{ width: `${scheduleProgress}%` }}
                              />
                            </div>
                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 text-right">
                              {scheduleProgress.toFixed(1)}% repaid
                            </p>
                          </div>
                        )}

                        {/* Schedule table */}
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-gray-200 dark:border-gray-700">
                                <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Month</th>
                                <th className="text-right py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Opening Balance</th>
                                <th className="text-right py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Deduction</th>
                                <th className="text-right py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Interest</th>
                                <th className="text-right py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Principal</th>
                                <th className="text-right py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Closing Balance</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                              {schedule.map((row, i) => (
                                <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                  <td className="py-3 px-4 text-gray-900 dark:text-white font-medium">
                                    {row.month || `Month ${i + 1}`}
                                  </td>
                                  <td className="py-3 px-4 text-right text-gray-700 dark:text-gray-300">
                                    {formatCurrency(row.openingBalance)}
                                  </td>
                                  <td className="py-3 px-4 text-right text-gray-900 dark:text-white font-medium">
                                    {formatCurrency(row.deduction || row.amount)}
                                  </td>
                                  <td className="py-3 px-4 text-right text-red-600 dark:text-red-400">
                                    {formatCurrency(row.interest)}
                                  </td>
                                  <td className="py-3 px-4 text-right text-green-600 dark:text-green-400">
                                    {formatCurrency(row.principal)}
                                  </td>
                                  <td className="py-3 px-4 text-right text-gray-900 dark:text-white font-medium">
                                    {formatCurrency(row.closingBalance)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </>
                    ) : scheduleLoanId ? (
                      <EmptyState
                        icon={Calendar}
                        title="No schedule data"
                        description="Repayment schedule is not available for this loan."
                      />
                    ) : (
                      <EmptyState
                        icon={Calendar}
                        title="Select a loan"
                        description="Choose a loan from the dropdown above to view its repayment schedule."
                      />
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      <Modal
        isOpen={!!paymentModal}
        onClose={() => { setPaymentModal(null); setPaymentForm({ amount: '', date: '', reference: '' }); }}
        title="Record Payment"
        size="md"
      >
        <div className="space-y-4">
          {paymentModal && (
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 space-y-2">
              <p className="text-sm text-gray-700 dark:text-gray-300">
                <span className="font-medium">Employee:</span>{' '}
                {paymentModal.employee
                  ? `${paymentModal.employee.firstName || ''} ${paymentModal.employee.lastName || ''}`
                  : paymentModal.employeeName || '—'}
              </p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                <span className="font-medium">Loan Type:</span>{' '}
                {LOAN_TYPES.find((t) => t.value === paymentModal.loanType)?.label || paymentModal.loanType || '—'}
              </p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                <span className="font-medium">Outstanding:</span>{' '}
                {formatCurrency(paymentModal.outstandingBalance || paymentModal.amount)}
              </p>
            </div>
          )}
          <Input
            label="Payment Amount (KES)"
            type="number"
            min="0"
            value={paymentForm.amount}
            onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
            placeholder="0.00"
          />
          <Input
            label="Payment Date"
            type="date"
            value={paymentForm.date}
            onChange={(e) => setPaymentForm({ ...paymentForm, date: e.target.value })}
          />
          <Input
            label="Reference Number"
            value={paymentForm.reference}
            onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })}
            placeholder="e.g. PAY-001"
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => { setPaymentModal(null); setPaymentForm({ amount: '', date: '', reference: '' }); }}
              disabled={paymentSaving}
            >
              Cancel
            </Button>
            <Button
              icon={DollarSign}
              loading={paymentSaving}
              onClick={handleRecordPayment}
            >
              Record Payment
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add Loan Request Modal */}
      <Modal
        isOpen={addLoanModal}
        onClose={() => setAddLoanModal(false)}
        title="Add Loan Request"
        size="md"
      >
        <div className="space-y-4">
          <Select
            label="Employee"
            value={addLoanForm.employeeId}
            onChange={(e) => setAddLoanForm({ ...addLoanForm, employeeId: e.target.value })}
            options={employees.map((emp) => ({
              value: emp.id,
              label: `${emp.firstName} ${emp.lastName}`,
            }))}
            placeholder="Select employee"
          />
          <Select
            label="Loan Type"
            value={addLoanForm.type}
            onChange={(e) => setAddLoanForm({ ...addLoanForm, type: e.target.value })}
            options={LOAN_TYPES}
            placeholder="Select loan type"
          />
          <Input
            label="Loan Amount (KES)"
            type="number"
            min="0"
            value={addLoanForm.amount}
            onChange={(e) => setAddLoanForm({ ...addLoanForm, amount: e.target.value })}
            placeholder="0.00"
          />
          <Input
            label="Requested Monthly Deduction (KES)"
            type="number"
            min="0"
            value={addLoanForm.monthlyDeduction}
            onChange={(e) => setAddLoanForm({ ...addLoanForm, monthlyDeduction: e.target.value })}
            placeholder="0.00"
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Purpose
            </label>
            <textarea
              value={addLoanForm.purpose}
              onChange={(e) => setAddLoanForm({ ...addLoanForm, purpose: e.target.value })}
              rows={3}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3.5 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent dark:focus:ring-indigo-400"
              placeholder="Purpose of the loan..."
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setAddLoanModal(false)} disabled={addLoanSaving}>
              Cancel
            </Button>
            <Button icon={Plus} loading={addLoanSaving} onClick={handleAddLoan}>
              Submit Request
            </Button>
          </div>
        </div>
      </Modal>

      {/* Approve Loan Modal */}
      <Modal
        isOpen={!!approveModal}
        onClose={() => setApproveModal(null)}
        title="Approve Loan Request"
        size="md"
      >
        <div className="space-y-4">
          {approveModal && (
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 space-y-2">
              <p className="text-sm text-gray-700 dark:text-gray-300">
                <span className="font-medium">Employee:</span>{' '}
                {approveModal.employee
                  ? `${approveModal.employee.firstName || ''} ${approveModal.employee.lastName || ''}`
                  : approveModal.employeeName || '—'}
              </p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                <span className="font-medium">Loan Type:</span>{' '}
                {LOAN_TYPES.find((t) => t.value === approveModal.loanType)?.label || approveModal.loanType || '—'}
              </p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                <span className="font-medium">Requested Amount:</span> {formatCurrency(approveModal.amount)}
              </p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                <span className="font-medium">Purpose:</span> {approveModal.purpose || '—'}
              </p>
            </div>
          )}
          <Input
            label="Approved Amount (KES)"
            type="number"
            min="0"
            value={approveForm.approvedAmount}
            onChange={(e) => setApproveForm({ ...approveForm, approvedAmount: e.target.value })}
          />
          <Input
            label="Monthly Deduction (KES)"
            type="number"
            min="0"
            value={approveForm.monthlyDeduction}
            onChange={(e) => setApproveForm({ ...approveForm, monthlyDeduction: e.target.value })}
          />
          <Input
            label="Start Date"
            type="date"
            value={approveForm.startDate}
            onChange={(e) => setApproveForm({ ...approveForm, startDate: e.target.value })}
          />
          <Input
            label="Number of Months"
            type="number"
            min="1"
            value={approveForm.numberOfMonths}
            onChange={(e) => setApproveForm({ ...approveForm, numberOfMonths: e.target.value })}
            placeholder="e.g. 12"
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setApproveModal(null)} disabled={approveSaving}>
              Cancel
            </Button>
            <Button
              variant="success"
              icon={Check}
              loading={approveSaving}
              onClick={handleApproveLoan}
            >
              Approve Loan
            </Button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
