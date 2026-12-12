import { Component, OnInit, inject } from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  FinanceApi,
  PayrollEmployee,
  EmployeePayload,
  EventAllowance,
  PayrollRunSummary,
  PayrollRun,
  PayrollItem
} from '../services/finance-api';

@Component({
  selector: 'app-payroll',
  imports: [DecimalPipe, DatePipe, FormsModule],
  templateUrl: './payroll.html',
  styleUrl: './payroll.scss'
})
export class Payroll implements OnInit {

  private readonly financeApi = inject(FinanceApi);

  staff: PayrollEmployee[] = [];
  payrollRuns: PayrollRunSummary[] = [];
  selectedRun: PayrollRun | null = null;

  loading = false;
  saving = false;
  error = '';
  successMessage = '';

  selectedMonth = new Date().toLocaleDateString('en-CA').slice(0, 7);

  showStaffForm = false;
  editingStaffId: string | null = null;

  formName = '';
  formPosition = '';
  formSalary = 0;
  formAllowances = 0;
  formDeductions = 0;

  showEventForm = false;
  selectedStaffId = '';
  eventName = '';
  eventAmount = 0;

  showPaymentForm = false;
  selectedPaymentItem: PayrollItem | null = null;
  paymentAmount = 0;
  paymentDate = new Date().toLocaleDateString('en-CA');
  paymentMethod = 'Bank Transfer';
  paymentReference = '';
  paymentNotes = '';

  ngOnInit(): void {
    void this.loadData();
  }

  async loadData(): Promise<void> {
    this.loading = true;
    this.error = '';

    try {
      const [staff, runs] = await Promise.all([
        this.financeApi.getEmployees(),
        this.financeApi.getPayrollRuns()
      ]);

      this.staff = staff;
      this.payrollRuns = runs;

    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'Unable to load payroll data.';
    } finally {
      this.loading = false;
    }
  }

  async loadStaff(): Promise<void> {
    this.staff = await this.financeApi.getEmployees();
  }

  async loadRuns(): Promise<void> {
    this.payrollRuns = await this.financeApi.getPayrollRuns();
  }

  getEventAllowance(member: PayrollEmployee): number {
    return member.eventAllowances
      .filter(a => a.month === this.selectedMonth)
      .reduce((total, a) => total + a.amount, 0);
  }

  getNetSalary(member: PayrollEmployee): number {
    return Math.round((
      member.basicSalary +
      member.allowances +
      this.getEventAllowance(member) -
      member.deductions
    ) * 100) / 100;
  }

  get hasNoEventAllowances(): boolean {
    return this.staff.every(
      member => member.eventAllowances.length === 0
    );
  }

  get totalStaff(): number {
    return this.staff.length;
  }

  get totalAllowances(): number {
    return this.staff.reduce(
      (total, s) => total + s.allowances + this.getEventAllowance(s), 0
    );
  }

  get totalDeductions(): number {
    return this.staff.reduce(
      (total, s) => total + s.deductions, 0
    );
  }

  get totalPayroll(): number {
    return this.staff.reduce(
      (total, s) => total + this.getNetSalary(s), 0
    );
  }

  get existingMonthlyRun(): PayrollRunSummary | undefined {
    return this.payrollRuns.find(
      run => run.month === this.selectedMonth
    );
  }

  get paymentRemaining(): number {
    if (!this.selectedPaymentItem) return 0;
    return this.selectedPaymentItem.remainingAmount;
  }

  // ==================== EMPLOYEE MANAGEMENT ====================

  openAddStaff(): void {
    this.editingStaffId = null;
    this.formName = '';
    this.formPosition = '';
    this.formSalary = 0;
    this.formAllowances = 0;
    this.formDeductions = 0;
    this.error = '';
    this.successMessage = '';
    this.showStaffForm = true;
  }

  editStaff(member: PayrollEmployee): void {
    this.editingStaffId = member.id;
    this.formName = member.name;
    this.formPosition = member.position;
    this.formSalary = member.basicSalary;
    this.formAllowances = member.allowances;
    this.formDeductions = member.deductions;
    this.error = '';
    this.showStaffForm = true;
  }

  async saveStaff(): Promise<void> {
    const amounts = [
      this.formSalary,
      this.formAllowances,
      this.formDeductions
    ];

    if (
      !this.formName.trim() ||
      !this.formPosition.trim() ||
      amounts.some(n => !Number.isFinite(n) || n < 0) ||
      this.formDeductions > this.formSalary + this.formAllowances
    ) {
      this.error = 'Enter valid staff information. Deductions cannot exceed salary plus regular allowances.';
      return;
    }

    if (this.saving) return;

    this.saving = true;
    this.error = '';
    this.successMessage = '';

    const payload: EmployeePayload = {
      name: this.formName.trim(),
      position: this.formPosition.trim(),
      basicSalary: this.formSalary,
      allowances: this.formAllowances,
      deductions: this.formDeductions
    };

    try {
      if (this.editingStaffId) {
        const existing = this.staff.find(
          s => s.id === this.editingStaffId
        );

        if (!existing) throw new Error('Staff member not found.');

        await this.financeApi.updateEmployee(
          existing.databaseId,
          payload
        );
      } else {
        await this.financeApi.createEmployee(payload);
      }

      await this.loadStaff();

      this.showStaffForm = false;
      this.editingStaffId = null;
      this.successMessage = 'Staff information saved successfully.';

    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'Unable to save staff information.';
    } finally {
      this.saving = false;
    }
  }

  // ==================== EVENT ALLOWANCES ====================

  async addEventAllowance(): Promise<void> {
    const member = this.staff.find(
      s => s.id === this.selectedStaffId
    );

    if (
      !member ||
      !this.eventName.trim() ||
      !Number.isFinite(this.eventAmount) ||
      this.eventAmount <= 0 ||
      !this.selectedMonth
    ) {
      this.error = 'Please enter valid event allowance details.';
      return;
    }

    if (this.saving) return;

    this.saving = true;
    this.error = '';

    const allowance: EventAllowance = {
      eventName: this.eventName.trim(),
      amount: this.eventAmount,
      month: this.selectedMonth
    };

    try {
      await this.financeApi.addEventAllowance(
        member.databaseId,
        allowance
      );

      await this.loadStaff();

      this.selectedStaffId = '';
      this.eventName = '';
      this.eventAmount = 0;
      this.showEventForm = false;
      this.successMessage = 'Event allowance saved successfully.';

    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'Unable to add event allowance.';
    } finally {
      this.saving = false;
    }
  }

  // ==================== GENERATE PAYROLL ====================

  async generatePayroll(): Promise<void> {
    if (this.saving || this.existingMonthlyRun) return;

    if (!confirm(
      `Generate payroll for ${this.selectedMonth}? This will create a permanent monthly salary snapshot.`
    )) return;

    this.saving = true;
    this.error = '';
    this.successMessage = '';

    try {
      const run = await this.financeApi.generatePayroll(
        this.selectedMonth
      );

      this.selectedRun = run;
      await this.loadRuns();

      this.successMessage =
        `Payroll for ${this.selectedMonth} generated successfully.`;

    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'Unable to generate payroll.';
    } finally {
      this.saving = false;
    }
  }

  // ==================== PAYROLL HISTORY ====================

  async viewPayrollRun(id: number): Promise<void> {
    this.loading = true;
    this.error = '';

    try {
      this.selectedRun = await this.financeApi.getPayrollRun(id);
    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'Unable to load payroll details.';
    } finally {
      this.loading = false;
    }
  }

  closePayrollDetails(): void {
    this.selectedRun = null;
    this.closePaymentForm();
  }

  // ==================== SALARY PAYMENTS ====================

  openPaymentForm(item: PayrollItem): void {
    if (item.remainingAmount <= 0) return;

    this.selectedPaymentItem = item;
    this.paymentAmount = item.remainingAmount;
    this.paymentDate = new Date().toLocaleDateString('en-CA');
    this.paymentMethod = 'Bank Transfer';
    this.paymentReference = '';
    this.paymentNotes = '';
    this.error = '';
    this.showPaymentForm = true;
  }

  closePaymentForm(): void {
    this.showPaymentForm = false;
    this.selectedPaymentItem = null;
  }

  async recordSalaryPayment(): Promise<void> {
    const item = this.selectedPaymentItem;

    if (!item || this.saving) return;

    if (
      !Number.isFinite(this.paymentAmount) ||
      this.paymentAmount <= 0 ||
      this.paymentAmount > item.remainingAmount ||
      !this.paymentDate ||
      !this.paymentMethod
    ) {
      this.error = 'Enter a valid payment amount and payment details.';
      return;
    }

    this.saving = true;
    this.error = '';

    try {
      await this.financeApi.recordSalaryPayment(item.id, {
        amount: this.paymentAmount,
        paid_at: this.paymentDate,
        payment_method: this.paymentMethod,
        reference_number: this.paymentReference.trim(),
        notes: this.paymentNotes.trim()
      });

      const runId = this.selectedRun?.id;

      this.closePaymentForm();

      if (runId) {
        this.selectedRun = await this.financeApi.getPayrollRun(runId);
      }

      await this.loadRuns();

      this.successMessage = 'Salary payment recorded successfully.';

    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'Unable to record salary payment.';
    } finally {
      this.saving = false;
    }
  }

  // ==================== EXPORT REPORT ====================

  exportReport(): void {
    const report = {
      month: this.selectedMonth,
      generatedAt: new Date().toISOString(),
      staff: this.staff.map(member => ({
        id: member.id,
        name: member.name,
        position: member.position,
        basicSalary: member.basicSalary,
        allowances: member.allowances,
        eventAllowances: member.eventAllowances.filter(
          a => a.month === this.selectedMonth
        ),
        deductions: member.deductions,
        netSalary: this.getNetSalary(member)
      })),
      totalStaff: this.totalStaff,
      totalAllowances: this.round(this.totalAllowances),
      totalDeductions: this.round(this.totalDeductions),
      totalPayroll: this.round(this.totalPayroll)
    };

    const file = new Blob(
      [JSON.stringify(report, null, 2)],
      { type: 'application/json' }
    );

    const url = URL.createObjectURL(file);
    const link = document.createElement('a');

    link.href = url;
    link.download = `payroll-${this.selectedMonth}.json`;
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  private round(value: number): number {
    return Math.round(value * 100) / 100;
  }
}
