# PayKenya - Kenyan Payroll Management System

A comprehensive payroll management system built specifically for Kenyan businesses, fully compliant with Kenya 2026 tax regulations including PAYE, NSSF, SHA (Social Health Authority), and Housing Levy calculations.

## Features

- **Employee Management** - Complete employee lifecycle from onboarding to exit
- **Payroll Processing** - Automated payroll with Kenya 2026 regulations
- **PAYE, NSSF, SHA, Housing Levy** - All statutory deductions calculated accurately
- **Payslip Generation** - PDF and Excel payslip export
- **Reporting Dashboard** - Interactive charts and analytics
- **Standalone Tax Calculators** - PAYE, NSSF, SHA, Housing Levy, Net Pay, Gross-up, Overtime, Employer Cost calculators
- **Leave Management** - Annual, Sick, Maternity, Paternity, Compassionate leave tracking
- **Benefits Tracking** - Employee benefits management and reporting
- **Loan Management** - Staff loan administration with deduction tracking
- **Employee Self-Service Portal** - Employees can view payslips, leave balances, and submit requests
- **Bulk Import** - Excel/CSV employee data import
- **Role-Based Access Control** - Super Admin, HR Manager, Payroll Officer, Accountant, Department Head, Employee roles
- **Audit Logging** - Complete audit trail for all system actions
- **Dark/Light Mode** - Theme support for user preference

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 14, Tailwind CSS, Recharts |
| Backend | Node.js, Express.js |
| Database | PostgreSQL 16 |
| Authentication | JWT (JSON Web Tokens) |
| PDF Generation | jsPDF, jsPDF-autotable |
| Excel Export | xlsx |

## Prerequisites

- Node.js 18 or higher
- PostgreSQL 14 or higher
- npm or yarn

## Quick Start

```bash
# Clone the repository
git clone https://github.com/joeljenkinsekisa/Payee.git
cd Payee

# Backend Setup
cd backend
cp .env.example .env
# Edit .env with your PostgreSQL credentials
npm install
npm run seed   # Load sample data (25 employees, 2 payroll runs)
npm run dev    # Starts on http://localhost:5000

# Frontend Setup (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev    # Starts on http://localhost:3000
```

**Default Admin Login:**
- Email: `admin@paykenya.co.ke`
- Password: `Admin@123`

## Docker

```bash
# Start all services (PostgreSQL + Backend + Frontend)
docker-compose up -d

# View logs
docker-compose logs -f

# Stop all services
docker-compose down

# Stop and remove volumes (fresh start)
docker-compose down -v
```

## API Documentation

All endpoints are prefixed with `/api`.

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register a new company |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/refresh` | Refresh access token |
| GET | `/api/auth/me` | Get current user profile |

### Employees

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/employees` | List employees (query: search, department, type, status, page, limit) |
| GET | `/api/employees/:id` | Get employee by ID |
| POST | `/api/employees` | Create new employee |
| PUT | `/api/employees/:id` | Update employee |
| DELETE | `/api/employees/:id` | Soft delete employee |
| POST | `/api/employees/bulk-import` | Import employees from Excel/CSV |

### Payroll

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/payroll/runs` | List payroll runs |
| POST | `/api/payroll/runs` | Create a new payroll run |
| POST | `/api/payroll/runs/:id/process` | Process a payroll run |
| PUT | `/api/payroll/runs/:id/approve` | Approve a processed payroll run |
| GET | `/api/payroll/runs/:id/payslips` | Get payslips for a run |
| POST | `/api/payroll/calculate` | Calculate payroll preview for an employee |

### Reports

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/reports/dashboard` | KPI summary for dashboard |
| GET | `/api/reports/payroll-summary` | Payroll summary report |
| GET | `/api/reports/department-payroll` | Department-wise payroll breakdown |
| GET | `/api/reports/tax-analysis` | PAYE and tax analysis |
| GET | `/api/reports/nssf-analysis` | NSSF contribution analysis |
| GET | `/api/reports/sha-analysis` | SHA contribution analysis |
| GET | `/api/reports/housing-levy-analysis` | Housing Levy analysis |
| GET | `/api/reports/employer-costs` | Total employer cost breakdown |
| GET | `/api/reports/salary-distribution` | Salary distribution report |
| GET | `/api/reports/monthly-comparison` | Month-over-month comparison |
| GET | `/api/reports/yearly-comparison` | Year-over-year comparison |

### Calculators (POST)

| Endpoint | Request Body | Description |
|----------|-------------|-------------|
| `/api/calculators/paye` | `{ grossSalary, insurancePremium, pension, disability }` | Calculate PAYE |
| `/api/calculators/nssf` | `{ grossSalary }` | Calculate NSSF contributions |
| `/api/calculators/sha` | `{ grossSalary }` | Calculate SHA contributions |
| `/api/calculators/housing-levy` | `{ grossSalary }` | Calculate Housing Levy |
| `/api/calculators/net-pay` | `{ basicSalary, allowances, insurance, pension, otherDeductions }` | Calculate net pay |
| `/api/calculators/gross-up` | `{ netPay }` | Gross-up calculation |
| `/api/calculators/overtime` | `{ basicSalary, hoursPerDay, overtimeHours, daysWorked }` | Calculate overtime pay |
| `/api/calculators/employer-cost` | `{ basicSalary, allowances }` | Calculate total employer cost |

### Settings

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/settings` | Get all settings |
| PUT | `/api/settings/tax` | Update PAYE tax rates |
| PUT | `/api/settings/nssf` | Update NSSF rates |
| PUT | `/api/settings/sha` | Update SHA rates |
| PUT | `/api/settings/housing-levy` | Update Housing Levy rates |
| PUT | `/api/settings/company` | Update company information |

### Leave Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/leave` | List leave requests |
| POST | `/api/leave` | Submit leave request |
| PUT | `/api/leave/:id/approve` | Approve leave request |
| PUT | `/api/leave/:id/reject` | Reject leave request |
| GET | `/api/leave/balance/:employeeId` | Get leave balances |

### Benefits

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/benefits` | List benefit types |
| GET | `/api/benefits/employee/:id` | Get employee benefits |
| POST | `/api/benefits/assign` | Assign benefit to employee |
| DELETE | `/api/benefits/:id` | Remove benefit assignment |

### Loans

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/loans` | List loan requests |
| POST | `/api/loans` | Submit loan request |
| PUT | `/api/loans/:id/approve` | Approve loan |
| PUT | `/api/loans/:id/reject` | Reject loan |

### Self-Service Portal

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/self-service/payslips` | Get employee's payslips |
| GET | `/api/self-service/leave` | Get employee's leave history |
| POST | `/api/self-service/leave` | Submit leave request |
| GET | `/api/self-service/benefits` | Get employee's benefits |

### Audit

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/audit` | List audit logs (admin only) |

## Kenya 2026 Tax Rates

### PAYE Tax Bands (Monthly)

| Band | Income Range (KES) | Rate |
|------|-------------------|------|
| 1 | 0 - 24,000 | 10% |
| 2 | 24,001 - 32,333 | 25% |
| 3 | 32,334 - 500,000 | 30% |
| 4 | 500,001 - 800,000 | 32.5% |
| 5 | 800,001+ | 35% |

### Tax Reliefs

| Relief | Amount |
|--------|--------|
| Personal Relief | KES 2,880/month |
| Insurance Relief | 15% of premium (max KES 5,000/month) |
| Disabled Person Relief | KES 1,500/month |
| Owner-Occupied Interest Relief | Max KES 10,000/month |
| Retirement Contribution Relief | Max KES 30,000/month |

### Statutory Deductions

| Contribution | Rate | Ceiling |
|-------------|------|---------|
| NSSF (Employee) | 6% (Tier I + Tier II) | KES 7,000 - 36,000 |
| NSSF (Employer) | 6% (Tier I + Tier II) | KES 7,000 - 36,000 |
| SHA (Employee) | 2.75% | No limit |
| SHA (Employer) | 2.75% | No limit |
| Housing Levy (Employee) | 1.5% | No limit |
| Housing Levy (Employer) | 1.5% | No limit |

## Project Structure

```
Payee/
├── backend/
│   ├── src/
│   │   ├── config/          # Database, constants
│   │   ├── middleware/       # Auth, validation, error handling
│   │   ├── routes/          # API route handlers
│   │   ├── utils/           # Helpers, calculators, PDF generator
│   │   └── server.js        # Express app entry point
│   ├── seed.js              # Database seed script
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── app/             # Next.js App Router pages
│   │   ├── components/      # Reusable React components
│   │   ├── hooks/           # Custom React hooks
│   │   ├── lib/             # API client, utilities
│   │   └── types/           # TypeScript type definitions
│   ├── package.json
│   ├── tailwind.config.js
│   └── next.config.js
├── docker-compose.yml
├── Dockerfile.backend
├── Dockerfile.frontend
├── .gitignore
└── README.md
```

## License

MIT
