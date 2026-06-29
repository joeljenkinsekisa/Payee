'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Users,
  UserCheck,
  UserX,
  UserPlus,
  Search,
  Plus,
  Upload,
  MoreHorizontal,
  Eye,
  Edit,
  Trash2,
  Briefcase,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import KPICard from '@/components/ui/KPICard';
import Button from '@/components/ui/Button';
import DataTable from '@/components/ui/DataTable';
import StatusBadge from '@/components/ui/StatusBadge';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Modal from '@/components/ui/Modal';
import FileUpload from '@/components/ui/FileUpload';
import EmptyState from '@/components/ui/EmptyState';
import Spinner from '@/components/ui/Spinner';
import api from '@/lib/api';
import { EMPLOYMENT_TYPES } from '@/lib/utils';

export default function EmployeesPage() {
  const router = useRouter();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [importModal, setImportModal] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [kpi, setKpi] = useState({ total: 0, active: 0, onLeave: 0, newThisMonth: 0 });

  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.employees.list();
      const data = res.data?.employees || res.data || [];
      setEmployees(Array.isArray(data) ? data : []);
      computeKpi(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error('Failed to load employees');
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const computeKpi = (list) => {
    const now = new Date();
    const thisMonth = now.getMonth();
    const thisYear = now.getFullYear();
    setKpi({
      total: list.length,
      active: list.filter((e) => e.status === 'active').length,
      onLeave: list.filter((e) => e.status === 'on_leave').length,
      newThisMonth: list.filter((e) => {
        const d = new Date(e.dateHired || e.createdAt);
        return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
      }).length,
    });
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.employees.delete(deleteTarget.id);
      toast.success('Employee deleted');
      setDeleteTarget(null);
      fetchEmployees();
    } catch {
      toast.error('Failed to delete employee');
    } finally {
      setDeleting(false);
    }
  };

  const handleImport = async () => {
    if (!importFile) return;
    setImporting(true);
    const formData = new FormData();
    formData.append('file', importFile);
    try {
      await api.employees.bulkImport(formData);
      toast.success('Employees imported successfully');
      setImportModal(false);
      setImportFile(null);
      fetchEmployees();
    } catch {
      toast.error('Failed to import employees');
    } finally {
      setImporting(false);
    }
  };

  const columns = [
    {
      key: 'employeeNumber',
      label: 'Employee No',
      sortable: true,
      render: (val) => <span className="font-medium text-gray-900 dark:text-white">{val || '—'}</span>,
    },
    {
      key: 'fullName',
      label: 'Name',
      sortable: true,
      render: (_, row) => (
        <span className="text-gray-900 dark:text-white">
          {row.firstName} {row.lastName}
        </span>
      ),
    },
    {
      key: 'department',
      label: 'Department',
      sortable: true,
      render: (val) => val?.name || val || '—',
    },
    {
      key: 'jobTitle',
      label: 'Job Title',
      sortable: true,
      render: (val) => val || '—',
    },
    {
      key: 'employmentType',
      label: 'Type',
      sortable: true,
      render: (val) => val || '—',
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
            onClick={(e) => { e.stopPropagation(); router.push(`/employees/${row.id}`); }}
            className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 dark:hover:text-indigo-400"
          >
            <Eye size={16} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); router.push(`/employees/${row.id}/edit`); }}
            className="p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 dark:hover:text-amber-400"
          >
            <Edit size={16} />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); setDeleteTarget(row); }}
            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 dark:hover:text-red-400"
          >
            <Trash2 size={16} />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Employees</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Manage your workforce
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              icon={Upload}
              onClick={() => setImportModal(true)}
            >
              Import
            </Button>
            <Button
              icon={Plus}
              onClick={() => router.push('/employees/new')}
            >
              Add Employee
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard title="Total Employees" value={kpi.total} icon={Users} />
          <KPICard title="Active" value={kpi.active} icon={UserCheck} />
          <KPICard title="On Leave" value={kpi.onLeave} icon={UserX} />
          <KPICard title="New This Month" value={kpi.newThisMonth} icon={Briefcase} />
        </div>

        {/* Employee Table */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Spinner size="lg" />
            </div>
          ) : employees.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No employees found"
              description="Get started by adding your first employee or importing from a spreadsheet."
              action={
                <div className="flex gap-3">
                  <Button variant="secondary" icon={Upload} onClick={() => setImportModal(true)}>
                    Import
                  </Button>
                  <Button icon={Plus} onClick={() => router.push('/employees/new')}>
                    Add Employee
                  </Button>
                </div>
              }
            />
          ) : (
            <div className="p-6">
              <DataTable
                columns={columns}
                data={employees}
                loading={loading}
                pageSize={10}
                searchPlaceholder="Search employees..."
                onRowClick={(row) => router.push(`/employees/${row.id}`)}
              />
            </div>
          )}
        </div>
      </div>

      {/* Import Modal */}
      <Modal
        isOpen={importModal}
        onClose={() => { setImportModal(false); setImportFile(null); }}
        title="Import Employees"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Upload an Excel (.xlsx) or CSV file with employee data.
          </p>
          <FileUpload
            accept=".xlsx,.xls,.csv"
            onChange={setImportFile}
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => { setImportModal(false); setImportFile(null); }}
              disabled={importing}
            >
              Cancel
            </Button>
            <Button
              icon={Upload}
              loading={importing}
              disabled={!importFile}
              onClick={handleImport}
            >
              Import
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Employee"
        message={`Are you sure you want to delete ${deleteTarget?.firstName || ''} ${deleteTarget?.lastName || ''}? This action cannot be undone.`}
        confirmText="Delete"
        loading={deleting}
      />
    </DashboardLayout>
  );
}
