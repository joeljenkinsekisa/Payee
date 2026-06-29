'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Receipt,
  FileText,
  User,
  CalendarDays,
  Download,
  Eye,
  Edit,
  Save,
  Upload,
  Plus,
  ChevronDown,
  ChevronUp,
  Lock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import Card from '@/components/ui/Card';
import Spinner from '@/components/ui/Spinner';
import EmptyState from '@/components/ui/EmptyState';
import Modal from '@/components/ui/Modal';
import Badge from '@/components/ui/Badge';
import { formatCurrency, formatDate, formatMonth, MONTHS, downloadFile } from '@/lib/utils';
import api from '@/lib/api';

const TABS = [
  { id: 'payslips', label: 'My Payslips', icon: Receipt },
  { id: 'tax', label: 'My Tax Records', icon: FileText },
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'leave', label: 'Leave', icon: CalendarDays },
];

const LEAVE_STATUS_COLORS = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  cancelled: 'info',
};

export default function SelfServicePage() {
  const [activeTab, setActiveTab] = useState('payslips');
  const [loading, setLoading] = useState(true);

  // Payslips state
  const [payslips, setPayslips] = useState([]);
  const [selectedPayslip, setSelectedPayslips] = useState(null);

  // Tax state
  const [taxRecords, setTaxRecords] = useState([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());

  // Profile state
  const [profile, setProfile] = useState({
    firstName: '', lastName: '', email: '', phone: '',
    bankName: '', bankBranch: '', bankAccount: '', nationalId: '',
    profilePicture: '',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordSaving, setPasswordSaving] = useState(false);

  // Leave state
  const [leaveBalance, setLeaveBalance] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [applyModal, setApplyModal] = useState(false);
  const [applyForm, setApplyForm] = useState({ leaveTypeId: '', startDate: '', endDate: '', reason: '' });
  const [applySaving, setApplySaving] = useState(false);

  const fetchPayslips = useCallback(async () => {
    try {
      const res = await api.selfService.payslips();
      const data = res.data?.payslips || res.data || [];
      setPayslips(Array.isArray(data) ? data : []);
    } catch {
      setPayslips([]);
    }
  }, []);

  const fetchTaxRecords = useCallback(async () => {
    try {
      const res = await api.selfService.taxRecords();
      const data = res.data?.records || res.data || [];
      setTaxRecords(Array.isArray(data) ? data : []);
    } catch {
      setTaxRecords([]);
    }
  }, []);

  const fetchProfile = useCallback(async () => {
    try {
      const res = await api.auth.me();
      const data = res.data?.user || res.data || {};
      setProfile((prev) => ({ ...prev, ...data }));
    } catch {
      // Use default empty profile
    }
  }, []);

  const fetchLeaveData = useCallback(async () => {
    try {
      const [balanceRes, requestsRes, typesRes] = await Promise.all([
        api.leave.balance('me').catch(() => ({ data: [] })),
        api.leave.requests.list().catch(() => ({ data: [] })),
        api.leave.types.list().catch(() => ({ data: [] })),
      ]);
      setLeaveBalance(balanceRes.data?.balance || balanceRes.data || []);
      setLeaveRequests(requestsRes.data?.requests || requestsRes.data || []);
      setLeaveTypes(typesRes.data?.types || typesRes.data || []);
    } catch {
      // Silently fail
    }
  }, []);

  useEffect(() => {
    async function init() {
      setLoading(true);
      await Promise.all([fetchPayslips(), fetchTaxRecords(), fetchProfile(), fetchLeaveData()]);
      setLoading(false);
    }
    init();
  }, [fetchPayslips, fetchTaxRecords, fetchProfile, fetchLeaveData]);

  // Profile save
  const handleSaveProfile = async () => {
    setProfileSaving(true);
    try {
      await api.selfService.updateProfile(profile);
      toast.success('Profile updated successfully');
    } catch {
      toast.error('Failed to update profile');
    } finally {
      setProfileSaving(false);
    }
  };

  // Password change
  const handleChangePassword = async () => {
    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      toast.error('Please fill in all password fields');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setPasswordSaving(true);
    try {
      await api.auth.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      toast.success('Password changed successfully');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch {
      toast.error('Failed to change password');
    } finally {
      setPasswordSaving(false);
    }
  };

  // Profile picture upload
  const handleProfilePictureUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfile((prev) => ({ ...prev, profilePicture: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  // Apply leave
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
      fetchLeaveData();
    } catch {
      toast.error('Failed to submit leave request');
    } finally {
      setApplySaving(false);
    }
  };

  // View payslip details
  const handleViewPayslip = async (payslip) => {
    try {
      const res = await api.selfService.payslip(payslip.id);
      setSelectedPayslips(res.data?.payslip || res.data || payslip);
    } catch {
      setSelectedPayslips(payslip);
    }
  };

  // Download payslip
  const handleDownloadPayslip = (payslip) => {
    const content = `
PAYSLIP
=======
Period: ${formatMonth(payslip.month || payslip.period)}
Employee: ${payslip.employeeName || `${profile.firstName} ${profile.lastName}`}
Employee No: ${payslip.employeeNumber || '—'}

EARNINGS
--------
Basic Salary: ${formatCurrency(payslip.basicSalary || payslip.gross)}
Allowances: ${formatCurrency(payslip.allowances || 0)}
Overtime: ${formatCurrency(payslip.overtime || 0)}
Gross Pay: ${formatCurrency(payslip.gross || payslip.grossPay)}

DEDUCTIONS
----------
PAYE: ${formatCurrency(payslip.paye || payslip.tax)}
NSSF: ${formatCurrency(payslip.nssf || 0)}
SHA: ${formatCurrency(payslip.sha || 0)}
Housing Levy: ${formatCurrency(payslip.housingLevy || 0)}
Other Deductions: ${formatCurrency(payslip.otherDeductions || 0)}
Total Deductions: ${formatCurrency(payslip.totalDeductions || 0)}

NET PAY: ${formatCurrency(payslip.net || payslip.netPay)}
    `;
    downloadFile(content, `payslip-${payslip.month || payslip.period}.txt`);
  };

  // Tax year filter
  const years = [...new Set(taxRecords.map((r) => new Date(r.date || r.period).getFullYear()))];
  if (!years.includes(Number(selectedYear))) years.push(Number(selectedYear));
  const filteredTaxRecords = taxRecords.filter((r) => {
    const year = new Date(r.date || r.period).getFullYear();
    return year === Number(selectedYear);
  });

  // Tax summary
  const taxSummary = filteredTaxRecords.reduce(
    (acc, r) => ({
      totalGross: acc.totalGross + (r.gross || r.grossPay || 0),
      totalPaye: acc.totalPaye + (r.paye || r.tax || 0),
      totalNssf: acc.totalNssf + (r.nssf || 0),
      totalNet: acc.totalNet + (r.net || r.netPay || 0),
    }),
    { totalGross: 0, totalPaye: 0, totalNssf: 0, totalNet: 0 }
  );

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-32">
          <Spinner size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Self-Service Portal</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Access your payslips, tax records, and manage your profile
          </p>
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
            {/* Payslips Tab */}
            {activeTab === 'payslips' && (
              <div className="space-y-4">
                {payslips.length === 0 ? (
                  <EmptyState
                    icon={Receipt}
                    title="No payslips found"
                    description="Your payslips will appear here once payroll is processed."
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {payslips.map((payslip) => (
                      <div
                        key={payslip.id}
                        className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 hover:shadow-md transition-shadow"
                      >
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                            {formatMonth(payslip.month || payslip.period)}
                          </h3>
                          <Badge color={payslip.status === 'paid' ? 'success' : 'info'}>
                            {payslip.status || 'Generated'}
                          </Badge>
                        </div>
                        <div className="space-y-2 mb-4">
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-500 dark:text-gray-400">Gross Pay</span>
                            <span className="font-medium text-gray-900 dark:text-white">
                              {formatCurrency(payslip.gross || payslip.grossPay)}
                            </span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-500 dark:text-gray-400">Deductions</span>
                            <span className="font-medium text-red-600 dark:text-red-400">
                              -{formatCurrency(payslip.totalDeductions || payslip.deductions)}
                            </span>
                          </div>
                          <div className="border-t border-gray-200 dark:border-gray-700 pt-2">
                            <div className="flex justify-between text-sm">
                              <span className="font-semibold text-gray-900 dark:text-white">Net Pay</span>
                              <span className="font-bold text-green-600 dark:text-green-400">
                                {formatCurrency(payslip.net || payslip.netPay)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Eye}
                            onClick={() => handleViewPayslip(payslip)}
                            className="flex-1"
                          >
                            View
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={Download}
                            onClick={() => handleDownloadPayslip(payslip)}
                            className="flex-1"
                          >
                            Download
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tax Records Tab */}
            {activeTab === 'tax' && (
              <div className="space-y-6">
                {/* Year Selector */}
                <div className="flex items-center gap-4">
                  <Select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    options={years.sort((a, b) => b - a).map((y) => ({ value: y.toString(), label: y.toString() }))}
                    placeholder=""
                    className="w-40"
                  />
                  <Button variant="secondary" icon={Download} onClick={() => {
                    downloadFile(JSON.stringify(taxSummary, null, 2), `tax-summary-${selectedYear}.json`);
                    toast.success('Tax certificate exported');
                  }}>
                    Download Tax Certificate
                  </Button>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Total Gross</p>
                    <p className="mt-1 text-xl font-bold text-gray-900 dark:text-white">{formatCurrency(taxSummary.totalGross)}</p>
                  </div>
                  <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Total PAYE</p>
                    <p className="mt-1 text-xl font-bold text-red-600 dark:text-red-400">{formatCurrency(taxSummary.totalPaye)}</p>
                  </div>
                  <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Total NSSF</p>
                    <p className="mt-1 text-xl font-bold text-orange-600 dark:text-orange-400">{formatCurrency(taxSummary.totalNssf)}</p>
                  </div>
                  <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
                    <p className="text-sm text-gray-500 dark:text-gray-400">Total Net Pay</p>
                    <p className="mt-1 text-xl font-bold text-green-600 dark:text-green-400">{formatCurrency(taxSummary.totalNet)}</p>
                  </div>
                </div>

                {/* Tax Table */}
                {filteredTaxRecords.length === 0 ? (
                  <EmptyState
                    icon={FileText}
                    title="No tax records found"
                    description="No tax records found for the selected year."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-200 dark:border-gray-700">
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Month</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Gross Pay</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">PAYE</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">NSSF</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Net Pay</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {filteredTaxRecords.map((record, i) => (
                          <tr key={record.id || i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                            <td className="px-4 py-3 text-gray-900 dark:text-gray-100">
                              {formatMonth(record.month || record.period)}
                            </td>
                            <td className="px-4 py-3 text-gray-900 dark:text-gray-100">
                              {formatCurrency(record.gross || record.grossPay)}
                            </td>
                            <td className="px-4 py-3 text-red-600 dark:text-red-400">
                              {formatCurrency(record.paye || record.tax)}
                            </td>
                            <td className="px-4 py-3 text-orange-600 dark:text-orange-400">
                              {formatCurrency(record.nssf || 0)}
                            </td>
                            <td className="px-4 py-3 font-medium text-green-600 dark:text-green-400">
                              {formatCurrency(record.net || record.netPay)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Profile Tab */}
            {activeTab === 'profile' && (
              <div className="max-w-2xl space-y-8">
                {/* Profile Picture */}
                <div className="flex items-center gap-6">
                  <div className="relative">
                    <div className="w-24 h-24 rounded-full bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center overflow-hidden border-2 border-gray-200 dark:border-gray-700">
                      {profile.profilePicture ? (
                        <img src={profile.profilePicture} alt="Profile" className="w-full h-full object-cover" />
                      ) : (
                        <User size={40} className="text-indigo-600 dark:text-indigo-400" />
                      )}
                    </div>
                    <label className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center cursor-pointer hover:bg-indigo-700 transition-colors">
                      <input type="file" accept="image/*" className="hidden" onChange={handleProfilePictureUpload} />
                      <Upload size={14} className="text-white" />
                    </label>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      {profile.firstName || 'First'} {profile.lastName || 'Last'}
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {profile.email || 'email@example.com'}
                    </p>
                  </div>
                </div>

                {/* Personal Info */}
                <Card title="Personal Information">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="First Name"
                      value={profile.firstName}
                      onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                    />
                    <Input
                      label="Last Name"
                      value={profile.lastName}
                      onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                    />
                    <Input
                      label="Email"
                      type="email"
                      value={profile.email}
                      onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    />
                    <Input
                      label="Phone"
                      value={profile.phone}
                      onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    />
                    <Input
                      label="National ID"
                      value={profile.nationalId}
                      onChange={(e) => setProfile({ ...profile, nationalId: e.target.value })}
                    />
                  </div>
                  <div className="flex justify-end mt-4">
                    <Button icon={Save} loading={profileSaving} onClick={handleSaveProfile}>
                      Save Profile
                    </Button>
                  </div>
                </Card>

                {/* Bank Details */}
                <Card title="Bank Details">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Input
                      label="Bank Name"
                      value={profile.bankName}
                      onChange={(e) => setProfile({ ...profile, bankName: e.target.value })}
                      placeholder="e.g. KCB Bank"
                    />
                    <Input
                      label="Branch"
                      value={profile.bankBranch}
                      onChange={(e) => setProfile({ ...profile, bankBranch: e.target.value })}
                      placeholder="e.g. Nairobi Main"
                    />
                    <Input
                      label="Account Number"
                      value={profile.bankAccount}
                      onChange={(e) => setProfile({ ...profile, bankAccount: e.target.value })}
                      placeholder="1234567890"
                    />
                  </div>
                </Card>

                {/* Change Password */}
                <Card title="Change Password" subtitle="Update your account password">
                  <div className="space-y-4 max-w-md">
                    <Input
                      label="Current Password"
                      type="password"
                      icon={Lock}
                      value={passwordForm.currentPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                      placeholder="Enter current password"
                    />
                    <Input
                      label="New Password"
                      type="password"
                      icon={Lock}
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                      placeholder="Enter new password"
                    />
                    <Input
                      label="Confirm New Password"
                      type="password"
                      icon={Lock}
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                      placeholder="Confirm new password"
                    />
                    <div className="flex justify-end">
                      <Button icon={Lock} loading={passwordSaving} onClick={handleChangePassword}>
                        Change Password
                      </Button>
                    </div>
                  </div>
                </Card>
              </div>
            )}

            {/* Leave Tab */}
            {activeTab === 'leave' && (
              <div className="space-y-6">
                {/* Leave Balance */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Leave Balances</h3>
                    <Button size="sm" icon={Plus} onClick={() => setApplyModal(true)}>
                      Apply Leave
                    </Button>
                  </div>
                  {leaveBalance.length === 0 ? (
                    <EmptyState
                      icon={CalendarDays}
                      title="No leave balances"
                      description="Your leave balance information will appear here."
                    />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {leaveBalance.map((b, i) => (
                        <div
                          key={b.id || i}
                          className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5"
                        >
                          <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">
                            {b.leaveType?.name || b.name || 'Leave Type'}
                          </h4>
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-500 dark:text-gray-400">Entitled</span>
                              <span className="font-medium text-gray-900 dark:text-white">{b.totalDays ?? b.daysPerYear ?? 0}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-500 dark:text-gray-400">Used</span>
                              <span className="font-medium text-red-600 dark:text-red-400">{b.daysUsed ?? b.used ?? 0}</span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-500 dark:text-gray-400">Remaining</span>
                              <span className="font-medium text-green-600 dark:text-green-400">
                                {b.daysRemaining ?? ((b.totalDays ?? b.daysPerYear ?? 0) - (b.daysUsed ?? b.used ?? 0))}
                              </span>
                            </div>
                            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2 mt-2">
                              <div
                                className="bg-indigo-600 dark:bg-indigo-400 h-2 rounded-full"
                                style={{
                                  width: `${Math.min(100, ((b.daysUsed ?? b.used ?? 0) / (b.totalDays ?? b.daysPerYear ?? 1)) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Leave Requests History */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">My Leave Requests</h3>
                  {leaveRequests.length === 0 ? (
                    <EmptyState
                      icon={CalendarDays}
                      title="No leave requests"
                      description="Your leave request history will appear here."
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-gray-200 dark:border-gray-700">
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Type</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Period</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Days</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                          {leaveRequests.map((req, i) => (
                            <tr key={req.id || i} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
                              <td className="px-4 py-3 text-gray-900 dark:text-gray-100">
                                {req.leaveType?.name || req.leaveTypeName || '—'}
                              </td>
                              <td className="px-4 py-3 text-gray-900 dark:text-gray-100">
                                {formatDate(req.startDate)} - {formatDate(req.endDate)}
                              </td>
                              <td className="px-4 py-3 text-gray-900 dark:text-gray-100">{req.days}</td>
                              <td className="px-4 py-3">
                                <Badge color={LEAVE_STATUS_COLORS[req.status] || 'info'}>
                                  {req.status || 'pending'}
                                </Badge>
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
          </div>
        </div>
      </div>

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
