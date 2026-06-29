'use client';

import { useState, useRef, useCallback } from 'react';
import {
  Upload,
  FileText,
  Users,
  DollarSign,
  Heart,
  ChevronRight,
  ChevronLeft,
  Download,
  Check,
  X,
  AlertCircle,
  CheckCircle2,
  XCircle,
  FileSpreadsheet,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Spinner from '@/components/ui/Spinner';
import EmptyState from '@/components/ui/EmptyState';
import { downloadFile } from '@/lib/utils';
import api from '@/lib/api';

const UPLOAD_TYPES = [
  {
    id: 'employees',
    title: 'Employee Import',
    description: 'Import employee records from a spreadsheet',
    icon: Users,
    color: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400',
    template: [
      ['Employee Number', 'First Name', 'Last Name', 'Email', 'Phone', 'Department', 'Job Title', 'Employment Type', 'Date Hired', 'Basic Salary'],
      ['EMP001', 'John', 'Doe', 'john.doe@company.co.ke', '+254700000000', 'Engineering', 'Software Engineer', 'Full-time', '2024-01-15', '100000'],
    ],
    requiredColumns: ['Employee Number', 'First Name', 'Last Name'],
  },
  {
    id: 'payroll',
    title: 'Payroll Data Import',
    description: 'Import payroll data for processing',
    icon: DollarSign,
    color: 'bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400',
    template: [
      ['Employee Number', 'Month', 'Year', 'Basic Salary', 'Allowances', 'Overtime', 'Deductions'],
      ['EMP001', 'January', '2024', '100000', '15000', '5000', '3000'],
    ],
    requiredColumns: ['Employee Number', 'Month', 'Year', 'Basic Salary'],
  },
  {
    id: 'benefits',
    title: 'Benefits Import',
    description: 'Import employee benefit assignments',
    icon: Heart,
    color: 'bg-purple-50 dark:bg-purple-900/20 text-purple-600 dark:text-purple-400',
    template: [
      ['Employee Number', 'Benefit Name', 'Coverage', 'Monthly Premium', 'Effective Date'],
      ['EMP001', 'Health Insurance', 'Family', '5000', '2024-01-01'],
    ],
    requiredColumns: ['Employee Number', 'Benefit Name'],
  },
];

const STEPS = [
  { id: 1, label: 'Select Type' },
  { id: 2, label: 'Download Template' },
  { id: 3, label: 'Upload File' },
  { id: 4, label: 'Preview Data' },
  { id: 5, label: 'Confirm Import' },
];

export default function BulkUploadPage() {
  const [step, setStep] = useState(1);
  const [selectedType, setSelectedType] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [parsedData, setParsedData] = useState(null);
  const [validationErrors, setValidationErrors] = useState([]);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const fileInputRef = useRef(null);

  const downloadTemplate = (type) => {
    const uploadType = UPLOAD_TYPES.find((t) => t.id === type);
    if (!uploadType) return;
    const csv = uploadType.template.map((row) => row.map((c) => `"${c}"`).join(',')).join('\n');
    downloadFile(csv, `${type}-template.csv`);
    toast.success('Template downloaded');
  };

  const parseCSV = (text) => {
    const lines = text.split('\n').filter((l) => l.trim());
    if (lines.length < 2) return null;
    const headers = lines[0].split(',').map((h) => h.replace(/"/g, '').trim());
    const rows = lines.slice(1).map((line) => {
      const values = line.split(',').map((v) => v.replace(/"/g, '').trim());
      const row = {};
      headers.forEach((h, i) => {
        row[h] = values[i] || '';
      });
      return row;
    });
    return { headers, rows };
  };

  const validateData = (data, type) => {
    const uploadType = UPLOAD_TYPES.find((t) => t.id === type);
    if (!uploadType) return [];
    const errors = [];
    data.rows.forEach((row, index) => {
      const rowErrors = [];
      uploadType.requiredColumns.forEach((col) => {
        if (!row[col] || row[col].trim() === '') {
          rowErrors.push(`${col} is required`);
        }
      });
      errors.push(rowErrors.length > 0 ? { row: index, errors: rowErrors } : null);
    });
    return errors;
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFile(file);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      const data = parseCSV(text);
      if (data) {
        const errors = validateData(data, selectedType);
        setParsedData(data);
        setValidationErrors(errors);
      } else {
        toast.error('Failed to parse file. Please check the format.');
      }
    };
    reader.readAsText(file);
  };

  const validCount = parsedData ? parsedData.rows.length - validationErrors.filter((e) => e !== null).length : 0;
  const errorCount = validationErrors.filter((e) => e !== null).length;
  const hasValidRows = validCount > 0;

  const handleImport = async () => {
    setImporting(true);
    try {
      const formData = new FormData();
      formData.append('file', uploadedFile);
      formData.append('type', selectedType);

      let result;
      if (selectedType === 'employees') {
        result = await api.employees.bulkImport(formData);
      } else {
        result = await api.employees.bulkImport(formData);
      }

      setImportResult({
        success: result.data?.imported || validCount,
        errors: result.data?.errors || errorCount,
        errorDetails: result.data?.errorDetails || [],
      });
      toast.success(`Import completed: ${result.data?.imported || validCount} records imported`);
    } catch (err) {
      toast.error('Import failed. Please try again.');
      setImportResult({
        success: 0,
        errors: parsedData?.rows.length || 0,
        errorDetails: [{ message: err.message || 'Import failed' }],
      });
    } finally {
      setImporting(false);
    }
  };

  const resetWizard = () => {
    setStep(1);
    setSelectedType(null);
    setUploadedFile(null);
    setParsedData(null);
    setValidationErrors([]);
    setImportResult(null);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Bulk Upload</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Import employees, payroll data, and benefits in bulk
          </p>
        </div>

        {/* Step Indicator */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-4">
          <div className="flex items-center justify-between">
            {STEPS.map((s, i) => (
              <div key={s.id} className="flex items-center">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${
                      step > s.id
                        ? 'bg-green-600 text-white'
                        : step === s.id
                          ? 'bg-indigo-600 text-white'
                          : 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {step > s.id ? <Check size={16} /> : s.id}
                  </div>
                  <span
                    className={`text-sm font-medium hidden sm:inline ${
                      step >= s.id ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <ChevronRight size={16} className="mx-2 text-gray-300 dark:text-gray-600 hidden sm:block" />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Step Content */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm p-6">
          {/* Step 1: Select Type */}
          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Select Upload Type</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {UPLOAD_TYPES.map((type) => {
                  const Icon = type.icon;
                  return (
                    <button
                      key={type.id}
                      onClick={() => setSelectedType(type.id)}
                      className={`p-6 rounded-xl border-2 text-left transition-all ${
                        selectedType === type.id
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-900/20 dark:border-indigo-500'
                          : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                      }`}
                    >
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-3 ${type.color}`}>
                        <Icon size={24} />
                      </div>
                      <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{type.title}</h3>
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{type.description}</p>
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end pt-4">
                <Button
                  icon={ChevronRight}
                  disabled={!selectedType}
                  onClick={() => setStep(2)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}

          {/* Step 2: Download Template */}
          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Download Template</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Download the template file and fill it with your data. The template includes the required column headers.
              </p>
              <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-6 text-center">
                <FileSpreadsheet size={48} className="mx-auto text-gray-400 dark:text-gray-500 mb-3" />
                <p className="text-sm text-gray-700 dark:text-gray-300 mb-4">
                  {UPLOAD_TYPES.find((t) => t.id === selectedType)?.title} Template
                </p>
                <Button
                  variant="secondary"
                  icon={Download}
                  onClick={() => downloadTemplate(selectedType)}
                >
                  Download CSV Template
                </Button>
              </div>
              <div className="flex justify-between pt-4">
                <Button variant="ghost" icon={ChevronLeft} onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button icon={ChevronRight} onClick={() => setStep(3)}>
                  Next
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Upload File */}
          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Upload File</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Upload your filled CSV or Excel file for processing.
              </p>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-colors border-gray-300 dark:border-gray-600 hover:border-indigo-400 dark:hover:border-indigo-500"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  className="hidden"
                  onChange={handleFileUpload}
                />
                <Upload size={48} className="mx-auto text-gray-400 dark:text-gray-500 mb-3" />
                {uploadedFile ? (
                  <div>
                    <p className="text-sm font-medium text-green-600 dark:text-green-400">{uploadedFile.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {(uploadedFile.size / 1024).toFixed(1)} KB — Click to replace
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      <span className="text-indigo-600 dark:text-indigo-400 font-medium">Click to upload</span> or drag and drop
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">CSV or Excel files</p>
                  </div>
                )}
              </div>
              <div className="flex justify-between pt-4">
                <Button variant="ghost" icon={ChevronLeft} onClick={() => setStep(2)}>
                  Back
                </Button>
                <Button
                  icon={ChevronRight}
                  disabled={!uploadedFile}
                  onClick={() => setStep(4)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}

          {/* Step 4: Preview Data */}
          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Preview Data</h2>

              {/* Summary */}
              <div className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-green-600 dark:text-green-400" />
                  <span className="text-sm font-medium text-gray-900 dark:text-white">{validCount} valid rows</span>
                </div>
                {errorCount > 0 && (
                  <div className="flex items-center gap-2">
                    <XCircle size={18} className="text-red-600 dark:text-red-400" />
                    <span className="text-sm font-medium text-red-600 dark:text-red-400">{errorCount} errors</span>
                  </div>
                )}
              </div>

              {/* Data Table */}
              {parsedData && (
                <div className="overflow-x-auto border border-gray-200 dark:border-gray-700 rounded-lg">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">#</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">Status</th>
                        {parsedData.headers.map((h) => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {parsedData.rows.map((row, i) => {
                        const hasError = validationErrors[i] !== null;
                        return (
                          <tr
                            key={i}
                            className={hasError ? 'bg-red-50 dark:bg-red-900/10' : 'bg-green-50/30 dark:bg-green-900/5'}
                          >
                            <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{i + 1}</td>
                            <td className="px-4 py-3">
                              {hasError ? (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400">
                                  <XCircle size={14} />
                                  Error
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-green-600 dark:text-green-400">
                                  <CheckCircle2 size={14} />
                                  Valid
                                </span>
                              )}
                            </td>
                            {parsedData.headers.map((h) => (
                              <td key={h} className="px-4 py-3 text-gray-900 dark:text-gray-100">
                                {row[h] || '—'}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Error Details */}
              {errorCount > 0 && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                  <h4 className="text-sm font-semibold text-red-800 dark:text-red-300 mb-2">Validation Errors</h4>
                  <div className="space-y-1">
                    {validationErrors.filter((e) => e !== null).map((err, i) => (
                      <p key={i} className="text-xs text-red-700 dark:text-red-400">
                        Row {err.row + 1}: {err.errors.join(', ')}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-between pt-4">
                <Button variant="ghost" icon={ChevronLeft} onClick={() => setStep(3)}>
                  Back
                </Button>
                <Button
                  icon={Upload}
                  disabled={!hasValidRows || importing}
                  loading={importing}
                  onClick={() => setStep(5)}
                >
                  Proceed to Import
                </Button>
              </div>
            </div>
          )}

          {/* Step 5: Confirm Import */}
          {step === 5 && (
            <div className="space-y-4">
              {importResult ? (
                <>
                  <div className="text-center py-6">
                    <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/20 flex items-center justify-center mx-auto mb-4">
                      <CheckCircle2 size={32} className="text-green-600 dark:text-green-400" />
                    </div>
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Import Completed</h2>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                      Your data has been processed successfully.
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4 text-center">
                      <p className="text-2xl font-bold text-green-600 dark:text-green-400">{importResult.success}</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Records Imported</p>
                    </div>
                    <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-4 text-center">
                      <p className="text-2xl font-bold text-red-600 dark:text-red-400">{importResult.errors}</p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Errors</p>
                    </div>
                  </div>
                  {importResult.errorDetails.length > 0 && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                      <h4 className="text-sm font-semibold text-red-800 dark:text-red-300 mb-2">Error Details</h4>
                      <div className="space-y-1">
                        {importResult.errorDetails.map((err, i) => (
                          <p key={i} className="text-xs text-red-700 dark:text-red-400">
                            {err.message || err}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-6">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Confirm Import</h2>
                  <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    You are about to import {validCount} records. This action cannot be undone.
                  </p>
                  <div className="mt-6">
                    {importing ? (
                      <div className="flex items-center justify-center gap-2">
                        <Loader2 size={20} className="animate-spin text-indigo-600" />
                        <span className="text-sm text-gray-700 dark:text-gray-300">Importing data...</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-3">
                        <AlertCircle size={20} className="text-amber-600 dark:text-amber-400" />
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          {errorCount > 0 ? `${errorCount} rows with errors will be skipped.` : 'All rows are valid.'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-between pt-4">
                <Button variant="ghost" icon={ChevronLeft} onClick={() => setStep(4)} disabled={importing || !!importResult}>
                  Back
                </Button>
                {importResult ? (
                  <Button icon={Upload} onClick={resetWizard}>
                    Import More
                  </Button>
                ) : (
                  <Button
                    icon={Upload}
                    loading={importing}
                    disabled={!hasValidRows}
                    onClick={handleImport}
                  >
                    Confirm Import
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
