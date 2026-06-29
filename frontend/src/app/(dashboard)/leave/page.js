'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  CalendarDays,
  Plus,
  Check,
  X,
  Clock,
  Shield,
  UserCheck,
  Filter,
  Edit,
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
import { formatDate } from '@/lib/utils';

const TABS = [
  { id: 'requests', label: 'Leave Requests', icon: Clock },
  { id: 'types', label: 'Leave Types', icon: Shield },
  { id: 'balance', label: 'My Leave Balance', icon: UserCheck },
];

const STATUS_FILTERS = ['All', 'Pending', 'Approved', 'Rejected'];

export default function LeavePage() {
  const [activeTab, setActiveTab] = useState('requests');
  const [loading, setLoading] = useState(true);

  // Leave Requests state
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');

  // Leave Types state
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [typeForm, setTypeForm] = useState({ name: '', daysPerYear: '', description: '', carryOver: 'no' });
  const [typeSaving, setTypeSaving] = useState(false);

  // Approve/Reject modal
  const [actionModal, setActionModal] = useState(null);
  const [actionNotes, setActionNotes] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Leave Balance state
  const [leaveBalance, setLeaveBalance] = useState([]);
  const [applyModal, setApplyModal] = useState(false);
  const [applyForm, setApplyForm] = useState({ leaveTypeId: '', startDate: '', endDate: '', reason: '' });
  const [applySaving, setApplySaving] = useState(false);

  // KPI
  const [kpi, setKpi] = useState({ pending: 0, approved: 0, totalDays: 0, types: 0 });

  const fetchLeaveRequests = useCallback(async () => {
    try {
      const res = await api.leave.requests.list();
      const data = res.data?.requests || res.data || [];
      setLeaveRequests(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Failed to load leave requests');
      setLeaveRequests([]);
    }
  }, []);

  const fetchLeaveTypes = useCallback(async () => {
    try {
      const res = await api.leave.types.list();
      const data = res.data?.types || res.data || [];
      setLeaveTypes(Array.isArray(data) ? data : []);
    } catch {
      setLeaveTypes([]);
    }
  }, []);

  const fetchLeaveBalance = useCallback(async () => {
    try {
      const res = await api.leave.balance('me');
      const data = res.data?.balance || res.data || [];
      setLeaveBalance(Array.isArray(data) ? data : []);
    } catch {
      setLeaveBalance([]);
    }
  }, []);

  useEffect(() => {
    async function init() {
      setLoading(true);
      await Promise.all([fetchLeaveRequests(), fetchLeaveTypes(), fetchLeaveBalance()]);
      setLoading(false);
    }
    init();
  }, [fetchLeaveRequests, fetchLeaveTypes, fetchLeaveBalance]);

  useEffect(() => {
    setKpi({
      pending: leaveRequests.filter((r) => r.status === 'pending').length,
      approved: leaveRequests.filter((r) => r.status === 'approved').length,
      totalDays: leaveRequests.filter((r) => r.status === 'approved').reduce((sum, r) => sum + (r.days || 0), 0),
      types: leaveTypes.length,
    });
  }, [leaveRequests, leaveTypes]);

  // Approve / Reject handlers
  const handleApprove = async () => {
    if (!actionModal) return;
    setActionLoading(true);
    try {
      await api.leave.requests.approve(actionModal.id);
      toast.success('Leave request approved');
      setActionModal(null);
      setActionNotes('');
      fetchLeaveRequests();
      fetchLeaveBalance();
    } catch {
      toast.error('Failed to approve leave request');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!actionModal) return;
    setActionLoading(true);
    try {
      await api.leave.requests.reject(actionModal.id, { notes: actionNotes });
      toast.success('Leave request rejected');
      setActionModal(null);
      setActionNotes('');
      fetchLeaveRequests();
    } catch {
      toast.error('Failed to reject leave request');
    } finally {
      setActionLoading(false);
    }
  };

  // Leave Type CRUD
  const openCreateType = () => {
    setEditingType(null);
    setTypeForm({ name: '', daysPerYear: '', description: '', carryOver: 'no' });
    setTypeModalOpen(true);
  };

  const openEditType = (type) => {
    setEditingType(type);
    setTypeForm({
      name: type.name || '',
      daysPerYear: type.daysPerYear || '',
      description: type.description || '',
      carryOver: type.carryOver ? 'yes' : 'no',
    });
    setTypeModalOpen(true);
  };

  const handleSaveType = async () => {
    if (!typeForm.name || !typeForm.daysPerYear) {
      toast.error('Name and days per year are required');
      return;
    }
    setTypeSaving(true);
    try {
      const payload = {
        ...typeForm,
        daysPerYear: Number(typeForm.daysPerYear),
        carryOver: typeForm.carryOver === 'yes',
      };
      if (editingType) {
        await api.leave.types.create({ ...payload, id: editingType.id });
        toast.success('Leave type updated');
      } else {
        await api.leave.types.create(payload);
        toast.success('Leave type created');
      }
      setTypeModalOpen(false);
      fetchLeaveTypes();
    } catch {
      toast.error('Failed to save leave type');
    } finally {
      setTypeSaving(false);
    }
  };

  // Apply Leave
  const handleApplyLeave = async () => {
    if (!applyForm.leaveTypeId || !applyForm.startDate || !applyForm.endDate) {
      toast.error('Please fill in all required fields');
      return;
    }
    setApplySaving(true);
    try {
      await api.leave.apply(applyForm);
      toast.success('Leave request submitted');
      setApplyModal(false);
      setApplyForm({ leaveTypeId: '', startDate: '', endDate: '', reason: '' });
      fetchLeaveRequests();
      fetchLeaveBalance();
    } catch {
      toast.error('Failed to submit leave request');
    } finally {
      setApplySaving(false);
    }
  };

  // Filtered requests
  const filteredRequests = statusFilter === 'All'
    ? leaveRequests
    : leaveRequests.filter((r) => r.status === statusFilter.toLowerCase());

  const filteredRequestColumns = [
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
      key: 'leaveType',
      label: 'Leave Type',
      sortable: true,
      render: (val) => val?.name || val || '—',
    },
    {
      key: 'startDate',
      label: 'Start Date',
      sortable: true,
      render: (val) => formatDate(val),
    },
    {
      key: 'endDate',
      label: 'End Date',
      sortable: true,
      render: (val) => formatDate(val),
    },
    {
      key: 'days',
      label: 'Days',
      sortable: true,
      render: (val) => val || '—',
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
              onClick={() => setActionModal({ ...row, _action: 'approve' })}
              className="p-1.5 rounded-lg text-gray-400 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 dark:hover:text-green-400"
              title="Approve"
            >
              <Check size={16} />
            </button>
            <button
              onClick={() => setActionModal({ ...row, _action: 'reject' })}
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 dark:hover:text-red-400"
              title="Reject"
            >
              <X size={16} />
            </button>
          </div>
        ) : null,
    },
  ];

  const typeColumns = [
    {
      key: 'name',
      label: 'Name',
      sortable: true,
      render: (val) => <span className="font-medium text-gray-900 dark:text-white">{val}</span>,
    },
    {
      key: 'daysPerYear',
      label: 'Days Per Year',
      sortable: true,
    },
    {
      key: 'carryOver',
      label: 'Carry Over',
      sortable: true,
      render: (val) => (
        <span className={`text-sm font-medium ${val ? 'text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'}`}>
          {val ? 'Yes' : 'No'}
        </span>
      ),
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
            onClick={() => openEditType(row)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 dark:hover:text-amber-400"
          >
            <Edit size={16} />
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Leave Management</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Manage employee leave requests, types, and balances
            </p>
          </div>
          <div className="flex items-center gap-3">
            {activeTab === 'types' && (
              <Button icon={Plus} onClick={openCreateType}>
                Add Leave Type
              </Button>
            )}
            {activeTab === 'balance' && (
              <Button icon={Plus} onClick={() => setApplyModal(true)}>
                Apply Leave
              </Button>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard title="Pending Requests" value={kpi.pending} icon={Clock} />
          <KPICard title="Approved" value={kpi.approved} icon={Check} />
          <KPICard title="Total Days Taken" value={kpi.totalDays} icon={CalendarDays} />
          <KPICard title="Leave Types" value={kpi.types} icon={Shield} />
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
                {/* Leave Requests Tab */}
                {activeTab === 'requests' && (
                  <div className="space-y-4">
                    {/* Status Filter */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <Filter size={16} className="text-gray-400 dark:text-gray-500" />
                      {STATUS_FILTERS.map((s) => (
                        <button
                          key={s}
                          onClick={() => setStatusFilter(s)}
                          className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                            statusFilter === s
                              ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                              : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    {filteredRequests.length === 0 ? (
                      <EmptyState
                        icon={Clock}
                        title="No leave requests"
                        description="No leave requests found for the selected filter."
                      />
                    ) : (
                      <DataTable
                        columns={filteredRequestColumns}
                        data={filteredRequests}
                        pageSize={10}
                        searchPlaceholder="Search leave requests..."
                      />
                    )}
                  </div>
                )}

                {/* Leave Types Tab */}
                {activeTab === 'types' && (
                  <div className="space-y-4">
                    {leaveTypes.length === 0 ? (
                      <EmptyState
                        icon={Shield}
                        title="No leave types"
                        description="Create leave types to define the kinds of leave available to employees."
                        action={
                          <Button icon={Plus} onClick={openCreateType}>
                            Add Leave Type
                          </Button>
                        }
                      />
                    ) : (
                      <DataTable
                        columns={typeColumns}
                        data={leaveTypes}
                        pageSize={10}
                        searchPlaceholder="Search leave types..."
                      />
                    )}
                  </div>
                )}

                {/* My Leave Balance Tab */}
                {activeTab === 'balance' && (
                  <div className="space-y-4">
                    {leaveBalance.length === 0 ? (
                      <EmptyState
                        icon={UserCheck}
                        title="No leave balance data"
                        description="Your leave balance information will appear here once leave types are configured."
                      />
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {leaveBalance.map((b, i) => (
                          <div
                            key={b.id || i}
                            className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5"
                          >
                            <div className="flex items-center gap-3 mb-4">
                              <div className="w-10 h-10 rounded-lg bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center">
                                <Shield size={20} className="text-indigo-600 dark:text-indigo-400" />
                              </div>
                              <div>
                                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                                  {b.leaveType?.name || b.name || 'Leave Type'}
                                </h3>
                                <p className="text-xs text-gray-500 dark:text-gray-400">Annual entitlement</p>
                              </div>
                            </div>
                            <div className="space-y-2">
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-500 dark:text-gray-400">Total Days</span>
                                <span className="font-medium text-gray-900 dark:text-white">{b.totalDays ?? b.daysPerYear ?? 0}</span>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-500 dark:text-gray-400">Days Used</span>
                                <span className="font-medium text-red-600 dark:text-red-400">{b.daysUsed ?? b.used ?? 0}</span>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-500 dark:text-gray-400">Days Remaining</span>
                                <span className="font-medium text-green-600 dark:text-green-400">
                                  {b.daysRemaining ?? ((b.totalDays ?? b.daysPerYear ?? 0) - (b.daysUsed ?? b.used ?? 0))}
                                </span>
                              </div>
                              {/* Progress bar */}
                              <div className="mt-2 w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                                <div
                                  className="bg-indigo-600 dark:bg-indigo-400 h-2 rounded-full transition-all"
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      ((b.daysUsed ?? b.used ?? 0) / (b.totalDays ?? b.daysPerYear ?? 1)) * 100
                                    )}%`,
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Approve/Reject Modal */}
      <Modal
        isOpen={!!actionModal}
        onClose={() => { setActionModal(null); setActionNotes(''); }}
        title={actionModal?._action === 'approve' ? 'Approve Leave Request' : 'Reject Leave Request'}
        size="md"
      >
        <div className="space-y-4">
          {actionModal && (
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 space-y-2">
              <p className="text-sm text-gray-700 dark:text-gray-300">
                <span className="font-medium">Employee:</span>{' '}
                {actionModal.employee
                  ? `${actionModal.employee.firstName || ''} ${actionModal.employee.lastName || ''}`
                  : actionModal.employeeName || '—'}
              </p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                <span className="font-medium">Leave Type:</span> {actionModal.leaveType?.name || actionModal.leaveType || '—'}
              </p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                <span className="font-medium">Period:</span> {formatDate(actionModal.startDate)} - {formatDate(actionModal.endDate)}
              </p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                <span className="font-medium">Days:</span> {actionModal.days}
              </p>
              {actionModal.reason && (
                <p className="text-sm text-gray-700 dark:text-gray-300">
                  <span className="font-medium">Reason:</span> {actionModal.reason}
                </p>
              )}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Notes {actionModal?._action === 'reject' ? '(required)' : '(optional)'}
            </label>
            <textarea
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3.5 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent dark:focus:ring-indigo-400"
              placeholder="Add any notes..."
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              variant="ghost"
              onClick={() => { setActionModal(null); setActionNotes(''); }}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            {actionModal?._action === 'approve' ? (
              <Button
                variant="success"
                icon={Check}
                loading={actionLoading}
                onClick={handleApprove}
              >
                Approve
              </Button>
            ) : (
              <Button
                variant="danger"
                icon={X}
                loading={actionLoading}
                disabled={!actionNotes.trim()}
                onClick={handleReject}
              >
                Reject
              </Button>
            )}
          </div>
        </div>
      </Modal>

      {/* Leave Type Modal */}
      <Modal
        isOpen={typeModalOpen}
        onClose={() => setTypeModalOpen(false)}
        title={editingType ? 'Edit Leave Type' : 'Add Leave Type'}
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Name"
            value={typeForm.name}
            onChange={(e) => setTypeForm({ ...typeForm, name: e.target.value })}
            placeholder="e.g. Annual Leave"
          />
          <Input
            label="Days Per Year"
            type="number"
            min="0"
            value={typeForm.daysPerYear}
            onChange={(e) => setTypeForm({ ...typeForm, daysPerYear: e.target.value })}
            placeholder="e.g. 21"
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Description
            </label>
            <textarea
              value={typeForm.description}
              onChange={(e) => setTypeForm({ ...typeForm, description: e.target.value })}
              rows={3}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3.5 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent dark:focus:ring-indigo-400"
              placeholder="Description of this leave type..."
            />
          </div>
          <Select
            label="Carry Over"
            value={typeForm.carryOver}
            onChange={(e) => setTypeForm({ ...typeForm, carryOver: e.target.value })}
            options={[
              { value: 'yes', label: 'Yes' },
              { value: 'no', label: 'No' },
            ]}
            placeholder=""
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setTypeModalOpen(false)} disabled={typeSaving}>
              Cancel
            </Button>
            <Button loading={typeSaving} onClick={handleSaveType}>
              {editingType ? 'Update' : 'Create'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Apply Leave Modal */}
      <Modal
        isOpen={applyModal}
        onClose={() => setApplyModal(false)}
        title="Apply for Leave"
        size="md"
      >
        <div className="space-y-4">
          <Select
            label="Leave Type"
            value={applyForm.leaveTypeId}
            onChange={(e) => setApplyForm({ ...applyForm, leaveTypeId: e.target.value })}
            options={leaveTypes.map((t) => ({ value: t.id, label: t.name }))}
            placeholder="Select leave type"
          />
          <Input
            label="Start Date"
            type="date"
            value={applyForm.startDate}
            onChange={(e) => setApplyForm({ ...applyForm, startDate: e.target.value })}
          />
          <Input
            label="End Date"
            type="date"
            value={applyForm.endDate}
            onChange={(e) => setApplyForm({ ...applyForm, endDate: e.target.value })}
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Reason
            </label>
            <textarea
              value={applyForm.reason}
              onChange={(e) => setApplyForm({ ...applyForm, reason: e.target.value })}
              rows={3}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3.5 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent dark:focus:ring-indigo-400"
              placeholder="Reason for leave..."
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setApplyModal(false)} disabled={applySaving}>
              Cancel
            </Button>
            <Button icon={Plus} loading={applySaving} onClick={handleApplyLeave}>
              Submit Request
            </Button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
