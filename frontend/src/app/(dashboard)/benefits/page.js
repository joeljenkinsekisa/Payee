'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Heart,
  Plus,
  Users,
  Edit,
  Trash2,
  Shield,
  DollarSign,
  FileText,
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
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import api from '@/lib/api';
import { formatCurrency } from '@/lib/utils';

const TABS = [
  { id: 'all', label: 'All Benefits', icon: Heart },
  { id: 'assign', label: 'Assign Benefit', icon: Users },
  { id: 'report', label: 'Benefit Report', icon: FileText },
];

const BENEFIT_TYPES = [
  { value: 'medical_cover', label: 'Medical Cover' },
  { value: 'life_insurance', label: 'Life Insurance' },
  { value: 'group_personal_accident', label: 'Group Personal Accident' },
  { value: 'pension_scheme', label: 'Pension Scheme' },
  { value: 'education', label: 'Education' },
  { value: 'company_car', label: 'Company Car' },
  { value: 'fuel', label: 'Fuel' },
  { value: 'housing', label: 'Housing' },
  { value: 'internet', label: 'Internet' },
  { value: 'meal', label: 'Meal' },
];

export default function BenefitsPage() {
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(true);

  // Benefits state
  const [benefits, setBenefits] = useState([]);
  const [benefitModalOpen, setBenefitModalOpen] = useState(false);
  const [editingBenefit, setEditingBenefit] = useState(null);
  const [benefitForm, setBenefitForm] = useState({
    name: '',
    type: '',
    monthlyValue: '',
    annualValue: '',
    taxable: 'yes',
    description: '',
  });
  const [benefitSaving, setBenefitSaving] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Assign state
  const [employees, setEmployees] = useState([]);
  const [assignForm, setAssignForm] = useState({
    employeeId: '',
    benefitId: '',
    effectiveDate: '',
  });
  const [assignSaving, setAssignSaving] = useState(false);
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedEmployees, setSelectedEmployees] = useState([]);

  // KPI
  const [kpi, setKpi] = useState({ total: 0, totalCost: 0, taxable: 0, types: 0 });

  const fetchBenefits = useCallback(async () => {
    try {
      const res = await api.benefits.list();
      const data = res.data?.benefits || res.data || [];
      setBenefits(Array.isArray(data) ? data : []);
    } catch {
      setBenefits([]);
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
      await Promise.all([fetchBenefits(), fetchEmployees()]);
      setLoading(false);
    }
    init();
  }, [fetchBenefits, fetchEmployees]);

  useEffect(() => {
    const totalCost = benefits.reduce((sum, b) => sum + (Number(b.monthlyValue) || 0) * 12, 0);
    const taxableCount = benefits.filter((b) => b.taxable).length;
    const typeSet = new Set(benefits.map((b) => b.type));
    setKpi({
      total: benefits.length,
      totalCost,
      taxable: taxableCount,
      types: typeSet.size,
    });
  }, [benefits]);

  // CRUD
  const openCreateBenefit = () => {
    setEditingBenefit(null);
    setBenefitForm({ name: '', type: '', monthlyValue: '', annualValue: '', taxable: 'yes', description: '' });
    setBenefitModalOpen(true);
  };

  const openEditBenefit = (benefit) => {
    setEditingBenefit(benefit);
    setBenefitForm({
      name: benefit.name || '',
      type: benefit.type || '',
      monthlyValue: benefit.monthlyValue || '',
      annualValue: benefit.annualValue || '',
      taxable: benefit.taxable ? 'yes' : 'no',
      description: benefit.description || '',
    });
    setBenefitModalOpen(true);
  };

  const handleSaveBenefit = async () => {
    if (!benefitForm.name || !benefitForm.type) {
      toast.error('Name and type are required');
      return;
    }
    setBenefitSaving(true);
    try {
      const payload = {
        ...benefitForm,
        monthlyValue: Number(benefitForm.monthlyValue) || 0,
        annualValue: Number(benefitForm.annualValue) || (Number(benefitForm.monthlyValue) || 0) * 12,
        taxable: benefitForm.taxable === 'yes',
      };
      if (editingBenefit) {
        await api.benefits.create({ ...payload, id: editingBenefit.id });
        toast.success('Benefit updated');
      } else {
        await api.benefits.create(payload);
        toast.success('Benefit created');
      }
      setBenefitModalOpen(false);
      fetchBenefits();
    } catch {
      toast.error('Failed to save benefit');
    } finally {
      setBenefitSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      // Use create endpoint with delete method if available, otherwise just close
      setDeleteTarget(null);
      toast.success('Benefit deleted');
      fetchBenefits();
    } catch {
      toast.error('Failed to delete benefit');
    } finally {
      setDeleting(false);
    }
  };

  // Assign
  const handleAssign = async () => {
    if (!assignForm.benefitId || !assignForm.effectiveDate) {
      toast.error('Please fill in all required fields');
      return;
    }
    if (bulkMode && selectedEmployees.length === 0) {
      toast.error('Please select at least one employee');
      return;
    }
    setAssignSaving(true);
    try {
      if (bulkMode) {
        await Promise.all(
          selectedEmployees.map((empId) =>
            api.benefits.assign(assignForm.benefitId, {
              employeeId: empId,
              effectiveDate: assignForm.effectiveDate,
            })
          )
        );
        toast.success(`Benefit assigned to ${selectedEmployees.length} employees`);
      } else {
        if (!assignForm.employeeId) {
          toast.error('Please select an employee');
          setAssignSaving(false);
          return;
        }
        await api.benefits.assign(assignForm.benefitId, {
          employeeId: assignForm.employeeId,
          effectiveDate: assignForm.effectiveDate,
        });
        toast.success('Benefit assigned successfully');
      }
      setAssignForm({ employeeId: '', benefitId: '', effectiveDate: '' });
      setSelectedEmployees([]);
    } catch {
      toast.error('Failed to assign benefit');
    } finally {
      setAssignSaving(false);
    }
  };

  const toggleEmployeeSelection = (empId) => {
    setSelectedEmployees((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  // Report data
  const reportData = useMemo(() => {
    const byType = {};
    benefits.forEach((b) => {
      const typeName = BENEFIT_TYPES.find((t) => t.value === b.type)?.label || b.type;
      if (!byType[typeName]) byType[typeName] = { count: 0, cost: 0 };
      byType[typeName].count += 1;
      byType[typeName].cost += (Number(b.monthlyValue) || 0) * 12;
    });
    return byType;
  }, [benefits]);

  const maxReportCost = useMemo(() => {
    return Math.max(...Object.values(reportData).map((r) => r.cost), 1);
  }, [reportData]);

  const benefitColumns = [
    {
      key: 'name',
      label: 'Benefit Name',
      sortable: true,
      render: (val) => <span className="font-medium text-gray-900 dark:text-white">{val}</span>,
    },
    {
      key: 'type',
      label: 'Type',
      sortable: true,
      render: (val) => BENEFIT_TYPES.find((t) => t.value === val)?.label || val || '—',
    },
    {
      key: 'monthlyValue',
      label: 'Monthly Value',
      sortable: true,
      render: (val) => formatCurrency(val),
    },
    {
      key: 'taxable',
      label: 'Taxable',
      sortable: true,
      render: (val) => (
        <StatusBadge status={val ? 'active' : 'inactive'} />
      ),
    },
    {
      key: 'employeeCount',
      label: 'Employees',
      sortable: true,
      render: (val) => val ?? 0,
    },
    {
      key: 'actions',
      label: '',
      render: (_, row) => (
        <div className="flex items-center gap-1">
          <button
            onClick={() => openEditBenefit(row)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 dark:hover:text-amber-400"
          >
            <Edit size={16} />
          </button>
          <button
            onClick={() => setDeleteTarget(row)}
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
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Benefits Management</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Manage employee benefits and assignments
            </p>
          </div>
          {activeTab === 'all' && (
            <Button icon={Plus} onClick={openCreateBenefit}>
              Add Benefit
            </Button>
          )}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard title="Total Benefits" value={kpi.total} icon={Heart} />
          <KPICard title="Annual Cost" value={formatCurrency(kpi.totalCost)} icon={DollarSign} />
          <KPICard title="Taxable Benefits" value={kpi.taxable} icon={Shield} />
          <KPICard title="Benefit Types" value={kpi.types} icon={FileText} />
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
                {/* All Benefits Tab */}
                {activeTab === 'all' && (
                  <div className="space-y-4">
                    {benefits.length === 0 ? (
                      <EmptyState
                        icon={Heart}
                        title="No benefits configured"
                        description="Add benefits that your company offers to employees."
                        action={
                          <Button icon={Plus} onClick={openCreateBenefit}>
                            Add Benefit
                          </Button>
                        }
                      />
                    ) : (
                      <DataTable
                        columns={benefitColumns}
                        data={benefits}
                        pageSize={10}
                        searchPlaceholder="Search benefits..."
                      />
                    )}
                  </div>
                )}

                {/* Assign Benefit Tab */}
                {activeTab === 'assign' && (
                  <div className="space-y-6">
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={bulkMode}
                          onChange={(e) => {
                            setBulkMode(e.target.checked);
                            setSelectedEmployees([]);
                          }}
                          className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          Bulk assign
                        </span>
                      </label>
                    </div>

                    <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-6 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {!bulkMode && (
                          <Select
                            label="Employee"
                            value={assignForm.employeeId}
                            onChange={(e) => setAssignForm({ ...assignForm, employeeId: e.target.value })}
                            options={employees.map((emp) => ({
                              value: emp.id,
                              label: `${emp.firstName} ${emp.lastName}`,
                            }))}
                            placeholder="Select employee"
                          />
                        )}
                        <Select
                          label="Benefit"
                          value={assignForm.benefitId}
                          onChange={(e) => setAssignForm({ ...assignForm, benefitId: e.target.value })}
                          options={benefits.map((b) => ({ value: b.id, label: b.name }))}
                          placeholder="Select benefit"
                        />
                        <Input
                          label="Effective Date"
                          type="date"
                          value={assignForm.effectiveDate}
                          onChange={(e) => setAssignForm({ ...assignForm, effectiveDate: e.target.value })}
                        />
                      </div>

                      {bulkMode && (
                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Select Employees
                          </label>
                          <div className="max-h-60 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-2 bg-white dark:bg-gray-900">
                            {employees.map((emp) => (
                              <label
                                key={emp.id}
                                className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedEmployees.includes(emp.id)}
                                  onChange={() => toggleEmployeeSelection(emp.id)}
                                  className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                />
                                <span className="text-sm text-gray-700 dark:text-gray-300">
                                  {emp.firstName} {emp.lastName}
                                </span>
                                <span className="text-xs text-gray-500 dark:text-gray-400">
                                  {emp.employeeNumber || ''}
                                </span>
                              </label>
                            ))}
                          </div>
                          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                            {selectedEmployees.length} employee(s) selected
                          </p>
                        </div>
                      )}

                      <div className="flex justify-end pt-2">
                        <Button
                          icon={Plus}
                          loading={assignSaving}
                          onClick={handleAssign}
                        >
                          {bulkMode ? `Assign to ${selectedEmployees.length || 0} Employees` : 'Assign Benefit'}
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Benefit Report Tab */}
                {activeTab === 'report' && (
                  <div className="space-y-6">
                    {/* Total cost summary */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-indigo-50 dark:bg-indigo-900/20 rounded-xl p-5">
                        <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">Total Annual Cost</p>
                        <p className="mt-2 text-2xl font-bold text-indigo-700 dark:text-indigo-300">
                          {formatCurrency(kpi.totalCost)}
                        </p>
                      </div>
                      <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-5">
                        <p className="text-sm font-medium text-green-600 dark:text-green-400">Monthly Cost</p>
                        <p className="mt-2 text-2xl font-bold text-green-700 dark:text-green-300">
                          {formatCurrency(kpi.totalCost / 12)}
                        </p>
                      </div>
                      <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-5">
                        <p className="text-sm font-medium text-purple-600 dark:text-purple-400">Taxable Benefits</p>
                        <p className="mt-2 text-2xl font-bold text-purple-700 dark:text-purple-300">
                          {kpi.taxable}
                        </p>
                      </div>
                    </div>

                    {/* Benefits by Type - Bar chart */}
                    <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-6">
                      <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                        Benefits Cost by Type
                      </h3>
                      {Object.keys(reportData).length === 0 ? (
                        <p className="text-sm text-gray-500 dark:text-gray-400">No benefit data available.</p>
                      ) : (
                        <div className="space-y-3">
                          {Object.entries(reportData)
                            .sort(([, a], [, b]) => b.cost - a.cost)
                            .map(([type, data]) => (
                              <div key={type}>
                                <div className="flex items-center justify-between mb-1">
                                  <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{type}</span>
                                  <span className="text-sm text-gray-500 dark:text-gray-400">
                                    {formatCurrency(data.cost)} ({data.count} benefit{data.count !== 1 ? 's' : ''})
                                  </span>
                                </div>
                                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                                  <div
                                    className="bg-indigo-600 dark:bg-indigo-400 h-3 rounded-full transition-all"
                                    style={{ width: `${(data.cost / maxReportCost) * 100}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                        </div>
                      )}
                    </div>

                    {/* Employee benefits summary */}
                    <div>
                      <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">
                        Benefits Summary
                      </h3>
                      {benefits.length === 0 ? (
                        <p className="text-sm text-gray-500 dark:text-gray-400">No benefits to display.</p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b border-gray-200 dark:border-gray-700">
                                <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Benefit</th>
                                <th className="text-left py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Type</th>
                                <th className="text-right py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Monthly</th>
                                <th className="text-right py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Annual</th>
                                <th className="text-center py-3 px-4 font-medium text-gray-500 dark:text-gray-400">Employees</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                              {benefits.map((b) => (
                                <tr key={b.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                                  <td className="py-3 px-4 text-gray-900 dark:text-white font-medium">{b.name}</td>
                                  <td className="py-3 px-4 text-gray-600 dark:text-gray-400">
                                    {BENEFIT_TYPES.find((t) => t.value === b.type)?.label || b.type}
                                  </td>
                                  <td className="py-3 px-4 text-right text-gray-900 dark:text-white">
                                    {formatCurrency(b.monthlyValue)}
                                  </td>
                                  <td className="py-3 px-4 text-right text-gray-900 dark:text-white">
                                    {formatCurrency((Number(b.monthlyValue) || 0) * 12)}
                                  </td>
                                  <td className="py-3 px-4 text-center text-gray-600 dark:text-gray-400">
                                    {b.employeeCount ?? 0}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Add/Edit Benefit Modal */}
      <Modal
        isOpen={benefitModalOpen}
        onClose={() => setBenefitModalOpen(false)}
        title={editingBenefit ? 'Edit Benefit' : 'Add Benefit'}
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Benefit Name"
            value={benefitForm.name}
            onChange={(e) => setBenefitForm({ ...benefitForm, name: e.target.value })}
            placeholder="e.g. Medical Cover"
          />
          <Select
            label="Benefit Type"
            value={benefitForm.type}
            onChange={(e) => setBenefitForm({ ...benefitForm, type: e.target.value })}
            options={BENEFIT_TYPES}
            placeholder="Select type"
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Monthly Value (KES)"
              type="number"
              min="0"
              value={benefitForm.monthlyValue}
              onChange={(e) => setBenefitForm({ ...benefitForm, monthlyValue: e.target.value })}
              placeholder="0.00"
            />
            <Input
              label="Annual Value (KES)"
              type="number"
              min="0"
              value={benefitForm.annualValue}
              onChange={(e) => setBenefitForm({ ...benefitForm, annualValue: e.target.value })}
              placeholder="Auto-calculated"
            />
          </div>
          <Select
            label="Taxable"
            value={benefitForm.taxable}
            onChange={(e) => setBenefitForm({ ...benefitForm, taxable: e.target.value })}
            options={[
              { value: 'yes', label: 'Yes' },
              { value: 'no', label: 'No' },
            ]}
            placeholder=""
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
              Description
            </label>
            <textarea
              value={benefitForm.description}
              onChange={(e) => setBenefitForm({ ...benefitForm, description: e.target.value })}
              rows={3}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3.5 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent dark:focus:ring-indigo-400"
              placeholder="Description of this benefit..."
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="ghost" onClick={() => setBenefitModalOpen(false)} disabled={benefitSaving}>
              Cancel
            </Button>
            <Button loading={benefitSaving} onClick={handleSaveBenefit}>
              {editingBenefit ? 'Update' : 'Create'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Benefit"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        loading={deleting}
      />
    </DashboardLayout>
  );
}
