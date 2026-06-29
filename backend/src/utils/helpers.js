'use strict';

const { v4: uuidv4 } = require('uuid');

/**
 * Format a number as Kenyan Shillings
 * @param {number} amount - Amount to format
 * @param {boolean} [includeSymbol=true] - Include KES symbol
 * @returns {string} Formatted currency string
 */
function formatCurrency(amount, includeSymbol = true) {
  const num = parseFloat(amount) || 0;
  const formatted = num.toLocaleString('en-KE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return includeSymbol ? `KES ${formatted}` : formatted;
}

/**
 * Generate a unique employee number
 * Format: EMP-YYYYMMDD-XXXX (e.g., EMP-20260101-0001)
 * @param {number} [sequence=1] - Sequence number for the day
 * @returns {string} Generated employee number
 */
function generateEmployeeNumber(sequence = 1) {
  const date = new Date();
  const datePart = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('');
  const seqPart = String(sequence).padStart(4, '0');
  return `EMP-${datePart}-${seqPart}`;
}

/**
 * Generate a payroll run number
 * Format: PR-YYYYMM-XXXX
 * @param {number} [sequence=1] - Sequence number
 * @returns {string} Generated run number
 */
function generateRunNumber(sequence = 1) {
  const date = new Date();
  const monthPart = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`;
  const seqPart = String(sequence).padStart(4, '0');
  return `PR-${monthPart}-${seqPart}`;
}

/**
 * Calculate the number of working days between two dates (excludes weekends)
 * @param {Date|string} startDate - Start date
 * @param {Date|string} endDate - End date
 * @returns {number} Number of working days
 */
function calculateWorkingDays(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  let count = 0;

  const current = new Date(start);
  while (current <= end) {
    const dayOfWeek = current.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }

  return count;
}

/**
 * Get the first and last day of a month
 * @param {number} year - Year
 * @param {number} month - Month (1-12)
 * @returns {{ firstDay: Date, lastDay: Date }}
 */
function getMonthRange(year, month) {
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  return { firstDay, lastDay };
}

/**
 * Format a date to YYYY-MM-DD
 * @param {Date|string} date - Date to format
 * @returns {string} Formatted date string
 */
function formatDate(date) {
  const d = new Date(date);
  return d.toISOString().split('T')[0];
}

/**
 * Format a date to DD/MM/YYYY
 * @param {Date|string} date - Date to format
 * @returns {string} Formatted date string
 */
function formatDateKenyan(date) {
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Validate Kenyan National ID number
 * @param {string} id - National ID number
 * @returns {boolean} True if valid
 */
function isValidNationalId(id) {
  if (!id) return false;
  // Kenyan national ID is typically 8 digits
  return /^\d{8}$/.test(id.replace(/\s/g, ''));
}

/**
 * Validate Kenya KRA PIN format
 * @param {string} pin - KRA PIN
 * @returns {boolean} True if valid
 */
function isValidKraPin(pin) {
  if (!pin) return false;
  // KRA PIN format: A123456789B (letter, 9 digits, letter)
  return /^[A-Z]\d{9}[A-Z]$/.test(pin.toUpperCase().trim());
}

/**
 * Validate Kenyan phone number
 * @param {string} phone - Phone number
 * @returns {boolean} True if valid
 */
function isValidPhone(phone) {
  if (!phone) return false;
  // Kenyan phone: +254XXXXXXXXX or 07XXXXXXXX or 01XXXXXXXX
  const cleaned = phone.replace(/[\s-]/g, '');
  return /^(\+254|0)[17]\d{8}$/.test(cleaned);
}

/**
 * Validate email format
 * @param {string} email - Email address
 * @returns {boolean} True if valid
 */
function isValidEmail(email) {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Generate a random password
 * @param {number} [length=12] - Password length
 * @returns {string} Random password
 */
function generatePassword(length = 12) {
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const special = '!@#$%^&*';
  const all = uppercase + lowercase + numbers + special;

  let password = '';
  // Ensure at least one of each type
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += special[Math.floor(Math.random() * special.length)];

  for (let i = password.length; i < length; i++) {
    password += all[Math.floor(Math.random() * all.length)];
  }

  // Shuffle the password
  return password.split('').sort(() => Math.random() - 0.5).join('');
}

/**
 * Paginate an array of results
 * @param {Array} items - Full array
 * @param {number} page - Page number (1-indexed)
 * @param {number} limit - Items per page
 * @returns {{ data: Array, pagination: Object }}
 */
function paginate(items, page = 1, limit = 10) {
  const offset = (page - 1) * limit;
  const data = items.slice(offset, offset + limit);
  const totalPages = Math.ceil(items.length / limit);

  return {
    data,
    pagination: {
      page,
      limit,
      total: items.length,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    },
  };
}

/**
 * Sanitize string for safe display
 * @param {string} str - Input string
 * @returns {string} Sanitized string
 */
function sanitize(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Deep merge two objects
 * @param {Object} target - Target object
 * @param {Object} source - Source object
 * @returns {Object} Merged object
 */
function deepMerge(target, source) {
  const result = { ...target };
  for (const key in source) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      result[key] = deepMerge(result[key] || {}, source[key]);
    } else {
      result[key] = source[key];
    }
  }
  return result;
}

/**
 * Convert month number to month name
 * @param {number} month - Month number (1-12)
 * @returns {string} Month name
 */
function monthName(month) {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return months[month - 1] || '';
}

/**
 * Get the month and year from a date string
 * @param {Date|string} date - Date
 * @returns {{ month: number, year: number, monthName: string }}
 */
function getMonthYear(date) {
  const d = new Date(date);
  return {
    month: d.getMonth() + 1,
    year: d.getFullYear(),
    monthName: monthName(d.getMonth() + 1),
  };
}

/**
 * Generate UUID v4
 * @returns {string} UUID
 */
function generateId() {
  return uuidv4();
}

module.exports = {
  formatCurrency,
  generateEmployeeNumber,
  generateRunNumber,
  calculateWorkingDays,
  getMonthRange,
  formatDate,
  formatDateKenyan,
  isValidNationalId,
  isValidKraPin,
  isValidPhone,
  isValidEmail,
  generatePassword,
  paginate,
  sanitize,
  deepMerge,
  monthName,
  getMonthYear,
  generateId,
};
