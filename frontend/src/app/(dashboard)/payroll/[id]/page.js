'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Users,
  Wallet,
  FileText,
  Download,
  Printer,
  Play,
  BadgeCheck,
  Mail,
  Eye,
  Loader2,
  TrendingDown,
  Landmark,
  Shield,
  Building2,
  Receipt,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import DataTable from '@/components/ui/DataTable';
import Spinner from '@/components/ui/Spinner';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import api from '@/lib/api';
import { formatCurrency, MONTHS, downloadFile } from '@/lib/utils';

const STATUS_CONFIG = {
  draft: { label: 'Draft', className: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300' },
  processed: { label: 'Processed', className: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' },
  approved: { label: 'Approved', className: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' },
  paid: { label: 'Paid', className: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400' },
};

function StatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.draft;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.className}`}>
      {config.label}
    </span>
  );
}

export default function PayrollRunDetailPage() {
  const router = useRouter();
  const params = useParams();
  const runId = params.id;

  const [run, setRun] = useState(null);
  const [payslips, setPayslips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  const fetchRun = useCallback(async () => {
    setLoading(true);
    try {
      const [runRes, payslipRes] = await Promise.all([
        api.payroll.runs.get(runId),
        api.payroll.runs.payslips(runId),
      ]);
      setRun(runRes.data?.run || runRes.data);
      const plData = payslipRes.data?.payslips || payslipRes.data || [];
      setPayslips(Array.isArray(plData) ? plData : []);
    } catch {
      toast.error('Failed to load payroll run details');
    } finally {
      setLoading(false);
    }
  }, [runId]);

  useEffect(() => {
    fetchRun();
  }, [fetchRun]);

  const handleProcess = async () => {
    setActionLoading(true);
    try {
      await api.payroll.runs.process(runId);
      toast.success('Payroll run processed successfully');
      setConfirmAction(null);
      fetchRun();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to process payroll run');
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprove = async () => {
    setActionLoading(true);
    try {
      await api.payroll.runs.approve(runId);
      toast.success('Payroll run approved');
      setConfirmAction(null);
      fetchRun();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve payroll run');
    } finally {
      setActionLoading(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      const res = await api.payroll.runs.payslips(runId);
      const data = res.data?.payslips || res.data || [];

      if (!Array.isArray(data) || data.length === 0) {
        toast.error('No payslips to export');
        return;
      }

      const headers = [
        'Employee No', 'Name', 'Department', 'Basic Salary', 'Gross Pay',
        'PAYE', 'NSSF', 'SHA', 'Housing Levy', 'Other Deductions', 'Net Pay',
      ];
      const rows = data.map((p) => [
        p.employee?.employeeNumber || p.employeeNumber || '',
        `${p.employee?.firstName || p.firstName || ''} ${p.employee?.lastName || p.lastName || ''}`,
        p.employee?.department?.name || p.department || '',
        p.basicSalary || p.earnings?.basicSalary || 0,
        p.grossPay || 0,
        p.deductions?.paye || 0,
        p.deductions?.nssf || 0,
        p.deductions?.sha || 0,
        p.deductions?.housingLevy || 0,
        p.deductions?.other || 0,
        p.netPay || 0,
      ]);

      const csvContent = [headers, ...rows]
        .map((row) => row.map((cell) => `"${cell}"`).join(','))
        .join('\n');

      downloadFile(csvContent, `payroll-${run.month}-${run.year}.csv`);
      toast.success('Payroll exported successfully');
    } catch {
      toast.error('Failed to export payroll');
    }
  };

  const handlePrintPayslips = () => {
    window.print();
  };

  const handleEmailPayslip = async (payslipId) => {
    try {
      await api.payroll.payslips.email(payslipId);
      toast.success('Payslip emailed successfully');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to email payslip');
    }
  };

  const summary = payslips.reduce(
    (acc, p) => ({
      employees: acc.employees + 1,
      gross: acc.gross + (p.grossPay || 0),
      paye: acc.paye + (p.deductions?.paye || 0),
      nssf: acc.nssf + (p.deductions?.nssf || 0),
      sha: acc.sha + (p.deductions?.sha || 0),
      housingLevy: acc.housingLevy + (p.deductions?.housingLevy || 0),
      totalDeductions: acc.totalDeductions + (p.totalDeductions || 0),
      netPay: acc.netPay + (p.netPay || 0),
    }),
    { employees: 0, gross: 0, paye: 0, nssf: 0, sha: 0, housingLevy: 0, totalDeductions: 0, netPay: 0 }
  );

  const columns = [
    {
      key: 'name',
      label: 'Name',
      sortable: true,
      render: (_, row) => (
        <span className="font-medium text-gray-900 dark:text-white">
          {row.employee?.firstName || row.firstName || ''} {row.employee?.lastName || row.lastName || ''}
        </span>
      ),
    },
    {
      key: 'employeeNumber',
      label: 'Employee No',
      sortable: true,
      render: (_, row) => row.employee?.employeeNumber || row.employeeNumber || '—',
    },
    {
      key: 'department',
      label: 'Department',
      sortable: true,
      render: (_, row) => row.employee?.department?.name || row.department || '—',
    },
    {
      key: 'basicSalary',
      label: 'Basic Salary',
      sortable: true,
      render: (_, row) => formatCurrency(row.basicSalary || row.earnings?.basicSalary),
    },
    {
      key: 'grossPay',
      label: 'Gross Pay',
      sortable: true,
      render: (_, row) => <span className="font-medium text-gray-900 dark:text-white">{formatCurrency(row.grossPay)}</span>,
    },
    {
      key: 'paye',
      label: 'PAYE',
      sortable: true,
      render: (_, row) => <span className="text-red-600 dark:text-red-400">{formatCurrency(row.deductions?.paye)}</span>,
    },
    {
      key: 'nssf',
      label: 'NSSF',
      sortable: true,
      render: (_, row) => formatCurrency(row.deductions?.nssf),
    },
    {
      key: 'sha',
      label: 'SHA',
      sortable: true,
      render: (_, row) => formatCurrency(row.deductions?.sha),
    },
    {
      key: 'housingLevy',
      label: 'Housing Levy',
      sortable: true,
      render: (_, row) => formatCurrency(row.deductions?.housingLevy),
    },
    {
      key: 'otherDeductions',
      label: 'Other',
      sortable: true,
      render: (_, row) => formatCurrency(row.deductions?.other),
    },
    {
      key: 'netPay',
      label: 'Net Pay',
      sortable: true,
      render: (_, row) => <span className="font-semibold text-green-600 dark:text-green-400">{formatCurrency(row.netPay)}</span>,
    },
    {
      key: 'actions',
      label: '',
      render: (_, row) => (
        <div className="flex items-center gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); router.push(`/payroll/${runId}/payslip/${row.id}`); }}
            className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 dark:hover:text-indigo-400"
            title="View Payslip"
          >
            <Eye size={16} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); handleEmailPayslip(row.id); }}
            className="p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 dark:hover:text-amber-400"
            title="Email Payslip"
          >
            <Mail size={16} />
          </button>
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Loader2 size={32} className="animate-spin text-indigo-600" />
        </div>
      </DashboardLayout>
    );
  }

  if (!run) {
    return (
      <DashboardLayout>
        <div className="text-center py-16">
          <p className="text-gray-500 dark:text-gray-400">Payroll run not found</p>
          <Button variant="ghost" className="mt-4" onClick={() => router.push('/payroll')}>
            Back to Payroll
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const monthName = run.monthName || MONTHS[parseInt(run.month) - 1] || run.month;

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        {/* Back Button */}
        <button
          onClick={() => router.push('/payroll')}
          className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
        >
          <ArrowLeft size={16} />
          Back to Payroll Runs
        </button>

        {/* Run Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                {monthName} {run.year} Payroll
              </h1>
              <StatusBadge status={run.status} />
            </div>
            {run.description && (
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{run.description}</p>
            )}
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {run.status === 'draft' && (
              <Button variant="primary" icon={Play} onClick={() => setConfirmAction('process')}>
                Process All
              </Button>
            )}
            {run.status === 'processed' && (
              <Button variant="success" icon={BadgeCheck} onClick={() => setConfirmAction('approve')}>
                Approve
              </Button>
            )}
            <Button variant="secondary" icon={Download} onClick={handleExportExcel}>
              Export to Excel
            </Button>
            <Button variant="secondary" icon={Printer} onClick={handlePrintPayslips}>
              Print Payslips
            </Button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-4">
          <Card className="text-center">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-900/20 mx-auto mb-2">
              <Users size={20} className="text-indigo-600 dark:text-indigo-400" />
            </div>
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{summary.employees}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Total Employees</p>
          </Card>
          <Card className="text-center">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-900/20 mx-auto mb-2">
              <Wallet size={20} className="text-blue-600 dark:text-blue-400" />
            </div>
            <p className="text-lg font-bold text-gray-900 dark:text-white">{formatCurrency(summary.gross)}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Total Gross</p>
          </Card>
          <Card className="text-center">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-red-50 dark:bg-red-900/20 mx-auto mb-2">
              <FileText size={20} className="text-red-600 dark:text-red-400" />
            </div>
            <p className="text-lg font-bold text-red-600 dark:text-red-400">{formatCurrency(summary.paye)}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Total PAYE</p>
          </Card>
          <Card className="text-center">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-900/20 mx-auto mb-2">
              <Landmark size={20} className="text-amber-600 dark:text-amber-400" />
            </div>
            <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{formatCurrency(summary.nssf)}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Total NSSF</p>
          </Card>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-4">
          <Card className="text-center">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-pink-50 dark:bg-pink-900/20 mx-auto mb-2">
              <Shield size={20} className="text-pink-600 dark:text-pink-400" />
            </div>
            <p className="text-lg font-bold text-pink-600 dark:text-pink-400">{formatCurrency(summary.sha)}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Total SHA</p>
          </Card>
          <Card className="text-center">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-violet-50 dark:bg-violet-900/20 mx-auto mb-2">
              <Building2 size={20} className="text-violet-600 dark:text-violet-400" />
            </div>
            <p className="text-lg font-bold text-violet-600 dark:text-violet-400">{formatCurrency(summary.housingLevy)}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Housing Levy</p>
          </Card>
          <Card className="text-center">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-orange-50 dark:bg-orange-900/20 mx-auto mb-2">
              <TrendingDown size={20} className="text-orange-600 dark:text-orange-400" />
            </div>
            <p className="text-lg font-bold text-orange-600 dark:text-orange-400">{formatCurrency(summary.totalDeductions)}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Total Deductions</p>
          </Card>
          <Card className="text-center">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-green-50 dark:bg-green-900/20 mx-auto mb-2">
              <Receipt size={20} className="text-green-600 dark:text-green-400" />
            </div>
            <p className="text-lg font-bold text-green-600 dark:text-green-400">{formatCurrency(summary.netPay)}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">Total Net Pay</p>
          </Card>
        </div>

        {/* Employee Payslips Table */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden print:shadow-none print:border-0">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 print:hidden">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Employee Payslips</h3>
          </div>
          <div className="p-6 print:p-0">
            <DataTable
              columns={columns}
              data={payslips}
              loading={loading}
              pageSize={15}
              searchPlaceholder="Search employees..."
              onRowClick={(row) => router.push(`/payroll/${runId}/payslip/${row.id}`)}
            />
          </div>
        </div>
      </div>

      {/* Confirm Action Dialog */}
      <ConfirmDialog
        isOpen={!!confirmAction}
        onClose={() => setConfirmAction(null)}
        onConfirm={confirmAction === 'process' ? handleProcess : handleApprove}
        title={confirmAction === 'process' ? 'Process Payroll Run' : 'Approve Payroll Run'}
        message={
          confirmAction === 'process'
            ? `This will calculate all deductions and generate payslips for ${summary.employees} employees. Are you sure?`
            : `This will approve the payroll run and mark it ready for payment. Are you sure?`
        }
        confirmText={confirmAction === 'process' ? 'Process' : 'Approve'}
        variant={confirmAction === 'process' ? 'primary' : 'success'}
        loading={actionLoading}
      />
    </DashboardLayout>
  );
}
