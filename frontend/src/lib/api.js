import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

const axiosInstance = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosInstance.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

const api = {
  auth: {
    login: (data) => axiosInstance.post('/auth/login', data),
    register: (data) => axiosInstance.post('/auth/register', data),
    me: () => axiosInstance.get('/auth/me'),
    refresh: () => axiosInstance.post('/auth/refresh'),
    changePassword: (data) => axiosInstance.post('/auth/change-password', data),
  },

  employees: {
    list: (params) => axiosInstance.get('/employees', { params }),
    get: (id) => axiosInstance.get(`/employees/${id}`),
    create: (data) => axiosInstance.post('/employees', data),
    update: (id, data) => axiosInstance.put(`/employees/${id}`, data),
    delete: (id) => axiosInstance.delete(`/employees/${id}`),
    bulkImport: (formData) =>
      axiosInstance.post('/employees/bulk-import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }),
    payrollHistory: (id) => axiosInstance.get(`/employees/${id}/payroll-history`),
  },

  payroll: {
    runs: {
      list: (params) => axiosInstance.get('/payroll/runs', { params }),
      create: (data) => axiosInstance.post('/payroll/runs', data),
      get: (id) => axiosInstance.get(`/payroll/runs/${id}`),
      approve: (id) => axiosInstance.post(`/payroll/runs/${id}/approve`),
      process: (id) => axiosInstance.post(`/payroll/runs/${id}/process`),
      payslips: (id) => axiosInstance.get(`/payroll/runs/${id}/payslips`),
    },
    payslips: {
      get: (id) => axiosInstance.get(`/payroll/payslips/${id}`),
      email: (id) => axiosInstance.post(`/payroll/payslips/${id}/email`),
    },
    calculate: (data) => axiosInstance.post('/payroll/calculate', data),
  },

  departments: {
    list: () => axiosInstance.get('/departments'),
    create: (data) => axiosInstance.post('/departments', data),
    update: (id, data) => axiosInstance.put(`/departments/${id}`, data),
    delete: (id) => axiosInstance.delete(`/departments/${id}`),
  },

  reports: {
    payrollSummary: (params) => axiosInstance.get('/reports/payroll-summary', { params }),
    departmentPayroll: (params) => axiosInstance.get('/reports/department-payroll', { params }),
    taxAnalysis: (params) => axiosInstance.get('/reports/tax-analysis', { params }),
    nssfAnalysis: (params) => axiosInstance.get('/reports/nssf-analysis', { params }),
    shaAnalysis: (params) => axiosInstance.get('/reports/sha-analysis', { params }),
    housingLevyAnalysis: (params) => axiosInstance.get('/reports/housing-levy-analysis', { params }),
    employerCosts: (params) => axiosInstance.get('/reports/employer-costs', { params }),
    salaryDistribution: (params) => axiosInstance.get('/reports/salary-distribution', { params }),
    monthlyComparison: (params) => axiosInstance.get('/reports/monthly-comparison', { params }),
    yearlyComparison: (params) => axiosInstance.get('/reports/yearly-comparison', { params }),
    dashboard: (params) => axiosInstance.get('/reports/dashboard', { params }),
  },

  calculators: {
    paye: (data) => axiosInstance.post('/calculators/paye', data),
    nssf: (data) => axiosInstance.post('/calculators/nssf', data),
    sha: (data) => axiosInstance.post('/calculators/sha', data),
    housingLevy: (data) => axiosInstance.post('/calculators/housing-levy', data),
    netPay: (data) => axiosInstance.post('/calculators/net-pay', data),
    grossUp: (data) => axiosInstance.post('/calculators/gross-up', data),
    overtime: (data) => axiosInstance.post('/calculators/overtime', data),
    employerCost: (data) => axiosInstance.post('/calculators/employer-cost', data),
  },

  leave: {
    types: {
      list: () => axiosInstance.get('/leave/types'),
      create: (data) => axiosInstance.post('/leave/types', data),
    },
    apply: (data) => axiosInstance.post('/leave/apply', data),
    requests: {
      list: (params) => axiosInstance.get('/leave/requests', { params }),
      approve: (id) => axiosInstance.post(`/leave/requests/${id}/approve`),
      reject: (id) => axiosInstance.post(`/leave/requests/${id}/reject`),
    },
    balance: (employeeId) => axiosInstance.get(`/leave/balance/${employeeId}`),
  },

  benefits: {
    list: () => axiosInstance.get('/benefits'),
    create: (data) => axiosInstance.post('/benefits', data),
    assign: (id, data) => axiosInstance.post(`/benefits/${id}/assign`, data),
    unassign: (id, employeeId) =>
      axiosInstance.delete(`/benefits/${id}/unassign/${employeeId}`),
  },

  loans: {
    list: (params) => axiosInstance.get('/loans', { params }),
    create: (data) => axiosInstance.post('/loans', data),
    approve: (id) => axiosInstance.post(`/loans/${id}/approve`),
    reject: (id) => axiosInstance.post(`/loans/${id}/reject`),
    payment: (id, data) => axiosInstance.post(`/loans/${id}/payment`, data),
    schedule: (id) => axiosInstance.get(`/loans/${id}/schedule`),
  },

  settings: {
    get: () => axiosInstance.get('/settings'),
    updateTax: (data) => axiosInstance.put('/settings/tax', data),
    updateNssf: (data) => axiosInstance.put('/settings/nssf', data),
    updateSha: (data) => axiosInstance.put('/settings/sha', data),
    updateHousingLevy: (data) => axiosInstance.put('/settings/housing-levy', data),
    updateCompany: (data) => axiosInstance.put('/settings/company', data),
  },

  audit: {
    list: (params) => axiosInstance.get('/audit', { params }),
  },

  selfService: {
    payslips: () => axiosInstance.get('/self-service/payslips'),
    payslip: (id) => axiosInstance.get(`/self-service/payslips/${id}`),
    taxRecords: () => axiosInstance.get('/self-service/tax-records'),
    updateProfile: (data) => axiosInstance.put('/self-service/profile', data),
  },
};

export default api;
