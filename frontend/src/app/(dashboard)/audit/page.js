'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  Search,
  Download,
  ChevronDown,
  ChevronUp,
  Filter,
  Calendar,
  User,
  Activity,
  FileText,
  RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Pagination from '@/components/ui/Pagination';
import Spinner from '@/components/ui/Spinner';
import EmptyState from '@/components/ui/EmptyState';
import { formatDateTime, downloadFile } from '@/lib/utils';
import api from '@/lib/api';

const ACTION_TYPES = [
  { value: '', label: 'All Actions' },
  { value: 'CREATE', label: 'Create' },
  { value: 'UPDATE', label: 'Update' },
  { value: 'DELETE', label: 'Delete' },
  { value: 'LOGIN', label: 'Login' },
  { value: 'EXPORT', label: 'Export' },
];

const RESOURCE_TYPES = [
  { value: '', label: 'All Resources' },
  { value: 'employee', label: 'Employee' },
  { value: 'payroll', label: 'Payroll' },
  { value: 'leave', label: 'Leave' },
  { value: 'settings', label: 'Settings' },
  { value: 'benefits', label: 'Benefits' },
  { value: 'loans', label: 'Loans' },
  { value: 'departments', label: 'Departments' },
];

const ACTION_COLORS = {
  CREATE: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  UPDATE: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
  DELETE: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  LOGIN: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
  EXPORT: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
};

export default function AuditPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [expandedRow, setExpandedRow] = useState(null);

  const [filters, setFilters] = useState({
    search: '',
    actionType: '',
    resourceType: '',
    dateFrom: '',
    dateTo: '',
    user: '',
  });

  const fetchLogs = useCallback(async (p = 1) => {
    setLoading(true);
    try {
      const params = { page: p, limit: 15 };
      if (filters.search) params.search = filters.search;
      if (filters.actionType) params.action = filters.actionType;
      if (filters.resourceType) params.resourceType = filters.resourceType;
      if (filters.dateFrom) params.dateFrom = filters.dateFrom;
      if (filters.dateTo) params.dateTo = filters.dateTo;
      if (filters.user) params.user = filters.user;

      const res = await api.audit.list(params);
      const data = res.data || {};
      setLogs(data.logs || data.auditLogs || data || []);
      setTotalPages(data.totalPages || Math.ceil((data.total || 0) / 15) || 1);
    } catch {
      toast.error('Failed to load audit logs');
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchLogs(1);
    setPage(1);
  }, [fetchLogs]);

  const handlePageChange = (p) => {
    setPage(p);
    fetchLogs(p);
  };

  const handleExport = () => {
    const headers = ['Timestamp', 'User', 'Action', 'Resource', 'Details', 'IP Address'];
    const rows = logs.map((log) => [
      formatDateTime(log.timestamp || log.createdAt),
      log.user?.name || log.userName || 'System',
      log.action,
      log.resourceType || '—',
      log.details ? JSON.stringify(log.details) : '—',
      log.ipAddress || log.ip || '—',
    ]);
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    downloadFile(csv, `audit-logs-${new Date().toISOString().split('T')[0]}.csv`);
    toast.success('Audit logs exported');
  };

  const uniqueUsers = [...new Set(logs.map((l) => l.user?.name || l.userName || 'System'))];

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Audit Logs</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Track all system activities and changes
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="secondary" icon={RefreshCw} onClick={() => fetchLogs(page)}>
              Refresh
            </Button>
            <Button variant="secondary" icon={Download} onClick={handleExport} disabled={logs.length === 0}>
              Export to Excel
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-4">
          <div className="flex items-center gap-2 mb-3">
            <Filter size={16} className="text-gray-500 dark:text-gray-400" />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Filters</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <Input
              placeholder="Search keyword..."
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              icon={Search}
            />
            <Select
              value={filters.actionType}
              onChange={(e) => setFilters({ ...filters, actionType: e.target.value })}
              options={ACTION_TYPES}
              placeholder=""
            />
            <Select
              value={filters.resourceType}
              onChange={(e) => setFilters({ ...filters, resourceType: e.target.value })}
              options={RESOURCE_TYPES}
              placeholder=""
            />
            <Input
              type="date"
              value={filters.dateFrom}
              onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
              placeholder="From"
            />
            <Input
              type="date"
              value={filters.dateTo}
              onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
              placeholder="To"
            />
          </div>
        </div>

        {/* Table */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Spinner size="lg" />
            </div>
          ) : logs.length === 0 ? (
            <EmptyState
              icon={Shield}
              title="No audit logs found"
              description="No activities match your current filters."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Timestamp</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">User</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Action</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Resource</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Details</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">IP Address</th>
                    <th className="px-4 py-3 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {logs.map((log, i) => {
                    const logId = log.id || i;
                    const isExpanded = expandedRow === logId;
                    return (
                      <>
                        <tr
                          key={`row-${logId}`}
                          className="hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer"
                          onClick={() => setExpandedRow(isExpanded ? null : logId)}
                        >
                          <td className="px-4 py-3 text-gray-900 dark:text-gray-100 whitespace-nowrap">
                            {formatDateTime(log.timestamp || log.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-gray-900 dark:text-gray-100">
                            {log.user?.name || log.userName || 'System'}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${ACTION_COLORS[log.action] || 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'}`}>
                              {log.action}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-900 dark:text-gray-100">
                            {log.resourceType || '—'}
                          </td>
                          <td className="px-4 py-3 text-gray-500 dark:text-gray-400 max-w-[200px] truncate">
                            {log.description || (log.details ? JSON.stringify(log.details).slice(0, 60) : '—')}
                          </td>
                          <td className="px-4 py-3 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                            {log.ipAddress || log.ip || '—'}
                          </td>
                          <td className="px-4 py-3">
                            {isExpanded ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr key={`detail-${logId}`}>
                            <td colSpan={7} className="px-4 py-4 bg-gray-50 dark:bg-gray-800/50">
                              <div className="space-y-2">
                                <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase">Full Details</p>
                                <pre className="text-xs text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-900 rounded-lg p-3 overflow-x-auto border border-gray-200 dark:border-gray-700">
                                  {JSON.stringify(log.details || log, null, 2)}
                                </pre>
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {!loading && logs.length > 0 && (
            <div className="px-4 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Page {page} of {totalPages}
              </p>
              <Pagination currentPage={page} totalPages={totalPages} onPageChange={handlePageChange} />
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
