'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Wallet,
  Plus,
  Clock,
  CheckCircle2,
  FileCheck,
  Eye,
  Play,
  BadgeCheck,
  Calendar,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import KPICard from '@/components/ui/KPICard';
import Button from '@/components/ui/Button';
import DataTable from '@/components/ui/DataTable';
import Modal from '@/components/ui/Modal';
import Select from '@/components/ui/Select';
import Input from '@/components/ui/Input';
import EmptyState from '@/components/ui/EmptyState';
import Spinner from '@/components/ui/Spinner';
import api from '@/lib/api';
import { formatCurrency, MONTHS } from '@/lib/utils';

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

export default function PayrollPage() {
  const router = useRouter();
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [createModal, setCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState('');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [description, setDescription] = useState('');
  const [kpi, setKpi] = useState({ total: 0, pending: 0, processed: 0, approved: 0 });

  const monthOptions = MONTHS.map((m, i) => ({ value: (i + 1).toString(), label: m }));

  const yearOptions = [];
  const currentYear = new Date().getFullYear();
  for (let y = currentYear; y >= currentYear - 3; y--) {
    yearOptions.push({ value: y.toString(), label: y.toString() });
  }

  const fetchRuns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.payroll.runs.list();
      const data = res.data?.runs || res.data || [];
      const list = Array.isArray(data) ? data : [];
      setRuns(list);
      computeKpi(list);
    } catch {
      toast.error('Failed to load payroll runs');
      setRuns([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRuns();
  }, [fetchRuns]);

  const computeKpi = (list) => {
    setKpi({
      total: list.length,
      pending: list.filter((r) => r.status === 'draft').length,
      processed: list.filter((r) => r.status === 'processed').length,
      approved: list.filter((r) => r.status === 'approved' || r.status === 'paid').length,
    });
  };

  const handleCreate = async () => {
    if (!selectedMonth || !selectedYear) {
      toast.error('Please select month and year');
      return;
    }
    setCreating(true);
    try {
      await api.payroll.runs.create({
        month: selectedMonth,
        year: selectedYear,
        description: description || `${MONTHS[parseInt(selectedMonth) - 1]} ${selectedYear} Payroll`,
      });
      toast.success('Payroll run created');
      setCreateModal(false);
      setSelectedMonth('');
      setSelectedYear(new Date().getFullYear().toString());
      setDescription('');
      fetchRuns();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create payroll run');
    } finally {
      setCreating(false);
    }
  };

  const columns = [
    {
      key: 'month',
      label: 'Month/Year',
      sortable: true,
      render: (_, row) => (
        <div className="flex items-center gap-2">
          <Calendar size={16} className="text-gray-400" />
          <span className="font-medium text-gray-900 dark:text-white">
            {row.monthName || MONTHS[parseInt(row.month) - 1] || row.month} {row.year}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (val) => <StatusBadge status={val} />,
    },
    {
      key: 'employeeCount',
      label: 'Employees',
      sortable: true,
      render: (val, row) => (
        <span className="text-gray-900 dark:text-white">{val || row?.payslips?.length || 0}</span>
      ),
    },
    {
      key: 'grossPay',
      label: 'Gross Pay',
      sortable: true,
      render: (val) => (
        <span className="font-medium text-gray-900 dark:text-white">{formatCurrency(val)}</span>
      ),
    },
    {
      key: 'totalDeductions',
      label: 'Total Deductions',
      sortable: true,
      render: (val) => (
        <span className="text-red-600 dark:text-red-400">{formatCurrency(val)}</span>
      ),
    },
    {
      key: 'netPay',
      label: 'Net Pay',
      sortable: true,
      render: (val) => (
        <span className="font-semibold text-green-600 dark:text-green-400">{formatCurrency(val)}</span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (_, row) => (
        <div className="flex items-center gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); router.push(`/payroll/${row.id}`); }}
            className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 dark:hover:text-indigo-400"
            title="View Details"
          >
            <Eye size={16} />
          </button>
          {row.status === 'draft' && (
            <button
              onClick={(e) => { e.stopPropagation(); handleProcessRun(row.id); }}
              className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 dark:hover:text-blue-400"
              title="Process"
            >
              <Play size={16} />
            </button>
          )}
          {row.status === 'processed' && (
            <button
              onClick={(e) => { e.stopPropagation(); handleApproveRun(row.id); }}
              className="p-1.5 rounded-lg text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 dark:hover:text-green-400"
              title="Approve"
            >
              <BadgeCheck size={16} />
            </button>
          )}
        </div>
      ),
    },
  ];

  const handleProcessRun = async (id) => {
    try {
      await api.payroll.runs.process(id);
      toast.success('Payroll run processed successfully');
      fetchRuns();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to process payroll run');
    }
  };

  const handleApproveRun = async (id) => {
    try {
      await api.payroll.runs.approve(id);
      toast.success('Payroll run approved');
      fetchRuns();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve payroll run');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Payroll Runs</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Manage payroll runs and process payments
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="secondary" icon={Play} onClick={() => router.push('/payroll/process')}>
              Process Payroll
            </Button>
            <Button icon={Plus} onClick={() => setCreateModal(true)}>
              New Payroll Run
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard title="Total Runs" value={kpi.total} icon={Wallet} />
          <KPICard title="Pending" value={kpi.pending} icon={Clock} />
          <KPICard title="Processed" value={kpi.processed} icon={FileCheck} />
          <KPICard title="Approved" value={kpi.approved} icon={CheckCircle2} />
        </div>

        {/* Payroll Runs Table */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Spinner size="lg" />
            </div>
          ) : runs.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No payroll runs"
              description="Create your first payroll run to get started."
              action={
                <Button icon={Plus} onClick={() => setCreateModal(true)}>
                  New Payroll Run
                </Button>
              }
            />
          ) : (
            <div className="p-6">
              <DataTable
                columns={columns}
                data={runs}
                loading={loading}
                pageSize={10}
                searchPlaceholder="Search payroll runs..."
                onRowClick={(row) => router.push(`/payroll/${row.id}`)}
              />
            </div>
          )}
        </div>
      </div>

      {/* Create Payroll Run Modal */}
      <Modal
        isOpen={createModal}
        onClose={() => { setCreateModal(false); setSelectedMonth(''); setDescription(''); }}
        title="New Payroll Run"
        size="md"
      >
        <div className="space-y-4">
          <Select
            label="Month"
            options={monthOptions}
            placeholder="Select month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
          />
          <Select
            label="Year"
            options={yearOptions}
            placeholder="Select year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
          />
          <Input
            label="Description (optional)"
            placeholder="e.g. June 2026 Monthly Payroll"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <Button
              variant="ghost"
              onClick={() => { setCreateModal(false); setSelectedMonth(''); setDescription(''); }}
              disabled={creating}
            >
              Cancel
            </Button>
            <Button
              icon={Plus}
              loading={creating}
              disabled={!selectedMonth || !selectedYear}
              onClick={handleCreate}
            >
              Create Run
            </Button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
