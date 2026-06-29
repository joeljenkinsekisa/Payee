'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import {
  ArrowLeft,
  ArrowRight,
  Save,
  User,
  Briefcase,
  Landmark,
  DollarSign,
  Heart,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import DatePicker from '@/components/ui/DatePicker';
import Spinner from '@/components/ui/Spinner';
import api from '@/lib/api';
import {
  EMPLOYMENT_TYPES,
  MARITAL_STATUSES,
  KENYA_COUNTIES,
} from '@/lib/utils';

const STEPS = [
  { id: 'personal', label: 'Personal Info', icon: User },
  { id: 'employment', label: 'Employment Details', icon: Briefcase },
  { id: 'bank', label: 'Bank Details', icon: Landmark },
  { id: 'salary', label: 'Salary Structure', icon: DollarSign },
  { id: 'benefits', label: 'Benefits', icon: Heart },
];

const GENDER_OPTIONS = [
  { value: 'Male', label: 'Male' },
  { value: 'Female', label: 'Female' },
  { value: 'Other', label: 'Other' },
];

const EMPLOYMENT_TYPE_OPTIONS = EMPLOYMENT_TYPES.map((t) => ({ value: t, label: t }));
const MARITAL_OPTIONS = MARITAL_STATUSES.map((m) => ({ value: m, label: m }));
const COUNTY_OPTIONS = KENYA_COUNTIES.map((c) => ({ value: c, label: c }));

const BENEFIT_OPTIONS = [
  { key: 'medicalCover', label: 'Medical Cover' },
  { key: 'lifeInsurance', label: 'Life Insurance' },
  { key: 'groupPersonalAccident', label: 'Group Personal Accident' },
  { key: 'pensionScheme', label: 'Pension Scheme' },
  { key: 'educationBenefits', label: 'Education Benefits' },
  { key: 'companyCar', label: 'Company Car' },
  { key: 'fuelBenefit', label: 'Fuel Benefit' },
  { key: 'housingBenefit', label: 'Housing Benefit' },
  { key: 'internetBenefit', label: 'Internet Benefit' },
  { key: 'mealBenefit', label: 'Meal Benefit' },
];

const SALARY_FIELDS = [
  { key: 'basicSalary', label: 'Basic Salary' },
  { key: 'houseAllowance', label: 'House Allowance' },
  { key: 'transportAllowance', label: 'Transport Allowance' },
  { key: 'commuterAllowance', label: 'Commuter Allowance' },
  { key: 'medicalAllowance', label: 'Medical Allowance' },
  { key: 'responsibilityAllowance', label: 'Responsibility Allowance' },
  { key: 'riskAllowance', label: 'Risk Allowance' },
  { key: 'hardshipAllowance', label: 'Hardship Allowance' },
  { key: 'leaveAllowance', label: 'Leave Allowance' },
  { key: 'overtimePay', label: 'Overtime Pay' },
  { key: 'bonus', label: 'Bonus' },
  { key: 'commission', label: 'Commission' },
  { key: 'airtimeAllowance', label: 'Airtime Allowance' },
  { key: 'entertainmentAllowance', label: 'Entertainment Allowance' },
  { key: 'perDiem', label: 'Per Diem' },
  { key: 'mileageReimbursement', label: 'Mileage Reimbursement' },
  { key: 'shiftAllowance', label: 'Shift Allowance' },
  { key: 'nightDutyAllowance', label: 'Night Duty Allowance' },
  { key: 'actingAllowance', label: 'Acting Allowance' },
  { key: 'specialDutyAllowance', label: 'Special Duty Allowance' },
  { key: 'otherTaxableBenefits', label: 'Other Taxable Benefits' },
  { key: 'otherNonTaxableBenefits', label: 'Other Non-Taxable Benefits' },
];

export default function EditEmployeePage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id;

  const [step, setStep] = useState(0);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    trigger,
    reset,
    getValues,
  } = useForm({ defaultValues: {} });

  useEffect(() => {
    async function load() {
      try {
        const [empRes, deptRes] = await Promise.all([
          api.employees.get(id),
          api.departments.list(),
        ]);
        const emp = empRes.data?.employee || empRes.data;
        const salary = emp.salaryStructure || emp.salary || {};
        const benefits = emp.benefits || {};
        const deptList = deptRes.data?.departments || deptRes.data || [];
        setDepartments(Array.isArray(deptList) ? deptList : []);

        reset({
          firstName: emp.firstName || '',
          middleName: emp.middleName || '',
          lastName: emp.lastName || '',
          nationalId: emp.nationalId || '',
          kraPin: emp.kraPin || '',
          nssfNumber: emp.nssfNumber || '',
          shaNumber: emp.shaNumber || '',
          housingLevyNumber: emp.housingLevyNumber || '',
          email: emp.email || '',
          phone: emp.phone || '',
          gender: emp.gender || '',
          dateOfBirth: emp.dateOfBirth ? emp.dateOfBirth.substring(0, 10) : '',
          maritalStatus: emp.maritalStatus || '',
          nationality: emp.nationality || '',
          county: emp.county || '',
          physicalAddress: emp.physicalAddress || '',
          jobTitle: emp.jobTitle || '',
          department: emp.department?._id || emp.department?.id || emp.department || '',
          reportingManager: emp.reportingManager || '',
          employmentType: emp.employmentType || '',
          dateHired: emp.dateHired ? emp.dateHired.substring(0, 10) : '',
          probationPeriod: emp.probationPeriod || '',
          status: emp.status || 'active',
          bankName: emp.bankName || '',
          bankBranch: emp.bankBranch || '',
          bankAccountNumber: emp.bankAccountNumber || '',
          bankAccountName: emp.bankAccountName || '',
          benefits: {
            medicalCover: !!benefits.medicalCover,
            lifeInsurance: !!benefits.lifeInsurance,
            groupPersonalAccident: !!benefits.groupPersonalAccident,
            pensionScheme: !!benefits.pensionScheme,
            educationBenefits: !!benefits.educationBenefits,
            companyCar: !!benefits.companyCar,
            fuelBenefit: !!benefits.fuelBenefit,
            housingBenefit: !!benefits.housingBenefit,
            internetBenefit: !!benefits.internetBenefit,
            mealBenefit: !!benefits.mealBenefit,
          },
          ...SALARY_FIELDS.reduce((acc, f) => {
            acc[f.key] = salary[f.key] || '';
            return acc;
          }, {}),
        });
      } catch {
        toast.error('Failed to load employee');
        router.push('/employees');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, router, reset]);

  const stepFields = {
    personal: ['firstName', 'lastName', 'email', 'phone', 'nationalId', 'kraPin'],
    employment: ['jobTitle', 'department', 'employmentType', 'dateHired'],
    bank: [],
    salary: [],
    benefits: [],
  };

  const nextStep = async () => {
    const fields = stepFields[STEPS[step].id] || [];
    if (fields.length > 0) {
      const valid = await trigger(fields);
      if (!valid) {
        toast.error('Please fill in all required fields');
        return;
      }
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const prevStep = () => setStep((s) => Math.max(s - 1, 0));

  const onSubmit = async (data) => {
    setSubmitting(true);
    try {
      const payload = {
        ...data,
        benefits: data.benefits || {},
        salaryStructure: SALARY_FIELDS.reduce((acc, f) => {
          acc[f.key] = data[f.key] ? Number(data[f.key]) : 0;
          return acc;
        }, {}),
      };
      await api.employees.update(id, payload);
      toast.success('Employee updated successfully');
      router.push(`/employees/${id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update employee');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Spinner size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6 animate-in">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" icon={ArrowLeft} onClick={() => router.push(`/employees/${id}`)}>
            Back
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Edit Employee</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Update employee information
            </p>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-4">
          <div className="flex items-center justify-between">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              const isActive = i === step;
              const isComplete = i < step;
              return (
                <button
                  key={s.id}
                  onClick={() => {
                    if (i < step) setStep(i);
                  }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400'
                      : isComplete
                        ? 'text-green-600 dark:text-green-400'
                        : 'text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300'
                  }`}
                  disabled={i > step}
                >
                  <Icon size={16} />
                  <span className="hidden sm:inline">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)}>
          <Card>
            {/* Personal Info */}
            {step === 0 && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Personal Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="First Name *"
                    {...register('firstName', { required: 'First name is required' })}
                    error={errors.firstName?.message}
                  />
                  <Input
                    label="Middle Name"
                    {...register('middleName')}
                  />
                  <Input
                    label="Last Name *"
                    {...register('lastName', { required: 'Last name is required' })}
                    error={errors.lastName?.message}
                  />
                  <Input
                    label="National ID *"
                    {...register('nationalId', { required: 'National ID is required' })}
                    error={errors.nationalId?.message}
                  />
                  <Input
                    label="KRA PIN *"
                    {...register('kraPin', { required: 'KRA PIN is required' })}
                    error={errors.kraPin?.message}
                  />
                  <Input
                    label="NSSF Number"
                    {...register('nssfNumber')}
                  />
                  <Input
                    label="SHA Number"
                    {...register('shaNumber')}
                  />
                  <Input
                    label="Housing Levy Number"
                    {...register('housingLevyNumber')}
                  />
                  <Input
                    label="Email *"
                    type="email"
                    {...register('email', {
                      required: 'Email is required',
                      pattern: { value: /^\S+@\S+$/i, message: 'Invalid email' },
                    })}
                    error={errors.email?.message}
                  />
                  <Input
                    label="Phone *"
                    {...register('phone', { required: 'Phone is required' })}
                    error={errors.phone?.message}
                  />
                  <Select
                    label="Gender"
                    options={GENDER_OPTIONS}
                    {...register('gender')}
                  />
                  <DatePicker
                    label="Date of Birth"
                    {...register('dateOfBirth')}
                  />
                  <Select
                    label="Marital Status"
                    options={MARITAL_OPTIONS}
                    {...register('maritalStatus')}
                  />
                  <Input
                    label="Nationality"
                    {...register('nationality')}
                  />
                  <Select
                    label="County"
                    options={COUNTY_OPTIONS}
                    {...register('county')}
                  />
                  <Input
                    label="Physical Address"
                    {...register('physicalAddress')}
                  />
                </div>
              </div>
            )}

            {/* Employment Details */}
            {step === 1 && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Employment Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Job Title *"
                    {...register('jobTitle', { required: 'Job title is required' })}
                    error={errors.jobTitle?.message}
                  />
                  <Select
                    label="Department *"
                    options={departments.map((d) => ({ value: d.id || d._id, label: d.name }))}
                    {...register('department', { required: 'Department is required' })}
                    error={errors.department?.message}
                  />
                  <Input
                    label="Reporting Manager"
                    {...register('reportingManager')}
                  />
                  <Select
                    label="Employment Type *"
                    options={EMPLOYMENT_TYPE_OPTIONS}
                    {...register('employmentType', { required: 'Employment type is required' })}
                    error={errors.employmentType?.message}
                  />
                  <DatePicker
                    label="Date Hired *"
                    {...register('dateHired', { required: 'Date hired is required' })}
                    error={errors.dateHired?.message}
                  />
                  <Input
                    label="Probation Period (months)"
                    type="number"
                    {...register('probationPeriod')}
                  />
                  <Select
                    label="Status"
                    options={[
                      { value: 'active', label: 'Active' },
                      { value: 'on_leave', label: 'On Leave' },
                      { value: 'inactive', label: 'Inactive' },
                    ]}
                    {...register('status')}
                  />
                </div>
              </div>
            )}

            {/* Bank Details */}
            {step === 2 && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Bank Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Bank Name"
                    {...register('bankName')}
                  />
                  <Input
                    label="Branch"
                    {...register('bankBranch')}
                  />
                  <Input
                    label="Account Number"
                    {...register('bankAccountNumber')}
                  />
                  <Input
                    label="Account Name"
                    {...register('bankAccountName')}
                  />
                </div>
              </div>
            )}

            {/* Salary Structure */}
            {step === 3 && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Salary Structure (KES)</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {SALARY_FIELDS.map((f) => (
                    <Input
                      key={f.key}
                      label={f.label}
                      type="number"
                      step="0.01"
                      {...register(f.key)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Benefits */}
            {step === 4 && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Benefits</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {BENEFIT_OPTIONS.map((b) => (
                    <label
                      key={b.key}
                      className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 text-indigo-600 focus:ring-indigo-500"
                        {...register(`benefits.${b.key}`)}
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">{b.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Navigation */}
            <div className="flex items-center justify-between mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
              <div>
                {step > 0 && (
                  <Button type="button" variant="ghost" icon={ArrowLeft} onClick={prevStep}>
                    Previous
                  </Button>
                )}
              </div>
              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => router.push(`/employees/${id}`)}
                >
                  Cancel
                </Button>
                {step < STEPS.length - 1 ? (
                  <Button type="button" icon={ArrowRight} onClick={nextStep}>
                    Next
                  </Button>
                ) : (
                  <Button type="submit" icon={Save} loading={submitting}>
                    Save Changes
                  </Button>
                )}
              </div>
            </div>
          </Card>
        </form>
      </div>
    </DashboardLayout>
  );
}
