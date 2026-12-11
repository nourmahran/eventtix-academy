import { TestBed } from '@angular/core/testing';
import { FinanceApi } from './services/finance-api';
import { StudentFees } from './student-fees/student-fees';
import { Payroll } from './payroll/payroll';
import { EventFinance } from './event-finance/event-finance';
import { AuthService } from '../../core/auth/auth.service';
import { EventService } from '../events/services/event';
import { BookingStorage } from '../events/services/booking-storage';

describe('Finance persistence', () => {
  let api: jasmine.SpyObj<FinanceApi>;

  let students: any[];
  let invoices: any[];
  let payments: any[];
  let staff: any[];

  const student = {
    id: '2024001',
    studentFeeId: 1,
    name: 'Test Student',
    totalFees: 20000,
    paidAmount: 10000,
    remaining: 10000,
    status: 'Partial' as const,
    userId: null
  };

  beforeEach(() => {
    localStorage.removeItem('eventtix.event-finance.v1');

    students = [{ ...student }];
    invoices = [];
    payments = [];
    staff = [];

    api = jasmine.createSpyObj<FinanceApi>('FinanceApi', [
      'getStudents',
      'getStudent',
      'createInvoice',
      'recordPayment',
      'linkAccount',
      'getEmployees',
      'createEmployee',
      'updateEmployee',
      'addEventAllowance',
      'getPayrollRuns',
      'generatePayroll',
      'getPayrollRun',
      'recordSalaryPayment'
    ]);

    // Student fees API mocks
    api.getStudents.and.callFake(async () => students);

    api.getStudent.and.callFake(async () => ({
      student: students[0],
      invoices: [...invoices],
      payments: [...payments]
    }));

    api.createInvoice.and.callFake(async data => {
      const invoice = {
        id: invoices.length + 1,
        student_fee_id: data.student_fee_id,
        invoice_number: `INV-${invoices.length + 1}`,
        description: data.description,
        amount: data.amount,
        due_date: data.due_date,
        status: 'Unpaid' as const
      };

      invoices.push(invoice);
      return invoice;
    });

    api.recordPayment.and.callFake(async (invoiceId, data) => {
      payments.push({
        id: payments.length + 1,
        invoice_id: invoiceId,
        payment_number: `PAY-${payments.length + 1}`,
        amount: data.amount,
        payment_date: data.payment_date,
        payment_method: data.payment_method
      });

      const invoice = invoices.find(i => i.id === invoiceId);

      if (invoice) {
        const paid = payments
          .filter(p => p.invoice_id === invoiceId)
          .reduce((sum, p) => sum + p.amount, 0);

        invoice.status = paid >= invoice.amount ? 'Paid' : 'Partial';
      }
    });

    api.linkAccount.and.callFake(async (studentFeeId, username) => {
      const record = students.find(
        s => s.studentFeeId === studentFeeId
      );

      if (record) {
        record.userId = username.trim() ? 123 : null;
      }
    });

    // Payroll API mocks
    api.getEmployees.and.callFake(async () => staff);

    api.createEmployee.and.callFake(async data => {
      const employee = {
        id: String(staff.length + 1),
        databaseId: staff.length + 1,
        ...data,
        eventAllowances: []
      };

      staff.push(employee);
      return employee;
    });

    api.addEventAllowance.and.callFake(async (databaseId, allowance) => {
      const employee = staff.find(
        s => s.databaseId === databaseId
      );

      if (employee) {
        employee.eventAllowances.push({ ...allowance });
      }
    });

    api.getPayrollRuns.and.resolveTo([]);

    TestBed.configureTestingModule({
      providers: [
        { provide: FinanceApi, useValue: api },
        EventService,
        BookingStorage,
        AuthService
      ]
    });

    spyOn(window, 'alert');
  });

  afterEach(() => {
    localStorage.removeItem('eventtix.event-finance.v1');
  });

  function createStudentFees(): StudentFees {
    return TestBed.runInInjectionContext(
      () => new StudentFees()
    );
  }

  function createPayroll(): Payroll {
    return TestBed.runInInjectionContext(
      () => new Payroll()
    );
  }

  // 1. Student invoices and payments
  it('persists invoices and payments through the API', async () => {
    const fees = createStudentFees();

    await fees.loadData();

    fees.invoiceStudentId = '2024001';
    fees.invoiceDescription = 'Tuition';
    fees.invoiceAmount = 1000;
    fees.invoiceDueDate = '2026-12-01';

    await fees.createInvoice();

    expect(invoices.length).toBe(1);

    const invoiceId = invoices[0].id;

    await fees.recordPayment(invoiceId);

    expect(payments.length).toBe(1);
    expect(invoices[0].status).toBe('Paid');

    const reloaded = createStudentFees();
    await reloaded.loadData();

    reloaded.viewStudent('2024001');

    expect(reloaded.studentInvoices.length).toBe(1);
    expect(reloaded.studentPayments.length).toBe(1);
    expect(reloaded.studentInvoices[0].status).toBe('Paid');
  });

  // 2. API failure and rollback
  it('does not mutate invoice data when the API rejects a mutation', async () => {
    const fees = createStudentFees();

    await fees.loadData();

    fees.invoiceStudentId = '2024001';
    fees.invoiceDescription = 'Tuition';
    fees.invoiceAmount = 1000;
    fees.invoiceDueDate = '2026-12-01';

    api.createInvoice.and.rejectWith(
      new Error('Server error')
    );

    await fees.createInvoice();

    expect(invoices.length).toBe(0);
    expect(fees.invoices.length).toBe(0);
    expect(fees.error).toBeTruthy();
  });

  // 3. Staff and monthly event allowances
  it('persists staff and monthly event allowances through the API', async () => {
    const payroll = createPayroll();

    payroll.formName = 'Test Staff';
    payroll.formPosition = 'Guide';
    payroll.formSalary = 5000;

    await payroll.saveStaff();

    expect(staff.length).toBe(1);

    const employee = staff[0];

    payroll.selectedStaffId = employee.id;
    payroll.selectedMonth = '2026-12';
    payroll.eventName = 'Conference';
    payroll.eventAmount = 300;

    await payroll.addEventAllowance();

    const reloaded = createPayroll();
    await reloaded.loadData();

    reloaded.selectedMonth = '2026-12';

    const reloadedEmployee = reloaded.staff[0];

    expect(
      reloaded.getNetSalary(reloadedEmployee)
    ).toBe(5300);

    reloaded.selectedMonth = '2026-11';

    expect(
      reloaded.getNetSalary(reloadedEmployee)
    ).toBe(5000);
  });

  // 4. Student account linking and unlinking
  it('links and unlinks a registered student account through the API', async () => {
    const fees = createStudentFees();

    await fees.loadData();

    fees.viewStudent('2024001');
    fees.accountUsername = 'test_student';

    await fees.linkAccount();

    expect(api.linkAccount).toHaveBeenCalledWith(
      1,
      'test_student'
    );

    expect(fees.accountLinkMessage).toContain(
      'linked successfully'
    );

    expect(students[0].userId).toBe(123);

    // Unlink the account
    fees.accountUsername = '';

    await fees.linkAccount();

    expect(api.linkAccount).toHaveBeenCalledWith(1, '');

    expect(fees.accountLinkMessage).toContain(
      'removed successfully'
    );

    expect(students[0].userId).toBeNull();
  });

  // 5. Event expenses
  it('persists event expenses without replacing original budgets', () => {
    TestBed.inject(AuthService).startDemo('accounting');

    const finance = TestBed.runInInjectionContext(
      () => new EventFinance()
    );

    finance.selectedEventId = 'event-1';
    finance.transactionDescription = 'Venue';
    finance.transactionAmount = 500;

    finance.addTransaction();

    const next = TestBed.runInInjectionContext(
      () => new EventFinance()
    );

    expect(
      next.events.find(e => e.id === 'event-1')?.expenses[0].amount
    ).toBe(500);

    expect(
      next.events.some(e => e.id === 'EV001')
    ).toBeTrue();
  });
});
