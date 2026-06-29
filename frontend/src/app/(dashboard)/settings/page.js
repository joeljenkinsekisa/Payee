'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Settings,
  Building2,
  Percent,
  Shield,
  Heart,
  Home,
  FileText,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  AlertTriangle,
  Upload,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Card from '@/components/ui/Card';
import Spinner from '@/components/ui/Spinner';
import api from '@/lib/api';

const TABS = [
  { id: 'company', label: 'Company', icon: Building2 },
  { id: 'tax', label: 'Tax Rates', icon: Percent },
  { id: 'nssf', label: 'NSSF Rates', icon: Shield },
  { id: 'sha', label: 'SHA Rates', icon: Heart },
  { id: 'housing', label: 'Housing Levy', icon: Home },
  { id: 'payroll', label: 'Payroll Config', icon: FileText },
];

const DEFAULT_TAX_BANDS = [
  { lowerLimit: 0, upperLimit: 24000, rate: 10 },
  { lowerLimit: 24001, upperLimit: 32333, rate: 25 },
  { lowerLimit: 32334, upperLimit: 500000, rate: 30 },
  { lowerLimit: 500001, upperLimit: 800000, rate: 32.5 },
  { lowerLimit: 800001, upperLimit: Infinity, rate: 35 },
];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState('company');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [company, setCompany] = useState({
    name: '', address: '', phone: '', email: '', kraPin: '', logo: '',
  });
  const [logoPreview, setLogoPreview] = useState(null);

  const [tax, setTax] = useState({
    bands: [],
    personalRelief: 2400,
    insuranceReliefRate: 15,
    insuranceReliefMax: 5000,
  });

  const [nssf, setNssf] = useState({
    tierILower: 7000,
    tierIUpper: 36000,
    employeeRate: 6,
    employerRate: 6,
  });

  const [sha, setSha] = useState({
    employeeRate: 2.75,
    employerRate: 2.75,
  });

  const [housing, setHousing] = useState({
    employeeRate: 1.5,
    employerRate: 1.5,
  });

  const [payrollConfig, setPayrollConfig] = useState({
    workingDaysPerMonth: 22,
    workingHoursPerDay: 8,
    overtimeMultiplier: 1.5,
    weekendMultiplier: 2.0,
    gracePeriodDays: 30,
    autoApprovePayroll: false,
  });

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.settings.get();
      const data = res.data || {};
      if (data.company) setCompany(data.company);
      if (data.tax) setTax((prev) => ({ ...prev, ...data.tax }));
      if (data.nssf) setNssf((prev) => ({ ...prev, ...data.nssf }));
      if (data.sha) setSha((prev) => ({ ...prev, ...data.sha }));
      if (data.housingLevy) setHousing((prev) => ({ ...prev, ...data.housingLevy }));
      if (data.payrollConfig) setPayrollConfig((prev) => ({ ...prev, ...data.payrollConfig }));
    } catch {
      toast.error('Failed to load settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const handleSaveCompany = async () => {
    setSaving(true);
    try {
      await api.settings.updateCompany(company);
      toast.success('Company settings saved');
    } catch {
      toast.error('Failed to save company settings');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTax = async () => {
    setSaving(true);
    try {
      await api.settings.updateTax(tax);
      toast.success('Tax rates saved');
    } catch {
      toast.error('Failed to save tax rates');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNssf = async () => {
    setSaving(true);
    try {
      await api.settings.updateNssf(nssf);
      toast.success('NSSF rates saved');
    } catch {
      toast.error('Failed to save NSSF rates');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSha = async () => {
    setSaving(true);
    try {
      await api.settings.updateSha(sha);
      toast.success('SHA rates saved');
    } catch {
      toast.error('Failed to save SHA rates');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHousing = async () => {
    setSaving(true);
    try {
      await api.settings.updateHousingLevy(housing);
      toast.success('Housing levy rates saved');
    } catch {
      toast.error('Failed to save housing levy rates');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePayroll = async () => {
    setSaving(true);
    try {
      await api.settings.updateCompany({ payrollConfig });
      toast.success('Payroll configuration saved');
    } catch {
      toast.error('Failed to save payroll configuration');
    } finally {
      setSaving(false);
    }
  };

  const addBand = () => {
    setTax((prev) => ({
      ...prev,
      bands: [...prev.bands, { lowerLimit: 0, upperLimit: 0, rate: 0 }],
    }));
  };

  const removeBand = (index) => {
    setTax((prev) => ({
      ...prev,
      bands: prev.bands.filter((_, i) => i !== index),
    }));
  };

  const updateBand = (index, field, value) => {
    setTax((prev) => ({
      ...prev,
      bands: prev.bands.map((b, i) =>
        i === index ? { ...b, [field]: value === '' ? '' : Number(value) } : b
      ),
    }));
  };

  const resetToDefaults = () => {
    setTax((prev) => ({ ...prev, bands: DEFAULT_TAX_BANDS }));
    toast.success('Reset to default tax bands');
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result);
        setCompany((prev) => ({ ...prev, logo: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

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
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">System Settings</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Configure company details, tax rates, and payroll rules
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
            {/* Company Tab */}
            {activeTab === 'company' && (
              <div className="max-w-2xl space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Company Name"
                    value={company.name}
                    onChange={(e) => setCompany({ ...company, name: e.target.value })}
                    placeholder="Acme Corp Ltd"
                  />
                  <Input
                    label="KRA PIN"
                    value={company.kraPin}
                    onChange={(e) => setCompany({ ...company, kraPin: e.target.value })}
                    placeholder="A123456789B"
                  />
                  <Input
                    label="Phone"
                    value={company.phone}
                    onChange={(e) => setCompany({ ...company, phone: e.target.value })}
                    placeholder="+254 700 000 000"
                  />
                  <Input
                    label="Email"
                    type="email"
                    value={company.email}
                    onChange={(e) => setCompany({ ...company, email: e.target.value })}
                    placeholder="info@company.co.ke"
                  />
                </div>
                <Input
                  label="Address"
                  value={company.address}
                  onChange={(e) => setCompany({ ...company, address: e.target.value })}
                  placeholder="P.O. Box 12345-00100, Nairobi"
                />
                {/* Logo Upload */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                    Company Logo
                  </label>
                  <div className="flex items-center gap-4">
                    {logoPreview && (
                      <div className="w-20 h-20 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden flex items-center justify-center bg-gray-50 dark:bg-gray-800">
                        <img src={logoPreview} alt="Logo" className="w-full h-full object-contain" />
                      </div>
                    )}
                    <label className="cursor-pointer">
                      <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                      <div className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                        <Upload size={16} className="text-gray-500 dark:text-gray-400" />
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          {logoPreview ? 'Change Logo' : 'Upload Logo'}
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button icon={Save} loading={saving} onClick={handleSaveCompany}>
                    Save Company Details
                  </Button>
                </div>
              </div>
            )}

            {/* Tax Rates Tab */}
            {activeTab === 'tax' && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
                  <AlertTriangle size={18} className="text-amber-600 dark:text-amber-400 flex-shrink-0" />
                  <p className="text-sm text-amber-700 dark:text-amber-300">
                    Tax rates are governed by Kenya Revenue Authority regulations. Ensure compliance with current Finance Act provisions before making changes.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Input
                    label="Personal Relief (KES)"
                    type="number"
                    min="0"
                    value={tax.personalRelief}
                    onChange={(e) => setTax({ ...tax, personalRelief: Number(e.target.value) })}
                  />
                  <Input
                    label="Insurance Relief Rate (%)"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={tax.insuranceReliefRate}
                    onChange={(e) => setTax({ ...tax, insuranceReliefRate: Number(e.target.value) })}
                  />
                  <Input
                    label="Insurance Relief Max (KES)"
                    type="number"
                    min="0"
                    value={tax.insuranceReliefMax}
                    onChange={(e) => setTax({ ...tax, insuranceReliefMax: Number(e.target.value) })}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">PAYE Tax Bands</h3>
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="sm" icon={RotateCcw} onClick={resetToDefaults}>
                        Reset Defaults
                      </Button>
                      <Button size="sm" icon={Plus} onClick={addBand}>
                        Add Band
                      </Button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-200 dark:border-gray-700">
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Lower Limit (KES)</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Upper Limit (KES)</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Rate (%)</th>
                          <th className="px-4 py-3 w-12"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {tax.bands.map((band, i) => (
                          <tr key={i}>
                            <td className="px-4 py-2">
                              <input
                                type="number"
                                min="0"
                                value={band.lowerLimit === Infinity ? '' : band.lowerLimit}
                                onChange={(e) => updateBand(i, 'lowerLimit', e.target.value)}
                                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                              />
                            </td>
                            <td className="px-4 py-2">
                              <input
                                type="text"
                                value={band.upperLimit === Infinity ? 'No limit' : band.upperLimit}
                                onChange={(e) => updateBand(i, 'upperLimit', e.target.value === 'No limit' ? Infinity : e.target.value)}
                                disabled={band.upperLimit === Infinity}
                                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:opacity-50"
                              />
                            </td>
                            <td className="px-4 py-2">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.1"
                                value={band.rate}
                                onChange={(e) => updateBand(i, 'rate', e.target.value)}
                                className="w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                              />
                            </td>
                            <td className="px-4 py-2">
                              <button
                                onClick={() => removeBand(i)}
                                className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 dark:hover:text-red-400"
                              >
                                <Trash2 size={16} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button icon={Save} loading={saving} onClick={handleSaveTax}>
                    Save Tax Rates
                  </Button>
                </div>
              </div>
            )}

            {/* NSSF Rates Tab */}
            {activeTab === 'nssf' && (
              <div className="max-w-lg space-y-6">
                <Input
                  label="Tier I Lower Earnings Limit (KES)"
                  type="number"
                  min="0"
                  value={nssf.tierILower}
                  onChange={(e) => setNssf({ ...nssf, tierILower: Number(e.target.value) })}
                />
                <Input
                  label="Tier II Upper Earnings Limit (KES)"
                  type="number"
                  min="0"
                  value={nssf.tierIUpper}
                  onChange={(e) => setNssf({ ...nssf, tierIUpper: Number(e.target.value) })}
                />
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Employee Rate (%)"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={nssf.employeeRate}
                    onChange={(e) => setNssf({ ...nssf, employeeRate: Number(e.target.value) })}
                  />
                  <Input
                    label="Employer Rate (%)"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={nssf.employerRate}
                    onChange={(e) => setNssf({ ...nssf, employerRate: Number(e.target.value) })}
                  />
                </div>
                <div className="flex justify-end">
                  <Button icon={Save} loading={saving} onClick={handleSaveNssf}>
                    Save NSSF Rates
                  </Button>
                </div>
              </div>
            )}

            {/* SHA Rates Tab */}
            {activeTab === 'sha' && (
              <div className="max-w-lg space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Employee Rate (%)"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={sha.employeeRate}
                    onChange={(e) => setSha({ ...sha, employeeRate: Number(e.target.value) })}
                  />
                  <Input
                    label="Employer Rate (%)"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={sha.employerRate}
                    onChange={(e) => setSha({ ...sha, employerRate: Number(e.target.value) })}
                  />
                </div>
                <div className="flex justify-end">
                  <Button icon={Save} loading={saving} onClick={handleSaveSha}>
                    Save SHA Rates
                  </Button>
                </div>
              </div>
            )}

            {/* Housing Levy Tab */}
            {activeTab === 'housing' && (
              <div className="max-w-lg space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Employee Rate (%)"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={housing.employeeRate}
                    onChange={(e) => setHousing({ ...housing, employeeRate: Number(e.target.value) })}
                  />
                  <Input
                    label="Employer Rate (%)"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={housing.employerRate}
                    onChange={(e) => setHousing({ ...housing, employerRate: Number(e.target.value) })}
                  />
                </div>
                <div className="flex justify-end">
                  <Button icon={Save} loading={saving} onClick={handleSaveHousing}>
                    Save Housing Levy Rates
                  </Button>
                </div>
              </div>
            )}

            {/* Payroll Config Tab */}
            {activeTab === 'payroll' && (
              <div className="max-w-lg space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Working Days per Month"
                    type="number"
                    min="1"
                    max="31"
                    value={payrollConfig.workingDaysPerMonth}
                    onChange={(e) => setPayrollConfig({ ...payrollConfig, workingDaysPerMonth: Number(e.target.value) })}
                  />
                  <Input
                    label="Working Hours per Day"
                    type="number"
                    min="1"
                    max="24"
                    value={payrollConfig.workingHoursPerDay}
                    onChange={(e) => setPayrollConfig({ ...payrollConfig, workingHoursPerDay: Number(e.target.value) })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Overtime Multiplier"
                    type="number"
                    min="1"
                    step="0.1"
                    value={payrollConfig.overtimeMultiplier}
                    onChange={(e) => setPayrollConfig({ ...payrollConfig, overtimeMultiplier: Number(e.target.value) })}
                  />
                  <Input
                    label="Weekend/Holiday Multiplier"
                    type="number"
                    min="1"
                    step="0.1"
                    value={payrollConfig.weekendMultiplier}
                    onChange={(e) => setPayrollConfig({ ...payrollConfig, weekendMultiplier: Number(e.target.value) })}
                  />
                </div>
                <Input
                  label="Grace Period for Payslip Download (days)"
                  type="number"
                  min="0"
                  value={payrollConfig.gracePeriodDays}
                  onChange={(e) => setPayrollConfig({ ...payrollConfig, gracePeriodDays: Number(e.target.value) })}
                />
                {/* Toggle */}
                <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">Auto-approve Payroll Runs</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Automatically approve payroll runs when processed</p>
                  </div>
                  <button
                    onClick={() => setPayrollConfig({ ...payrollConfig, autoApprovePayroll: !payrollConfig.autoApprovePayroll })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      payrollConfig.autoApprovePayroll
                        ? 'bg-indigo-600'
                        : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        payrollConfig.autoApprovePayroll ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
                <div className="flex justify-end">
                  <Button icon={Save} loading={saving} onClick={handleSavePayroll}>
                    Save Payroll Configuration
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
