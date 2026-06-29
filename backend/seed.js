'use strict';

require('dotenv').config();

const bcrypt = require('bcryptjs');
const { pool, query, createTables } = require('./src/config/database');
const logger = require('./src/utils/logger');
const { processPayroll } = require('./src/utils/payrollCalculator');

// ─── Utility ──────────────────────────────────────────────────────────────
function log(msg) {
  console.log(`[SEED] ${msg}`);
}

function randomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

function formatDate(d) {
  return d.toISOString().split('T')[0];
}

// ─── Seed Data ────────────────────────────────────────────────────────────

const COMPANY = {
  name: 'PayKenya Technologies Ltd',
  pin: 'P051234567A',
  email: 'info@paykenya.co.ke',
  phone: '+254712345678',
  address: 'Westlands Business Park, 4th Floor',
  city: 'Nairobi',
  county: 'Nairobi',
  postal_code: '00100',
  registration_number: 'PVT-2024-12345',
};

const DEPARTMENTS = [
  { name: 'Finance', code: 'FIN', description: 'Financial planning, accounting, and reporting' },
  { name: 'Human Resources', code: 'HRC', description: 'Employee relations, recruitment, and HR administration' },
  { name: 'Information Technology', code: 'ITS', description: 'Software development, infrastructure, and IT support' },
  { name: 'Operations', code: 'OPS', description: 'Business operations, logistics, and supply chain' },
  { name: 'Marketing', code: 'MKT', description: 'Brand management, digital marketing, and communications' },
  { name: 'Administration', code: 'ADM', description: 'Office management, procurement, and general administration' },
];

const ALLOWANCE_TYPES = [
  { name: 'Housing Allowance', code: 'HSE', description: 'Monthly housing allowance', type: 'fixed', default_amount: 15000, is_taxable: true, is_pensionable: false },
  { name: 'Transport Allowance', code: 'TRN', description: 'Monthly transport allowance', type: 'fixed', default_amount: 8000, is_taxable: true, is_pensionable: false },
  { name: 'Medical Allowance', code: 'MED', description: 'Monthly medical allowance', type: 'fixed', default_amount: 5000, is_taxable: false, is_pensionable: false },
  { name: 'Communication Allowance', code: 'COM', description: 'Phone and internet allowance', type: 'fixed', default_amount: 3000, is_taxable: true, is_pensionable: false },
  { name: 'Leave Travel Allowance', code: 'LTA', description: 'Annual leave travel allowance', type: 'fixed', default_amount: 20000, is_taxable: false, is_pensionable: false },
  { name: 'Risk Allowance', code: 'RSK', description: 'Occupational risk allowance', type: 'fixed', default_amount: 5000, is_taxable: true, is_pensionable: false },
];

const BENEFIT_TYPES = [
  { name: 'Medical Insurance', code: 'INS-MED', description: 'Group medical insurance cover', type: 'insurance', taxable_value: 8000 },
  { name: 'Group Life Insurance', code: 'INS-LIFE', description: 'Group life insurance cover', type: 'insurance', taxable_value: 3000 },
  { name: 'Company Car', code: 'CAR', description: 'Company vehicle for official use', type: 'car', taxable_value: 15000 },
  { name: 'Staff Loan - Housing', code: 'LOAN-HSE', description: 'Interest-free housing loan', type: 'loan', taxable_value: 0 },
  { name: 'Staff Loan - Education', code: 'LOAN-EDU', description: 'Education support loan', type: 'loan', taxable_value: 0 },
];

const LEAVE_TYPES = [
  { name: 'Annual Leave', code: 'ANNUAL', entitled: 21, description: 'Paid annual leave' },
  { name: 'Sick Leave', code: 'SICK', entitled: 7, description: 'Paid sick leave with medical certificate' },
  { name: 'Maternity Leave', code: 'MATERNITY', entitled: 90, description: 'Maternity leave as per Employment Act' },
  { name: 'Paternity Leave', code: 'PATERNITY', entitled: 14, description: 'Paternity leave as per Employment Act' },
  { name: 'Compassionate Leave', code: 'COMPASSIONATE', entitled: 5, description: 'Leave for family emergencies' },
  { name: 'Study Leave', code: 'STUDY', entitled: 10, description: 'Leave for academic pursuits' },
];

// ─── 25 Employees with realistic Kenyan data ─────────────────────────────
const EMPLOYEES = [
  // Finance (5)
  { first_name: 'James', last_name: 'Mwangi', gender: 'male', department: 'FIN', designation: 'Chief Finance Officer', salary: 250000, type: 'full_time', bank: 'KCB', bank_branch: 'Kenyatta Avenue', bank_code: '01', account: '1234567890', kra: 'A123456789B', national_id: '34567890', nssf: 'NSSF-001', sha: 'SHA-001', phone: '+254722100001', dob: '1982-03-15', marital: 'married', county: 'Nairobi', hire: '2020-01-15' },
  { first_name: 'Grace', last_name: 'Wanjiku', gender: 'female', department: 'FIN', designation: 'Senior Accountant', salary: 150000, type: 'full_time', bank: 'Equity', bank_branch: 'Kenindia House', bank_code: '11', account: '2345678901', kra: 'B234567890C', national_id: '45678901', nssf: 'NSSF-002', sha: 'SHA-002', phone: '+254733100002', dob: '1988-07-22', marital: 'married', county: 'Nairobi', hire: '2021-03-01' },
  { first_name: 'Peter', last_name: 'Ochieng', gender: 'male', department: 'FIN', designation: 'Accounts Payable Officer', salary: 85000, type: 'full_time', bank: 'Cooperative', bank_branch: 'Co-op House', bank_code: '11', account: '3456789012', kra: 'C345678901D', national_id: '56789012', nssf: 'NSSF-003', sha: 'SHA-003', phone: '+254700100003', dob: '1992-11-08', marital: 'single', county: 'Kisumu', hire: '2022-06-15' },
  { first_name: 'Mary', last_name: 'Wambui', gender: 'female', department: 'FIN', designation: 'Payroll Officer', salary: 95000, type: 'full_time', bank: 'Absa', bank_branch: 'Absa Towers', bank_code: '03', account: '4567890123', kra: 'D456789012E', national_id: '67890123', nssf: 'NSSF-004', sha: 'SHA-004', phone: '+254711100004', dob: '1990-05-19', marital: 'married', county: 'Nakuru', hire: '2021-09-01' },
  { first_name: 'David', last_name: 'Kipchoge', gender: 'male', department: 'FIN', designation: 'Financial Analyst', salary: 110000, type: 'full_time', bank: 'Standard Chartered', bank_branch: 'SC Villa', bank_code: '02', account: '5678901234', kra: 'E567890123F', national_id: '78901234', nssf: 'NSSF-005', sha: 'SHA-005', phone: '+254722100005', dob: '1991-01-30', marital: 'single', county: 'Uasin Gishu', hire: '2023-01-10' },

  // HR (4)
  { first_name: 'Sarah', last_name: 'Akinyi', gender: 'female', department: 'HRC', designation: 'HR Manager', salary: 160000, type: 'full_time', bank: 'KCB', bank_branch: 'Moi Avenue', bank_code: '01', account: '6789012345', kra: 'F678901234G', national_id: '89012345', nssf: 'NSSF-006', sha: 'SHA-006', phone: '+254733100006', dob: '1985-09-12', marital: 'married', county: 'Nairobi', hire: '2020-02-01' },
  { first_name: 'John', last_name: 'Kamau', gender: 'male', department: 'HRC', designation: 'HR Officer', salary: 80000, type: 'full_time', bank: 'Equity', bank_branch: 'Thika Road', bank_code: '11', account: '7890123456', kra: 'G789012345H', national_id: '90123456', nssf: 'NSSF-007', sha: 'SHA-007', phone: '+254700100007', dob: '1993-04-25', marital: 'single', county: 'Kiambu', hire: '2022-08-15' },
  { first_name: 'Faith', last_name: 'Njeri', gender: 'female', department: 'HRC', designation: 'Recruitment Specialist', salary: 90000, type: 'full_time', bank: 'Cooperative', bank_branch: 'Westlands', bank_code: '11', account: '8901234567', kra: 'H890123456I', national_id: '01234567', nssf: 'NSSF-008', sha: 'SHA-008', phone: '+254711100008', dob: '1994-08-17', marital: 'single', county: 'Nyeri', hire: '2023-03-01' },
  { first_name: 'Michael', last_name: 'Otieno', gender: 'male', department: 'HRC', designation: 'Training Coordinator', salary: 75000, type: 'contract', bank: 'Absa', bank_branch: 'CBD', bank_code: '03', account: '9012345678', kra: 'I901234567J', national_id: '12345678', nssf: 'NSSF-009', sha: 'SHA-009', phone: '+254722100009', dob: '1995-12-03', marital: 'single', county: 'Siaya', hire: '2024-01-15' },

  // IT (5)
  { first_name: 'Ann', last_name: 'Nyambura', gender: 'female', department: 'ITS', designation: 'IT Director', salary: 220000, type: 'full_time', bank: 'Standard Chartered', bank_branch: 'Westlands', bank_code: '02', account: '0123456789', kra: 'J012345678K', national_id: '23456789', nssf: 'NSSF-010', sha: 'SHA-010', phone: '+254733100010', dob: '1983-06-20', marital: 'married', county: 'Nairobi', hire: '2020-01-01' },
  { first_name: 'Kevin', last_name: 'Wekesa', gender: 'male', department: 'ITS', designation: 'Senior Software Developer', salary: 180000, type: 'full_time', bank: 'KCB', bank_branch: 'Sarit Centre', bank_code: '01', account: '1122334455', kra: 'K112233445L', national_id: '34567891', nssf: 'NSSF-011', sha: 'SHA-011', phone: '+254700100011', dob: '1990-02-14', marital: 'single', county: 'Bungoma', hire: '2021-04-01' },
  { first_name: 'Lucy', last_name: 'Muthoni', gender: 'female', department: 'ITS', designation: 'Software Developer', salary: 130000, type: 'full_time', bank: 'Equity', bank_branch: 'Kenyatta Avenue', bank_code: '11', account: '2233445566', kra: 'L223344556M', national_id: '45678902', nssf: 'NSSF-012', sha: 'SHA-012', phone: '+254711100012', dob: '1994-10-09', marital: 'single', county: 'Muranga', hire: '2023-06-01' },
  { first_name: 'Brian', last_name: 'Simiyu', gender: 'male', department: 'ITS', designation: 'DevOps Engineer', salary: 140000, type: 'full_time', bank: 'Cooperative', bank_branch: 'Kenyatta Avenue', bank_code: '11', account: '3344556677', kra: 'M334455667N', national_id: '56789013', nssf: 'NSSF-013', sha: 'SHA-013', phone: '+254722100013', dob: '1992-07-28', marital: 'married', county: 'Bungoma', hire: '2022-01-15' },
  { first_name: 'Diana', last_name: 'Chebet', gender: 'female', department: 'ITS', designation: 'QA Engineer', salary: 100000, type: 'contract', bank: 'Absa', bank_branch: 'Westlands', bank_code: '03', account: '4455667788', kra: 'N445566778O', national_id: '67890124', nssf: 'NSSF-014', sha: 'SHA-014', phone: '+254733100014', dob: '1996-03-11', marital: 'single', county: 'Nandi', hire: '2024-02-01' },

  // Operations (4)
  { first_name: 'Samuel', last_name: 'Kiprop', gender: 'male', department: 'OPS', designation: 'Operations Manager', salary: 170000, type: 'full_time', bank: 'KCB', bank_branch: 'Nyali', bank_code: '01', account: '5566778899', kra: 'O556677889P', national_id: '78901235', nssf: 'NSSF-015', sha: 'SHA-015', phone: '+254700100015', dob: '1986-11-22', marital: 'married', county: 'Kilifi', hire: '2020-06-01' },
  { first_name: 'Janet', last_name: 'Achieng', gender: 'female', department: 'OPS', designation: 'Logistics Coordinator', salary: 85000, type: 'full_time', bank: 'Equity', bank_branch: 'Nyali', bank_code: '11', account: '6677889900', kra: 'P667788990Q', national_id: '89012346', nssf: 'NSSF-016', sha: 'SHA-016', phone: '+254711100016', dob: '1993-05-15', marital: 'single', county: 'Mombasa', hire: '2022-09-15' },
  { first_name: 'Patrick', last_name: 'Mutua', gender: 'male', department: 'OPS', designation: 'Supply Chain Officer', salary: 95000, type: 'full_time', bank: 'Standard Chartered', bank_branch: 'Diani', bank_code: '02', account: '7788990011', kra: 'Q778899001R', national_id: '90123457', nssf: 'NSSF-017', sha: 'SHA-017', phone: '+254722100017', dob: '1991-09-03', marital: 'married', county: 'Kwale', hire: '2021-11-01' },
  { first_name: 'Esther', last_name: 'Ndunge', gender: 'female', department: 'OPS', designation: 'Warehouse Supervisor', salary: 65000, type: 'casual', bank: 'Cooperative', bank_branch: 'Industrial Area', bank_code: '11', account: '8899001122', kra: 'R889900112S', national_id: '01234568', nssf: 'NSSF-018', sha: 'SHA-018', phone: '+254733100018', dob: '1997-01-27', marital: 'single', county: 'Machakos', hire: '2024-03-01' },

  // Marketing (4)
  { first_name: 'Daniel', last_name: 'Wafula', gender: 'male', department: 'MKT', designation: 'Marketing Manager', salary: 145000, type: 'full_time', bank: 'KCB', bank_branch: 'Kisumu', bank_code: '01', account: '9900112233', kra: 'S990011223T', national_id: '11223344', nssf: 'NSSF-019', sha: 'SHA-019', phone: '+254700100019', dob: '1989-04-18', marital: 'married', county: 'Kisumu', hire: '2021-02-01' },
  { first_name: 'Alice', last_name: 'Wairimu', gender: 'female', department: 'MKT', designation: 'Digital Marketing Specialist', salary: 95000, type: 'full_time', bank: 'Equity', bank_branch: 'Kisumu', bank_code: '11', account: '0011223344', kra: 'T001122334U', national_id: '22334455', nssf: 'NSSF-020', sha: 'SHA-020', phone: '+254711100020', dob: '1995-08-06', marital: 'single', county: 'Nairobi', hire: '2023-04-01' },
  { first_name: 'Robert', last_name: 'Angwenyi', gender: 'male', department: 'MKT', designation: 'Brand Manager', salary: 110000, type: 'full_time', bank: 'Absa', bank_branch: 'Nakuru', bank_code: '03', account: '1122003344', kra: 'U112200334V', national_id: '33445566', nssf: 'NSSF-021', sha: 'SHA-021', phone: '+254722100021', dob: '1992-12-15', marital: 'single', county: 'Nakuru', hire: '2022-07-15' },
  { first_name: 'Catherine', last_name: 'Jepkorir', gender: 'female', department: 'MKT', designation: 'Communications Officer', salary: 75000, type: 'contract', bank: 'Standard Chartered', bank_branch: 'Nakuru', bank_code: '02', account: '2233004455', kra: 'V223300445W', national_id: '44556677', nssf: 'NSSF-022', sha: 'SHA-022', phone: '+254733100022', dob: '1998-06-29', marital: 'single', county: 'Nakuru', hire: '2024-01-15' },

  // Administration (3)
  { first_name: 'Joseph', last_name: 'Macharia', gender: 'male', department: 'ADM', designation: 'Administration Manager', salary: 120000, type: 'full_time', bank: 'KCB', bank_branch: 'Thika', bank_code: '01', account: '3344005566', kra: 'W334400556X', national_id: '55667788', nssf: 'NSSF-023', sha: 'SHA-023', phone: '+254700100023', dob: '1987-10-08', marital: 'married', county: 'Kiambu', hire: '2020-04-01' },
  { first_name: 'Beatrice', last_name: 'Nyokabi', gender: 'female', department: 'ADM', designation: 'Office Administrator', salary: 55000, type: 'full_time', bank: 'Cooperative', bank_branch: 'Thika', bank_code: '11', account: '4455006677', kra: 'X445500667Y', national_id: '66778899', nssf: 'NSSF-024', sha: 'SHA-024', phone: '+254711100024', dob: '1996-02-14', marital: 'single', county: 'Nyeri', hire: '2023-09-01' },
  { first_name: 'Charles', last_name: 'Odongo', gender: 'male', department: 'ADM', designation: 'Procurement Officer', salary: 85000, type: 'full_time', bank: 'Equity', bank_branch: 'Nyeri', bank_code: '11', account: '5566007788', kra: 'Y556600778Z', national_id: '77889900', nssf: 'NSSF-025', sha: 'SHA-025', phone: '+254722100025', dob: '1993-07-21', marital: 'married', county: 'Nyeri', hire: '2022-05-01' },
];

// ─── Main Seed Function ───────────────────────────────────────────────────
async function seed() {
  const client = await pool.connect();

  try {
    log('Starting database seed...');

    // ── Step 1: Ensure tables exist ──────────────────────────────────────
    log('Creating database tables if they do not exist...');
    await createTables();
    log('Tables ready.');

    // ── Step 2: Create Company ───────────────────────────────────────────
    log('Creating sample company...');
    const companyRes = await client.query(
      `INSERT INTO companies (name, pin, email, phone, address, city, county, postal_code, registration_number)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (pin) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [COMPANY.name, COMPANY.pin, COMPANY.email, COMPANY.phone, COMPANY.address, COMPANY.city, COMPANY.county, COMPANY.postal_code, COMPANY.registration_number]
    );
    const companyId = companyRes.rows[0].id;
    log(`Company created: ${COMPANY.name} (${companyId})`);

    // ── Step 3: Create Admin User ────────────────────────────────────────
    log('Creating admin user...');
    const adminPasswordHash = await bcrypt.hash('Admin@123', 12);
    const adminRes = await client.query(
      `INSERT INTO users (company_id, email, password_hash, role, is_active)
       VALUES ($1, 'admin@paykenya.co.ke', $2, 'super_admin', true)
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
       RETURNING id`,
      [companyId, adminPasswordHash]
    );
    const adminUserId = adminRes.rows[0].id;
    log('Admin user created: admin@paykenya.co.ke / Admin@123');

    // ── Step 4: Create Departments ───────────────────────────────────────
    log('Creating departments...');
    const deptIds = {};
    for (const dept of DEPARTMENTS) {
      const res = await client.query(
        `INSERT INTO departments (company_id, name, code, description)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (company_id, code) DO UPDATE SET name = EXCLUDED.name
         RETURNING id, code`,
        [companyId, dept.name, dept.code, dept.description]
      );
      deptIds[dept.code] = res.rows[0].id;
      log(`  Department: ${dept.name} (${dept.code})`);
    }

    // ── Step 5: Create Allowance Types ───────────────────────────────────
    log('Creating allowance types...');
    const allowanceIds = {};
    for (const alw of ALLOWANCE_TYPES) {
      const res = await client.query(
        `INSERT INTO allowances (company_id, name, code, description, type, default_amount, is_taxable, is_pensionable)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (company_id, code) DO UPDATE SET name = EXCLUDED.name
         RETURNING id, code`,
        [companyId, alw.name, alw.code, alw.description, alw.type, alw.default_amount, alw.is_taxable, alw.is_pensionable]
      );
      allowanceIds[alw.code] = res.rows[0].id;
      log(`  Allowance: ${alw.name}`);
    }

    // ── Step 6: Create Benefit Types ─────────────────────────────────────
    log('Creating benefit types...');
    const benefitIds = {};
    for (const ben of BENEFIT_TYPES) {
      const res = await client.query(
        `INSERT INTO benefits (company_id, name, code, description, type, taxable_value)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (company_id, code) DO UPDATE SET name = EXCLUDED.name
         RETURNING id, code`,
        [companyId, ben.name, ben.code, ben.description, ben.type, ben.taxable_value]
      );
      benefitIds[ben.code] = res.rows[0].id;
      log(`  Benefit: ${ben.name}`);
    }

    // ── Step 7: Create Employees ─────────────────────────────────────────
    log('Creating 25 employees...');
    const employeeIds = [];
    const employeesByDept = {};

    for (let i = 0; i < EMPLOYEES.length; i++) {
      const emp = EMPLOYEES[i];
      const empNumber = `EMP-${String(i + 1).padStart(4, '0')}`;
      const hireDate = randomDate(new Date('2020-01-01'), new Date('2024-12-31'));
      const dob = new Date(emp.dob);

      const res = await client.query(
        `INSERT INTO employees (
          company_id, employee_number, national_id, kra_pin,
          first_name, last_name, email, phone, date_of_birth,
          gender, marital_status, nationality, county,
          department_id, employment_type, employment_status,
          hire_date, basic_salary,
          bank_name, bank_branch, bank_account, bank_code,
          nssf_number, sha_number, payment_method
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9,
          $10, $11, $12, $13,
          $14, $15, 'active',
          $16, $17,
          $18, $19, $20, $21,
          $22, $23, 'bank_transfer'
        )
        ON CONFLICT (company_id, employee_number) DO UPDATE SET first_name = EXCLUDED.first_name
        RETURNING id`,
        [
          companyId, empNumber, emp.national_id, emp.kra,
          emp.first_name, emp.last_name,
          `${emp.first_name.toLowerCase()}.${emp.last_name.toLowerCase()}@paykenya.co.ke`,
          emp.phone, emp.dob,
          emp.gender, emp.marital, 'Kenyan', emp.county,
          deptIds[emp.department], emp.type,
          formatDate(hireDate), emp.salary,
          emp.bank, emp.bank_branch, emp.account, emp.bank_code,
          emp.nssf, emp.sha,
        ]
      );

      employeeIds.push({ id: res.rows[0].id, emp });
      if (!employeesByDept[emp.department]) employeesByDept[emp.department] = [];
      employeesByDept[emp.department].push({ id: res.rows[0].id, emp });
      log(`  Employee ${i + 1}/25: ${emp.first_name} ${emp.last_name} (${emp.designation})`);
    }

    // Set department heads (first employee in each department)
    log('Setting department heads...');
    for (const [code, emps] of Object.entries(employeesByDept)) {
      if (emps.length > 0) {
        await client.query(
          'UPDATE departments SET head_id = $1 WHERE id = $2',
          [emps[0].id, deptIds[code]]
        );
        log(`  ${code} head: ${emps[0].emp.first_name} ${emps[0].emp.last_name}`);
      }
    }

    // ── Step 8: Assign Allowances to Employees ───────────────────────────
    log('Assigning allowances to employees...');
    let allowanceCount = 0;
    for (const { id: empId, emp } of employeeIds) {
      // Housing: all full-time, contract employees
      if (emp.type !== 'casual') {
        const housingAmount = emp.salary >= 150000 ? 20000 : emp.salary >= 100000 ? 15000 : 10000;
        await client.query(
          `INSERT INTO employee_allowances (employee_id, allowance_id, amount)
           VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
          [empId, allowanceIds['HSE'], housingAmount]
        );
        allowanceCount++;
      }

      // Transport: all employees
      const transportAmount = emp.salary >= 150000 ? 12000 : emp.salary >= 100000 ? 8000 : 5000;
      await client.query(
        `INSERT INTO employee_allowances (employee_id, allowance_id, amount)
         VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
        [empId, allowanceIds['TRN'], transportAmount]
      );
      allowanceCount++;

      // Communication: management and IT
      if (['FIN', 'HRC', 'ITS', 'ADM'].includes(emp.department) && emp.salary >= 100000) {
        await client.query(
          `INSERT INTO employee_allowances (employee_id, allowance_id, amount)
           VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
          [empId, allowanceIds['COM'], 3000]
        );
        allowanceCount++;
      }

      // Medical: permanent employees only
      if (emp.type === 'full_time' && emp.salary >= 80000) {
        await client.query(
          `INSERT INTO employee_allowances (employee_id, allowance_id, amount)
           VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
          [empId, allowanceIds['MED'], 5000]
        );
        allowanceCount++;
      }

      // Risk: Operations employees
      if (emp.department === 'OPS') {
        await client.query(
          `INSERT INTO employee_allowances (employee_id, allowance_id, amount)
           VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
          [empId, allowanceIds['RSK'], 5000]
        );
        allowanceCount++;
      }
    }
    log(`Assigned ${allowanceCount} allowances.`);

    // ── Step 9: Assign Benefits to Employees ─────────────────────────────
    log('Assigning benefits to employees...');
    let benefitCount = 0;
    for (const { id: empId, emp } of employeeIds) {
      // Medical insurance: all full-time employees
      if (emp.type === 'full_time') {
        await client.query(
          `INSERT INTO employee_benefits (employee_id, benefit_id, taxable_value)
           VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
          [empId, benefitIds['INS-MED'], 8000]
        );
        benefitCount++;

        // Group life insurance: employees earning 80k+
        if (emp.salary >= 80000) {
          await client.query(
            `INSERT INTO employee_benefits (employee_id, benefit_id, taxable_value)
             VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
            [empId, benefitIds['INS-LIFE'], 3000]
          );
          benefitCount++;
        }

        // Company car: directors and managers (150k+)
        if (emp.salary >= 150000) {
          await client.query(
            `INSERT INTO employee_benefits (employee_id, benefit_id, taxable_value)
             VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
            [empId, benefitIds['CAR'], 15000]
          );
          benefitCount++;
        }
      }
    }
    log(`Assigned ${benefitCount} benefits.`);

    // ── Step 10: Create Payroll Periods ──────────────────────────────────
    log('Creating payroll periods...');

    // January 2026
    const janPeriodRes = await client.query(
      `INSERT INTO payroll_periods (company_id, name, start_date, end_date, pay_date, status)
       VALUES ($1, 'January 2026', '2026-01-01', '2026-01-31', '2026-01-28', 'closed')
       ON CONFLICT (company_id, start_date, end_date) DO UPDATE SET status = 'closed'
       RETURNING id`,
      [companyId]
    );
    const janPeriodId = janPeriodRes.rows[0].id;
    log('  Period: January 2026 (closed)');

    // February 2026
    const febPeriodRes = await client.query(
      `INSERT INTO payroll_periods (company_id, name, start_date, end_date, pay_date, status)
       VALUES ($1, 'February 2026', '2026-02-01', '2026-02-28', '2026-02-27', 'closed')
       ON CONFLICT (company_id, start_date, end_date) DO UPDATE SET status = 'closed'
       RETURNING id`,
      [companyId]
    );
    const febPeriodId = febPeriodRes.rows[0].id;
    log('  Period: February 2026 (closed)');

    // ── Step 11: Create Payroll Runs ─────────────────────────────────────
    log('Creating payroll runs...');

    // January 2026 - draft
    const janRunRes = await client.query(
      `INSERT INTO payroll_runs (company_id, period_id, run_number, status, notes)
       VALUES ($1, $2, 'PR-202601-0001', 'draft', 'January 2026 payroll - Draft')
       ON CONFLICT (company_id, period_id, run_number) DO UPDATE SET status = 'draft'
       RETURNING id`,
      [companyId, janPeriodId]
    );
    const janRunId = janRunRes.rows[0].id;
    log('  Run: PR-202601-0001 (January 2026 - draft)');

    // February 2026 - processed
    const febRunRes = await client.query(
      `INSERT INTO payroll_runs (company_id, period_id, run_number, status, notes, processed_at)
       VALUES ($1, $2, 'PR-202602-0001', 'processed', 'February 2026 payroll - Processed', NOW())
       ON CONFLICT (company_id, period_id, run_number) DO UPDATE SET status = 'processed'
       RETURNING id`,
      [companyId, febPeriodId]
    );
    const febRunId = febRunRes.rows[0].id;
    log('  Run: PR-202602-0001 (February 2026 - processed)');

    // ── Step 12: Process Payroll for February and Create Payslips ────────
    log('Processing payroll for February 2026...');
    let totalGross = 0;
    let totalDeductions = 0;
    let totalNet = 0;
    let totalEmployerCost = 0;
    let payslipCount = 0;

    for (const { id: empId, emp } of employeeIds) {
      // Fetch employee allowances
      const allowancesRes = await client.query(
        `SELECT a.name, a.code, ea.amount, a.is_taxable
         FROM employee_allowances ea
         JOIN allowances a ON a.id = ea.allowance_id
         WHERE ea.employee_id = $1 AND ea.is_active = true`,
        [empId]
      );

      // Fetch employee benefits
      const benefitsRes = await client.query(
        `SELECT b.name, b.code, eb.taxable_value
         FROM employee_benefits eb
         JOIN benefits b ON b.id = eb.benefit_id
         WHERE eb.employee_id = $1 AND eb.is_active = true`,
        [empId]
      );

      // Use the payroll calculator
      const result = processPayroll(
        {
          id: empId,
          employee_number: empNumber(emp),
          first_name: emp.first_name,
          middle_name: '',
          last_name: emp.last_name,
          basic_salary: emp.salary,
          department_name: DEPARTMENTS.find(d => d.code === emp.department).name,
          designation_name: emp.designation,
          insurance_premium: 8000 * 12,
          retirement_contribution: 0,
          is_disabled: false,
          has_mortgage: false,
        },
        {
          allowances: allowancesRes.rows,
          deductions: [],
          benefits: benefitsRes.rows,
          overtimeHours: 0,
          leaveDays: 0,
        }
      );

      // Insert payslip
      await client.query(
        `INSERT INTO payslips (
          payroll_run_id, employee_id, employee_number, employee_name,
          department, designation,
          period_start, period_end, pay_date,
          basic_salary, overtime_amount, leave_pay_amount,
          total_allowances, gross_salary,
          nssf_employee, sha_employee, housing_levy_employee,
          paye, personal_relief, insurance_relief,
          total_statutory_deductions,
          total_custom_deductions, total_deductions, net_salary,
          nssf_employer, sha_employer, housing_levy_employer,
          total_employer_contribution, total_employer_cost,
          allowances_detail, deductions_detail, benefits_detail
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          '2026-02-01', '2026-02-28', '2026-02-27',
          $7, $8, $9,
          $10, $11,
          $12, $13, $14,
          $15, $16, $17,
          $18,
          $19, $20, $21,
          $22, $23, $24,
          $25, $26,
          $27, $28, $29
        )
        ON CONFLICT (payroll_run_id, employee_id) DO NOTHING`,
        [
          febRunId, empId, empNumber(emp),
          `${emp.first_name} ${emp.last_name}`,
          DEPARTMENTS.find(d => d.code === emp.department).name,
          emp.designation,
          result.basicSalary, result.overtimePay, result.leavePay,
          result.allowances.total, result.grossSalary,
          result.nssf.totalEmployee, result.sha.employee, result.housingLevy.employee,
          result.paye, result.reliefs.personalRelief, result.reliefs.insuranceRelief,
          result.totalStatutoryDeductions,
          result.customDeductions.total, result.totalDeductions, result.netSalary,
          result.employerContributions.nssf, result.employerContributions.sha, result.employerContributions.housingLevy,
          result.employerContributions.total, result.totalEmployerCost,
          JSON.stringify(result.allowances.detail),
          JSON.stringify(result.customDeductions.detail),
          JSON.stringify(result.benefits.detail),
        ]
      );

      totalGross += result.grossSalary;
      totalDeductions += result.totalDeductions;
      totalNet += result.netSalary;
      totalEmployerCost += result.totalEmployerCost;
      payslipCount++;
    }

    // Update payroll run totals
    await client.query(
      `UPDATE payroll_runs SET
        total_gross = $1, total_deductions = $2, total_net = $3,
        total_employer_cost = $4, employee_count = $5
       WHERE id = $6`,
      [totalGross, totalDeductions, totalNet, totalEmployerCost, payslipCount, febRunId]
    );
    log(`Processed ${payslipCount} payslips for February 2026.`);
    log(`  Total Gross: KES ${totalGross.toLocaleString()}`);
    log(`  Total Deductions: KES ${totalDeductions.toLocaleString()}`);
    log(`  Total Net Pay: KES ${totalNet.toLocaleString()}`);
    log(`  Total Employer Cost: KES ${totalEmployerCost.toLocaleString()}`);

    // ── Step 13: Create Leave Requests ───────────────────────────────────
    log('Creating leave requests...');
    const leaveRequests = [
      { empIdx: 0, type: 'Annual Leave', start: '2026-01-05', end: '2026-01-16', days: 10, status: 'approved', reason: 'Family vacation to Mombasa' },
      { empIdx: 1, type: 'Sick Leave', start: '2026-02-10', end: '2026-02-12', days: 3, status: 'approved', reason: 'Medical appointment and recovery' },
      { empIdx: 3, type: 'Annual Leave', start: '2026-03-01', end: '2026-03-14', days: 10, status: 'pending', reason: 'Personal travel' },
      { empIdx: 5, type: 'Maternity Leave', start: '2026-04-01', end: '2026-06-30', days: 90, status: 'pending', reason: 'Maternity leave as per Employment Act' },
      { empIdx: 8, type: 'Annual Leave', start: '2026-02-20', end: '2026-02-28', days: 7, status: 'approved', reason: 'Wedding preparations' },
      { empIdx: 10, type: 'Sick Leave', start: '2026-01-20', end: '2026-01-22', days: 3, status: 'approved', reason: 'Flu recovery' },
      { empIdx: 15, type: 'Compassionate Leave', start: '2026-02-05', end: '2026-02-07', days: 3, status: 'approved', reason: 'Family emergency' },
      { empIdx: 18, type: 'Annual Leave', start: '2026-05-01', end: '2026-05-10', days: 8, status: 'pending', reason: 'Easter holidays extension' },
      { empIdx: 20, type: 'Paternity Leave', start: '2026-03-01', end: '2026-03-14', days: 14, status: 'approved', reason: 'Paternity leave' },
      { empIdx: 22, type: 'Study Leave', start: '2026-06-01', end: '2026-06-05', days: 5, status: 'pending', reason: 'Professional certification exam' },
    ];

    for (const lr of leaveRequests) {
      const emp = employeeIds[lr.empIdx];
      const adminEmpId = employeeIds[0].id;
      await client.query(
        `INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, days, reason, status, approved_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT DO NOTHING`,
        [emp.id, lr.type, lr.start, lr.end, lr.days, lr.reason, lr.status, lr.status === 'approved' ? adminEmpId : null]
      );
    }
    log(`Created ${leaveRequests.length} leave requests.`);

    // ── Step 14: Create Leave Balances ───────────────────────────────────
    log('Creating leave balances...');
    let balanceCount = 0;
    for (const { id: empId } of employeeIds) {
      for (const lt of LEAVE_TYPES) {
        const taken = Math.floor(Math.random() * Math.min(lt.entitled, 8));
        await client.query(
          `INSERT INTO leave_balances (employee_id, leave_type, year, entitled, taken, carried_over, balance)
           VALUES ($1, $2, 2026, $3, $4, $5, $6)
           ON CONFLICT (employee_id, leave_type, year) DO NOTHING`,
          [empId, lt.code, lt.entitled, taken, 0, lt.entitled - taken]
        );
        balanceCount++;
      }
    }
    log(`Created ${balanceCount} leave balance records.`);

    // ── Step 15: Create System Settings ──────────────────────────────────
    log('Creating system settings...');
    const settings = [
      { key: 'tax', value: { personal_relief: 2880, insurance_relief_rate: 0.15, insurance_relief_max: 5000 } },
      { key: 'nssf', value: { lower_limit: 7000, upper_limit: 36000, employee_rate: 0.06, employer_rate: 0.06 } },
      { key: 'sha', value: { employee_rate: 0.0275, employer_rate: 0.0275 } },
      { key: 'housing_levy', value: { employee_rate: 0.015, employer_rate: 0.015 } },
      { key: 'payroll', value: { working_days_per_month: 22, working_hours_per_day: 8, pay_frequency: 'monthly' } },
      { key: 'company', value: { name: COMPANY.name, pin: COMPANY.pin, address: COMPANY.address, city: COMPANY.city, county: COMPANY.county } },
    ];

    for (const s of settings) {
      await client.query(
        `INSERT INTO system_settings (company_id, setting_key, setting_value, description)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (company_id, setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value`,
        [companyId, s.key, JSON.stringify(s.value), `System setting: ${s.key}`]
      );
    }
    log('System settings created.');

    // ── Step 16: Summary ─────────────────────────────────────────────────
    log('');
    log('=== SEED COMPLETE ===');
    log(`Company: ${COMPANY.name}`);
    log(`Admin Login: admin@paykenya.co.ke / Admin@123`);
    log(`Departments: ${DEPARTMENTS.length}`);
    log(`Employees: ${employeeIds.length}`);
    log(`Payroll Runs: 2 (January draft, February processed)`);
    log(`Payslips: ${payslipCount} (February 2026)`);
    log(`Leave Requests: ${leaveRequests.length}`);
    log(`Benefits Assigned: ${benefitCount}`);
    log('');

  } catch (error) {
    log('SEED FAILED!');
    console.error(error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

function empNumber(emp) {
  const idx = EMPLOYEES.indexOf(emp);
  return `EMP-${String(idx + 1).padStart(4, '0')}`;
}

// ─── Run ──────────────────────────────────────────────────────────────────
seed()
  .then(() => {
    log('Seed completed successfully!');
    process.exit(0);
  })
  .catch((err) => {
    log('Seed failed with error:');
    console.error(err);
    process.exit(1);
  });
