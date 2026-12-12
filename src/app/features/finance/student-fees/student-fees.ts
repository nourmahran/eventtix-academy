
import { Component, inject, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  FinanceApi,
  FinanceStudent,
  FinanceInvoice,
  FinancePayment
} from '../services/finance-api';

interface StudentFee {
  id: string;
  studentFeeId: number;
  name: string;
  totalFees: number;
  paidAmount: number;
  status: 'Paid' | 'Partial' | 'Unpaid';
  userId: number | null;
}

interface Invoice {
  id: number;
  studentFeeId: number;
  studentId: string;
  studentName: string;
  description: string;
  amount: number;
  dueDate: string;
  status: 'Unpaid' | 'Partial' | 'Paid';
}

interface Payment {
  id: number;
  studentId: string;
  studentName: string;
  invoiceId: number;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
}

@Component({
  selector: 'app-student-fees',
  imports: [DecimalPipe, FormsModule],
  templateUrl: './student-fees.html',
  styleUrl: './student-fees.scss',
})
export class StudentFees implements OnInit {

  private readonly financeApi = inject(FinanceApi);

  students: StudentFee[] = [];
  invoices: Invoice[] = [];
  payments: Payment[] = [];

  loading = false;
  saving = false;
  error = '';

  accountUsername = '';
  accountLinkMessage = '';
  accountLinkBusy = false;

  searchTerm = '';
  selectedStatus = '';

  showInvoiceForm = false;
  invoiceStudentId = '';
  invoiceDescription = '';
  invoiceAmount = 0;
  invoiceDueDate = '';

  selectedStudentId: string | null = null;

  ngOnInit(): void {
    void this.loadData();
  }

  // Load students, invoices and payments from Laravel/MySQL.
  async loadData(): Promise<void> {
    this.loading = true;
    this.error = '';

    try {
      const records = await this.financeApi.getStudents();

      this.students = records.map(student => this.mapStudent(student));

      const details = await Promise.all(
        this.students.map(student =>
          this.financeApi.getStudent(student.studentFeeId)
        )
      );

      this.invoices = [];
      this.payments = [];

      details.forEach((detail, index) => {
        const student = this.students[index];

        detail.invoices.forEach(invoice => {
          this.invoices.push({
            id: invoice.id,
            studentFeeId: student.studentFeeId,
            studentId: student.id,
            studentName: student.name,
            description: invoice.description,
            amount: Number(invoice.amount),
            dueDate: invoice.due_date,
            status: invoice.status
          });
        });

        detail.payments.forEach(payment => {
          this.payments.push({
            id: payment.id,
            studentId: student.id,
            studentName: student.name,
            invoiceId: payment.invoice_id,
            amount: Number(payment.amount),
            paymentDate: payment.payment_date,
            paymentMethod: payment.payment_method
          });
        });
      });

    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'Unable to load student fee records.';
    } finally {
      this.loading = false;
    }
  }

  private mapStudent(student: FinanceStudent): StudentFee {
    return {
      id: student.id,
      studentFeeId: student.studentFeeId,
      name: student.name,
      totalFees: Number(student.totalFees),
      paidAmount: Number(student.paidAmount),
      status: student.status,
      userId: student.userId
    };
  }

  // Selected student details.
  get selectedStudent(): StudentFee | undefined {
    return this.students.find(
      student => student.id === this.selectedStudentId
    );
  }

  get studentInvoices(): Invoice[] {
    return this.invoices.filter(
      invoice => invoice.studentId === this.selectedStudentId
    );
  }

  get studentPayments(): Payment[] {
    return this.payments.filter(
      payment => payment.studentId === this.selectedStudentId
    );
  }

  viewStudent(id: string): void {
    this.selectedStudentId = id;
    this.accountUsername = '';
    this.accountLinkMessage = '';
  }

  // Search and filter.
  get filteredStudents(): StudentFee[] {
    const search = this.searchTerm.toLowerCase().trim();

    return this.students.filter(student => {
      const matchesSearch =
        student.name.toLowerCase().includes(search) ||
        student.id.toLowerCase().includes(search);

      const matchesStatus =
        !this.selectedStatus ||
        student.status === this.selectedStatus;

      return matchesSearch && matchesStatus;
    });
  }

  // Financial summary.
  get totalFees(): number {
    return this.students.reduce(
      (total, student) => total + student.totalFees, 0
    );
  }

  get collectedFees(): number {
    return this.students.reduce(
      (total, student) => total + student.paidAmount, 0
    );
  }

  get outstandingFees(): number {
    return this.totalFees - this.collectedFees;
  }

  get totalStudents(): number {
    return this.students.length;
  }

  // Create invoice in the database.
  async createInvoice(): Promise<void> {
    const student = this.students.find(
      s => s.id === this.invoiceStudentId
    );

    if (
      !student ||
      !this.invoiceDescription.trim() ||
      !Number.isFinite(this.invoiceAmount) ||
      this.invoiceAmount <= 0 ||
      !this.invoiceDueDate
    ) {
      this.error = 'Please complete all invoice fields correctly.';
      return;
    }

    const alreadyInvoiced = this.invoices
      .filter(invoice =>
        invoice.studentId === student.id &&
        invoice.status !== 'Paid'
      )
      .reduce((sum, invoice) => {
        return sum + (
          invoice.amount -
          this.payments
            .filter(payment => payment.invoiceId === invoice.id)
            .reduce((paid, payment) => paid + payment.amount, 0)
        );
      }, 0);

    const unbilled =
      student.totalFees - student.paidAmount - alreadyInvoiced;

    if (this.invoiceAmount > unbilled + 0.001) {
      this.error = 'Invoice exceeds the remaining unbilled student balance.';
      return;
    }

    this.saving = true;
    this.error = '';

    try {
      await this.financeApi.createInvoice({
        student_fee_id: student.studentFeeId,
        description: this.invoiceDescription.trim(),
        amount: this.invoiceAmount,
        due_date: this.invoiceDueDate
      });

      await this.loadData();

      this.invoiceStudentId = '';
      this.invoiceDescription = '';
      this.invoiceAmount = 0;
      this.invoiceDueDate = '';
      this.showInvoiceForm = false;

    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'Unable to create invoice.';
    } finally {
      this.saving = false;
    }
  }

  // Record a full payment against an invoice.
  async recordPayment(invoiceId: number): Promise<void> {
    const invoice = this.invoices.find(
      item => item.id === invoiceId
    );

    if (!invoice || invoice.status === 'Paid' || this.saving) {
      return;
    }

    const alreadyPaid = this.payments
      .filter(payment => payment.invoiceId === invoice.id)
      .reduce((sum, payment) => sum + payment.amount, 0);

    const remaining = invoice.amount - alreadyPaid;

    if (remaining <= 0) {
      await this.loadData();
      return;
    }

    this.saving = true;
    this.error = '';

    try {
      const today = new Date().toISOString().slice(0, 10);

      await this.financeApi.recordPayment(invoice.id, {
        amount: remaining,
        payment_date: today,
        payment_method: 'Cash'
      });

      await this.loadData();

    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'Unable to record payment.';
    } finally {
      this.saving = false;
    }
  }

  // Link or unlink a registered student account.
  async linkAccount(): Promise<void> {
    if (!this.selectedStudent || this.accountLinkBusy) {
      return;
    }

    this.accountLinkBusy = true;
    this.error = '';
    this.accountLinkMessage = '';

    try {
      await this.financeApi.linkAccount(
        this.selectedStudent.studentFeeId,
        this.accountUsername
      );

      this.accountLinkMessage = this.accountUsername.trim()
        ? 'Student account linked successfully.'
        : 'Student account link removed successfully.';

      this.accountUsername = '';

      await this.loadData();

    } catch (error) {
      this.error = error instanceof Error
        ? error.message
        : 'Unable to link student account.';
    } finally {
      this.accountLinkBusy = false;
    }
  }
}
