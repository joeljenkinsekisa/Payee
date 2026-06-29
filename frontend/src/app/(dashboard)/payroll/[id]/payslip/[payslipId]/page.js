'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import {
  ArrowLeft,
  Download,
  Printer,
  Mail,
  Loader2,
  Building2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Button from '@/components/ui/Button';

import api from '@/lib/api';
import { formatCurrency, formatDate, MONTHS } from '@/lib/utils';

export default function PayslipPage() {
  const router = useRouter();
  const params = useParams();
  const payslipRef = useRef(null);

  const [payslip, setPayslip] = useState(null);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [emailLoading, setEmailLoading] = useState(false);

  const fetchPayslip = useCallback(async () => {
    setLoading(true);
    try {
      const [payslipRes, settingsRes] = await Promise.all([
        api.payroll.payslips.get(params.payslipId),
        api.settings.get().catch(() => ({ data: null })),
      ]);
      setPayslip(payslipRes.data?.payslip || payslipRes.data);
      setCompany(settingsRes.data?.company || settingsRes.data?.settings?.company || null);
    } catch {
      toast.error('Failed to load payslip');
    } finally {
      setLoading(false);
    }
  }, [params.payslipId]);

  useEffect(() => {
    fetchPayslip();
  }, [fetchPayslip]);

  const handlePrint = () => {
    window.print();
  };

  const handleEmailPayslip = async () => {
    setEmailLoading(true);
    try {
      await api.payroll.payslips.email(params.payslipId);
      toast.success('Payslip emailed successfully');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to email payslip');
    } finally {
      setEmailLoading(false);
    }
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    let y = 20;

    // Company header
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text(company?.name || 'Company Name', pageWidth / 2, y, { align: 'center' });
    y += 8;

    if (company?.address || company?.phone) {
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      const contact = [company?.address, company?.phone, company?.email].filter(Boolean).join(' | ');
      doc.text(contact, pageWidth / 2, y, { align: 'center' });
      y += 8;
    }

    // Title
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('PAYSLIP', pageWidth / 2, y, { align: 'center' });
    y += 12;

    // Employee info
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const emp = payslip?.employee || payslip;
    const info = [
      [`Employee Name: ${emp.firstName || ''} ${emp.lastName || ''}`, `Employee No: ${emp.employeeNumber || ''}`],
      [`Department: ${emp.department?.name || payslip.department || ''}`, `Job Title: ${emp.jobTitle || ''}`],
      [`KRA PIN: ${emp.kraPin || ''}`, `NSSF No: ${emp.nssfNumber || ''}`],
      [`Pay Period: ${payslip.monthName || MONTHS[parseInt(payslip.month) - 1] || payslip.month} ${payslip.year}`, `Date: ${formatDate(new Date())}`],
    ];

    info.forEach((row) => {
      doc.setFont('helvetica', 'bold');
      doc.text(row[0], margin, y);
      doc.setFont('helvetica', 'normal');
      doc.text(row[1], pageWidth / 2 + 10, y);
      y += 6;
    });

    y += 6;

    // Earnings
    const earnings = payslip?.earnings || {};
    const earningsData = [
      ['Basic Salary', formatCurrency(payslip.basicSalary || earnings.basicSalary)],
      ['House Allowance', formatCurrency(earnings.houseAllowance)],
      ['Transport Allowance', formatCurrency(earnings.transportAllowance)],
      ['Other Allowances', formatCurrency(earnings.otherAllowances)],
      ['Overtime', formatCurrency(earnings.overtime)],
      ['Bonus', formatCurrency(earnings.bonus)],
      ['Benefits', formatCurrency(earnings.benefits)],
    ].filter(([, val]) => val !== 'KES 0.00');

    earningsData.push(['Total Earnings', formatCurrency(payslip.grossPay)]);

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Earnings', margin, y);
    y += 4;

    autoTable(doc, {
      startY: y,
      head: [['Description', 'Amount']],
      body: earningsData,
      theme: 'grid',
      headStyles: { fillColor: [99, 102, 241] },
      styles: { fontSize: 9 },
      columnStyles: { 1: { halign: 'right' } },
      margin: { left: margin, right: margin },
    });

    y = doc.lastAutoTable.finalY + 10;

    // Deductions
    const ded = payslip?.deductions || {};
    const deductionsData = [
      ['PAYE', formatCurrency(ded.paye)],
      ['NSSF', formatCurrency(ded.nssf)],
      ['SHA', formatCurrency(ded.sha)],
      ['Housing Levy', formatCurrency(ded.housingLevy)],
      ['Other Deductions', formatCurrency(ded.other)],
    ].filter(([, val]) => val !== 'KES 0.00');

    deductionsData.push(['Total Deductions', formatCurrency(payslip.totalDeductions)]);

    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Deductions', margin, y);
    y += 4;

    autoTable(doc, {
      startY: y,
      head: [['Description', 'Amount']],
      body: deductionsData,
      theme: 'grid',
      headStyles: { fillColor: [239, 68, 68] },
      styles: { fontSize: 9 },
      columnStyles: { 1: { halign: 'right' } },
      margin: { left: margin, right: margin },
    });

    y = doc.lastAutoTable.finalY + 10;

    // Net Pay
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Net Pay:', margin, y);
    doc.text(formatCurrency(payslip.netPay), pageWidth - margin, y, { align: 'right' });

    y += 12;

    // Employer contributions
    const empContrib = payslip?.employerContributions || {};
    if (empContrib.nssf || empContrib.sha || empContrib.housingLevy) {
      const empContribData = [
        ['Employer NSSF', formatCurrency(empContrib.nssf)],
        ['Employer SHA', formatCurrency(empContrib.sha)],
        ['Employer Housing Levy', formatCurrency(empContrib.housingLevy)],
      ].filter(([, val]) => val !== 'KES 0.00');

      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('Employer Contributions', margin, y);
      y += 4;

      autoTable(doc, {
        startY: y,
        head: [['Description', 'Amount']],
        body: empContribData,
        theme: 'grid',
        headStyles: { fillColor: [34, 197, 94] },
        styles: { fontSize: 9 },
        columnStyles: { 1: { halign: 'right' } },
        margin: { left: margin, right: margin },
      });

      y = doc.lastAutoTable.finalY + 10;
    }

    // YTD
    const ytd = payslip?.yearToDate || {};
    if (ytd.gross || ytd.paye || ytd.nssf) {
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('Year-to-Date Totals', margin, y);
      y += 4;

      const ytdData = [
        ['Total Gross', formatCurrency(ytd.gross)],
        ['Total PAYE', formatCurrency(ytd.paye)],
        ['Total NSSF', formatCurrency(ytd.nssf)],
        ['Total Net Pay', formatCurrency(ytd.netPay)],
      ].filter(([, val]) => val !== 'KES 0.00');

      autoTable(doc, {
        startY: y,
        head: [['Description', 'Amount']],
        body: ytdData,
        theme: 'grid',
        headStyles: { fillColor: [99, 102, 241] },
        styles: { fontSize: 9 },
        columnStyles: { 1: { halign: 'right' } },
        margin: { left: margin, right: margin },
      });
    }

    doc.save(`payslip-${emp.employeeNumber || 'employee'}-${payslip.month}-${payslip.year}.pdf`);
    toast.success('Payslip PDF exported');
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-[60vh]">
          <Loader2 size={32} className="animate-spin text-indigo-600" />
        </div>
      </DashboardLayout>
    );
  }

  if (!payslip) {
    return (
      <DashboardLayout>
        <div className="text-center py-16">
          <p className="text-gray-500 dark:text-gray-400">Payslip not found</p>
          <Button variant="ghost" className="mt-4" onClick={() => router.back()}>
            Go Back
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  const emp = payslip?.employee || payslip;
  const earnings = payslip?.earnings || {};
  const ded = payslip?.deductions || {};
  const empContrib = payslip?.employerContributions || {};
  const ytd = payslip?.yearToDate || {};
  const monthName = payslip.monthName || MONTHS[parseInt(payslip.month) - 1] || payslip.month;

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in">
        {/* Back + Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
          >
            <ArrowLeft size={16} />
            Back to Payroll Run
          </button>
          <div className="flex items-center gap-3">
            <Button variant="secondary" icon={Mail} loading={emailLoading} onClick={handleEmailPayslip}>
              Email Payslip
            </Button>
            <Button variant="secondary" icon={Download} onClick={handleExportPDF}>
              Export as PDF
            </Button>
            <Button variant="secondary" icon={Printer} onClick={handlePrint}>
              Print
            </Button>
          </div>
        </div>

        {/* Payslip Document */}
        <div ref={payslipRef} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden print:shadow-none print:border-0 print:rounded-none">
          {/* Company Header */}
          <div className="text-center px-6 pt-8 pb-4 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-center gap-2 mb-2">
              <Building2 size={28} className="text-indigo-600" />
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                {company?.name || 'Company Name'}
              </h1>
            </div>
            {company && (
              <div className="text-sm text-gray-500 dark:text-gray-400 space-y-0.5">
                {company.address && <p>{company.address}</p>}
                <p>
                  {[company.phone, company.email].filter(Boolean).join(' | ')}
                </p>
              </div>
            )}
            <div className="mt-4 inline-block">
              <h2 className="text-xl font-bold text-indigo-600 dark:text-indigo-400 tracking-wide">PAYSLIP</h2>
            </div>
          </div>

          <div className="p-6 space-y-6">
            {/* Employee Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500 dark:text-gray-400">Employee Name</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {emp.firstName || ''} {emp.lastName || ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500 dark:text-gray-400">Employee Number</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {emp.employeeNumber || '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500 dark:text-gray-400">Department</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {emp.department?.name || payslip.department || '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500 dark:text-gray-400">Job Title</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {emp.jobTitle || '—'}
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500 dark:text-gray-400">KRA PIN</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {emp.kraPin || '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500 dark:text-gray-400">NSSF Number</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {emp.nssfNumber || '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500 dark:text-gray-400">Pay Period</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {monthName} {payslip.year}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500 dark:text-gray-400">Payment Date</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {formatDate(payslip.paymentDate || payslip.createdAt)}
                  </span>
                </div>
              </div>
            </div>

            {/* Earnings */}
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider mb-3 pb-2 border-b border-gray-200 dark:border-gray-700">
                Earnings
              </h3>
              <div className="space-y-2">
                <EarningsRow label="Basic Salary" value={payslip.basicSalary || earnings.basicSalary} />
                <EarningsRow label="House Allowance" value={earnings.houseAllowance} />
                <EarningsRow label="Transport Allowance" value={earnings.transportAllowance} />
                <EarningsRow label="Other Allowances" value={earnings.otherAllowances} />
                <EarningsRow label="Overtime" value={earnings.overtime} />
                <EarningsRow label="Bonus" value={earnings.bonus} />
                <EarningsRow label="Benefits" value={earnings.benefits} />
                <div className="flex justify-between pt-2 border-t border-gray-200 dark:border-gray-700">
                  <span className="text-sm font-bold text-gray-900 dark:text-white">Total Earnings</span>
                  <span className="text-sm font-bold text-gray-900 dark:text-white">
                    {formatCurrency(payslip.grossPay)}
                  </span>
                </div>
              </div>
            </div>

            {/* Deductions */}
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider mb-3 pb-2 border-b border-gray-200 dark:border-gray-700">
                Deductions
              </h3>
              <div className="space-y-2">
                <DeductionRow label="PAYE" value={ded.paye} />
                <DeductionRow label="NSSF" value={ded.nssf} />
                <DeductionRow label="SHA" value={ded.sha} />
                <DeductionRow label="Housing Levy" value={ded.housingLevy} />
                <DeductionRow label="Other Deductions" value={ded.other} />
                <div className="flex justify-between pt-2 border-t border-gray-200 dark:border-gray-700">
                  <span className="text-sm font-bold text-gray-900 dark:text-white">Total Deductions</span>
                  <span className="text-sm font-bold text-red-600 dark:text-red-400">
                    {formatCurrency(payslip.totalDeductions)}
                  </span>
                </div>
              </div>
            </div>

            {/* Net Pay */}
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
              <div className="flex justify-between items-center">
                <span className="text-lg font-bold text-green-800 dark:text-green-300">Net Pay</span>
                <span className="text-xl font-bold text-green-800 dark:text-green-300">
                  {formatCurrency(payslip.netPay)}
                </span>
              </div>
            </div>

            {/* Employer Contributions */}
            {(empContrib.nssf || empContrib.sha || empContrib.housingLevy) && (
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider mb-3 pb-2 border-b border-gray-200 dark:border-gray-700">
                  Employer Contributions
                </h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Employer NSSF</span>
                    <span className="text-sm font-medium text-gray-900 dark:text-white">{formatCurrency(empContrib.nssf)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Employer SHA</span>
                    <span className="text-sm font-medium text-gray-900 dark:text-white">{formatCurrency(empContrib.sha)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Employer Housing Levy</span>
                    <span className="text-sm font-medium text-gray-900 dark:text-white">{formatCurrency(empContrib.housingLevy)}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Year-to-Date */}
            {ytd.gross && (
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider mb-3 pb-2 border-b border-gray-200 dark:border-gray-700">
                  Year-to-Date Totals
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="text-center">
                    <p className="text-lg font-bold text-gray-900 dark:text-white">{formatCurrency(ytd.gross)}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Gross</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-red-600 dark:text-red-400">{formatCurrency(ytd.paye)}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">PAYE</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{formatCurrency(ytd.nssf)}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">NSSF</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-green-600 dark:text-green-400">{formatCurrency(ytd.netPay)}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Net Pay</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 text-center">
            <p className="text-xs text-gray-400 dark:text-gray-500">
              This is a computer-generated payslip and does not require a signature.
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

function EarningsRow({ label, value }) {
  if (!value) return null;
  return (
    <div className="flex justify-between">
      <span className="text-sm text-gray-600 dark:text-gray-400">{label}</span>
      <span className="text-sm font-medium text-gray-900 dark:text-white">{formatCurrency(value)}</span>
    </div>
  );
}

function DeductionRow({ label, value }) {
  if (!value) return null;
  return (
    <div className="flex justify-between">
      <span className="text-sm text-gray-600 dark:text-gray-400">{label}</span>
      <span className="text-sm font-medium text-red-600 dark:text-red-400">{formatCurrency(value)}</span>
    </div>
  );
}
