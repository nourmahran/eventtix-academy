
import { Injectable, inject } from '@angular/core';
import {
  HttpClient,
  HttpErrorResponse,
  HttpHeaders
} from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

// ==================== STUDENT FEES TYPES ====================

export interface FinanceStudent {
  id: string;
  studentFeeId: number;
  name: string;
  totalFees: number;
  paidAmount: number;
  remaining: number;
  status: 'Paid' | 'Partial' | 'Unpaid';
  userId: number | null;
}

export interface FinanceInvoice {
  id: number;
  student_fee_id: number;
  invoice_number: string;
  description: string;
  amount: number;
  due_date: string;
  status: 'Unpaid' | 'Partial' | 'Paid';
}

export interface FinancePayment {
  id: number;
  invoice_id: number;
  payment_number: string;
  amount: number;
  payment_date: string;
  payment_method: string;
}

export interface FinanceStudentDetail {
  student: FinanceStudent;
  invoices: FinanceInvoice[];
  payments: FinancePayment[];
}

export interface ApiDepartment {
  id: number;
  name: string;
  transactions: { id: number; type: 'income' | 'expense'; description: string; amount: number }[];
}

export interface ApiEventFinance {
  id: number;
  name: string;
  ticketRevenue: number;
  sponsorship: number;
  otherIncome: number;
  expenses: { description: string; amount: number }[];
}

// ==================== PAYROLL EMPLOYEE TYPES ====================

export interface EventAllowance {
  id?: number;
  eventName: string;
  amount: number;
  month: string;
}

export interface PayrollEmployee {
  id: string;
  databaseId: number;
  name: string;
  position: string;
  basicSalary: number;
  allowances: number;
  deductions: number;
  eventAllowances: EventAllowance[];
}

export interface EmployeePayload {
  name: string;
  position: string;
  basicSalary: number;
  allowances: number;
  deductions: number;
}

// ==================== PAYROLL RUN TYPES ====================

export interface PayrollRunSummary {
  id: number;
  month: string;
  totalEmployees: number;
  totalBasicSalary: number;
  totalAllowances: number;
  totalDeductions: number;
  totalNetSalary: number;
  status: string;
  generatedAt: string | null;
  itemsCount: number;
}

export interface SalaryPayment {
  id: number;
  payroll_item_id: number;
  amount: number;
  paid_at: string;
  payment_method: string;
  reference_number: string | null;
  notes: string | null;
}

export interface PayrollItem {
  id: number;
  employeeId: number | null;
  employeeNumber: string;
  employeeName: string;
  position: string;
  basicSalary: number;
  regularAllowances: number;
  eventAllowances: number;
  deductions: number;
  netSalary: number;
  paidAmount: number;
  remainingAmount: number;
  paymentStatus: 'Pending' | 'Partial' | 'Paid';
  payments: SalaryPayment[];
}

export interface PayrollRun {
  id: number;
  month: string;
  totalEmployees: number;
  totalBasicSalary: number;
  totalAllowances: number;
  totalDeductions: number;
  totalNetSalary: number;
  status: string;
  generatedAt: string | null;
  items: PayrollItem[];
}

// ==================== FINANCE API SERVICE ====================

@Injectable({
  providedIn: 'root'
})
export class FinanceApi {

  private readonly http = inject(HttpClient);

  private readonly baseUrl = '';

  // ==================== STUDENT FEES ====================

  async getStudents(): Promise<FinanceStudent[]> {
    return this.request<FinanceStudent[]>(
      'GET',
      '/api/finance/students'
    );
  }

  async getStudent(studentFeeId: number): Promise<FinanceStudentDetail> {
    return this.request<FinanceStudentDetail>(
      'GET',
      `/api/finance/students/${studentFeeId}`
    );
  }

  async createInvoice(data: {
    student_fee_id: number;
    description: string;
    amount: number;
    due_date: string;
  }): Promise<FinanceInvoice> {
    return this.request<FinanceInvoice>(
      'POST',
      '/api/finance/invoices',
      data
    );
  }

  async recordPayment(
    invoiceId: number,
    data: {
      amount: number;
      payment_date: string;
      payment_method: string;
    }
  ): Promise<unknown> {
    return this.request(
      'POST',
      `/api/finance/invoices/${invoiceId}/payments`,
      data
    );
  }

  async linkAccount(
    studentFeeId: number,
    username: string
  ): Promise<unknown> {
    return this.request(
      'POST',
      `/api/finance/students/${studentFeeId}/link-account`,
      { username: username.trim() || null }
    );
  }

  // ==================== DEPARTMENT BUDGETS AND EVENT FINANCE ====================

  async getDepartments(): Promise<ApiDepartment[]> {
    return this.request<ApiDepartment[]>('GET', '/api/finance/departments');
  }

  async createDepartment(name: string): Promise<ApiDepartment> {
    return this.request<ApiDepartment>('POST', '/api/finance/departments', { name });
  }

  async addDepartmentTransaction(
    departmentId: number,
    data: { type: 'income' | 'expense'; description: string; amount: number }
  ): Promise<ApiDepartment> {
    return this.request<ApiDepartment>('POST', `/api/finance/departments/${departmentId}/transactions`, data);
  }

  async getEventFinance(): Promise<ApiEventFinance[]> {
    return this.request<ApiEventFinance[]>('GET', '/api/finance/event-finance');
  }

  async addEventEntry(
    eventId: number,
    data: { type: 'expense' | 'sponsor' | 'income'; description: string; amount: number }
  ): Promise<ApiEventFinance[]> {
    return this.request<ApiEventFinance[]>('POST', `/api/finance/event-finance/${eventId}/entries`, data);
  }

  // ==================== PAYROLL EMPLOYEES ====================

  async getEmployees(): Promise<PayrollEmployee[]> {
    const result = await this.request<{ staff: PayrollEmployee[] }>(
      'GET',
      '/api/finance/payroll'
    );

    return result.staff;
  }

  async createEmployee(
    data: EmployeePayload
  ): Promise<PayrollEmployee> {
    const result = await this.request<{ staff: PayrollEmployee }>(
      'POST',
      '/api/finance/payroll/employees',
      data
    );

    return result.staff;
  }

  async updateEmployee(
    databaseId: number,
    data: EmployeePayload
  ): Promise<PayrollEmployee> {
    const result = await this.request<{ staff: PayrollEmployee }>(
      'PUT',
      `/api/finance/payroll/employees/${databaseId}`,
      data
    );

    return result.staff;
  }

  async addEventAllowance(
    databaseId: number,
    data: EventAllowance
  ): Promise<void> {
    await this.request(
      'POST',
      `/api/finance/payroll/employees/${databaseId}/event-allowances`,
      {
        eventName: data.eventName,
        amount: data.amount,
        month: data.month
      }
    );
  }

  // ==================== PAYROLL RUNS ====================

  // Generate and save monthly payroll.

  async generatePayroll(month: string): Promise<PayrollRun> {
    const result = await this.request<{ payroll: PayrollRun }>(
      'POST',
      '/api/finance/payroll/runs',
      { month }
    );

    return result.payroll;
  }

  // Get all previous payroll runs.

  async getPayrollRuns(): Promise<PayrollRunSummary[]> {
    const result = await this.request<{
      runs: Array<{
        id: number;
        month: string;
        total_employees: number;
        total_basic_salary: number;
        total_allowances: number;
        total_deductions: number;
        total_net_salary: number;
        status: string;
        generated_at: string | null;
        items_count: number;
      }>;
    }>(
      'GET',
      '/api/finance/payroll/runs'
    );

    return result.runs.map(run => ({
      id: run.id,
      month: run.month,
      totalEmployees: run.total_employees,
      totalBasicSalary: Number(run.total_basic_salary),
      totalAllowances: Number(run.total_allowances),
      totalDeductions: Number(run.total_deductions),
      totalNetSalary: Number(run.total_net_salary),
      status: run.status,
      generatedAt: run.generated_at,
      itemsCount: run.items_count
    }));
  }

  // Get one payroll run with employee snapshots and payments.

  async getPayrollRun(id: number): Promise<PayrollRun> {
    const result = await this.request<{ payroll: PayrollRun }>(
      'GET',
      `/api/finance/payroll/runs/${id}`
    );

    return result.payroll;
  }

  // ==================== SALARY PAYMENTS ====================

  // Record full or partial salary payment.

  async recordSalaryPayment(
    payrollItemId: number,
    data: {
      amount: number;
      paid_at: string;
      payment_method: string;
      reference_number?: string;
      notes?: string;
    }
  ): Promise<unknown> {
    return this.request(
      'POST',
      `/api/finance/payroll/items/${payrollItemId}/payments`,
      data
    );
  }

  // ==================== SHARED HTTP REQUEST ====================

  private async request<T>(
    method: string,
    path: string,
    body?: object
  ): Promise<T> {

    try {

      // Retrieve Laravel CSRF cookie.

      await firstValueFrom(
        this.http.get(
          `${this.baseUrl}/sanctum/csrf-cookie`,
          {
            responseType: 'text',
            withCredentials: true
          }
        )
      );

      const token = this.readCookie('XSRF-TOKEN');

      if (!token) {
        throw new Error('CSRF cookie was not received.');
      }

      const headers = new HttpHeaders({
        Accept: 'application/json',
        'X-XSRF-TOKEN': token
      });

      return await firstValueFrom(
        this.http.request<T>(
          method,
          `${this.baseUrl}${path}`,
          {
            body,
            headers,
            withCredentials: true
          }
        )
      );

    } catch (error) {

      if (
        error instanceof Error &&
        !(error instanceof HttpErrorResponse)
      ) {
        throw error;
      }

      if (error instanceof HttpErrorResponse) {

        const validation = Object.values(
          error.error?.errors ?? {}
        )
          .flat()
          .find(value => typeof value === 'string');

        if (typeof validation === 'string') {
          throw new Error(validation);
        }

        if (error.status === 401) {
          throw new Error(
            'Your session has expired. Please log in again.'
          );
        }

        if (error.status === 403) {
          throw new Error(
            'You do not have permission to manage finance.'
          );
        }

        if (
          error.status > 0 &&
          error.status < 500 &&
          typeof error.error?.message === 'string'
        ) {
          throw new Error(error.error.message);
        }
      }

      throw new Error(
        'Unable to connect to the finance service. Please try again.'
      );
    }
  }

  private readCookie(name: string): string | null {

    if (typeof document === 'undefined') {
      return null;
    }

    const prefix = `${name}=`;

    const cookie = document.cookie
      .split('; ')
      .find(item => item.startsWith(prefix));

    return cookie
      ? decodeURIComponent(cookie.slice(prefix.length))
      : null;
  }
}
