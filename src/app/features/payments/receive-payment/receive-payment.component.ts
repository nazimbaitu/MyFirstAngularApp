import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { LayoutService } from '../../../core/services/layout.service';
import { DataService } from '../../../core/services/data.service';
import { CalcService } from '../../../core/services/calc.service';
import { ModalService } from '../../../core/services/modal.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ToastService } from '../../../core/services/toast.service';
import { PrintService } from '../../../core/services/print.service';
import { Customer } from '../../../core/models/customer.model';
import { Payment } from '../../../core/models/payment.model';
import { fmtAmount, uid, esc, toPaisa, fromPaisa } from '../../../core/utils/formatters';
import { ApiService } from '../../../core/services/api.service';
import { WhatsAppService } from '../../../core/services/whatsapp.service';
import { CustomerSearchSelectComponent } from '../../../shared/components/customer-search-select/customer-search-select.component';

interface PaymentSubmission {
  customer: Customer;
  amount: number;
  totalBalance: number;
  dateTimeUtc: string;
  method: number;
  referenceNumber: string | null;
  notes: string | null;
}

@Component({
  selector: 'app-receive-payment',
  standalone: true,
  imports: [FormsModule, CustomerSearchSelectComponent],
  template: `
<div class="page-head"><h1>Receive Payment</h1></div>
<div class="card">
  <form (ngSubmit)="save()">
    <div class="form-grid">
      <div class="form-group">
        <label>Customer *</label>
        <app-customer-search-select [customers]="customers" [selectedCustomerId]="customerId"
          [disabled]="isSaving" placeholder="Search customer name or ID"
          (selectedCustomerIdChange)="selectCustomer($event)"></app-customer-search-select>
        <div class="field-error">{{errors.customer}}</div>
      </div>
      <div class="form-group"><label>Current Outstanding</label><input [value]="outstandingText()" readonly></div>
      <div class="form-group">
        <label>Payment Amount *</label>
        <input type="number" min="0.01" [(ngModel)]="amount" name="amount" required [disabled]="isSaving">
        <div class="field-error">{{errors.amount}}</div>
      </div>
      <div class="form-group">
        <label>Payment Date *</label>
        <input type="date" [(ngModel)]="date" name="date" required [disabled]="isSaving">
        <div class="field-error">{{errors.date}}</div>
      </div>
      <div class="form-group">
        <label>Payment Method *</label>
        <select [(ngModel)]="method" name="method" required [disabled]="isSaving">
          <option value="">Select method</option>
          <option value="Cash">Cash</option><option value="Bank Transfer">Bank Transfer</option>
          <option value="EasyPaisa">EasyPaisa</option><option value="JazzCash">JazzCash</option>
          <option value="Other">Other</option>
        </select>
        <div class="field-error">{{errors.method}}</div>
      </div>
      <div class="form-group">
        <label>Reference Number</label>
        <input [(ngModel)]="refNumber" name="refNumber" [disabled]="isSaving">
      </div>
      <div class="form-group full">
        <label>Manual Note (Optional)</label>
        <textarea [(ngModel)]="notes" name="notes" [disabled]="isSaving"></textarea>
      </div>
    </div>
    <div class="form-actions">
      <button class="btn btn-green" type="submit" [disabled]="isSaving">{{isSaving?'Saving…':'Record Payment'}}</button>
      <button class="btn btn-outline" type="button" (click)="cancel()" [disabled]="isSaving">Cancel</button>
    </div>
  </form>
</div>`,
})
export class ReceivePaymentComponent implements OnInit {
  private readonly layout = inject(LayoutService);
  private readonly data = inject(DataService);
  private readonly calc = inject(CalcService);
  private readonly modal = inject(ModalService);
  private readonly notifications = inject(NotificationService);
  private readonly toast = inject(ToastService);
  private readonly print = inject(PrintService);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly whatsapp = inject(WhatsAppService);

  customers: Customer[] = [];
  customerId = '';
  amount: number | null = null;
  date = '';
  method = '';
  refNumber = '';
  notes = '';
  errors: { customer?: string; amount?: string; date?: string; method?: string } = {};
  isSaving = false;
  private currentBalance = 0;
  private operationId = uid('PAY');
  private committedOperationId = '';

  ngOnInit(): void {
    this.layout.setTitle('Receive Payment');
    this.customers = this.data.getCustomers()
      .filter(customer => customer.status === 'Active')
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  updateBalance(): void {
    const customer = this.selectedCustomer();
    this.currentBalance = customer ? this.calc.customerBalance(customer.id) : 0;
  }

  selectCustomer(customerId: string): void {
    this.customerId = customerId;
    this.updateBalance();
  }

  outstandingText(): string {
    return fmtAmount(this.currentBalance);
  }

  selectedCustomer(): Customer | undefined {
    return this.customers.find(customer => customer.id === this.customerId);
  }

  save(): void {
    if (this.isSaving) return;
    this.errors = {};
    const customer = this.selectedCustomer();
    const amount = Number(this.amount || 0);
    const totalBalance = customer ? this.calc.customerBalance(customer.id) : 0;
    if (!customer) this.errors.customer = 'Customer is required';
    if (amount <= 0) this.errors.amount = 'Payment amount must be greater than zero';
    if (customer && amount > totalBalance) {
      this.errors.amount = `Amount exceeds outstanding balance (${fmtAmount(totalBalance)}).`;
    }
    if (!this.date) this.errors.date = 'Payment date is required';
    if (!this.method) this.errors.method = 'Payment method is required';
    if (Object.keys(this.errors).length) return;

    const submission: PaymentSubmission = {
      customer: customer!,
      amount,
      totalBalance,
      dateTimeUtc: new Date(`${this.date}T${new Date().toTimeString().slice(0, 8)}`).toISOString(),
      method: this.paymentMethodCode(),
      referenceNumber: this.refNumber.trim() || null,
      notes: this.notes.trim() || null,
    };
    const operationId = this.operationId;
    this.modal.confirm(
      'Confirm Payment',
      `Record payment of ${fmtAmount(amount)} from ${submission.customer.name}?`,
      () => { void this.commit(submission, operationId); },
    );
  }

  private async commit(submission: PaymentSubmission, operationId: string): Promise<void> {
    if (this.isSaving || operationId === this.committedOperationId) return;
    this.isSaving = true;
    const customer = submission.customer;
    try {
      const saved = await this.api.post<any>('/payments', {
        customerId: customer.id,
        amount: fromPaisa(toPaisa(submission.amount)),
        dateTimeUtc: submission.dateTimeUtc,
        method: submission.method,
        referenceNumber: submission.referenceNumber,
        notes: submission.notes,
        operationId,
      });
      const method = saved.method === 1 || saved.method === 'BankTransfer' ? 'Bank Transfer'
        : saved.method === 2 || saved.method === 'EasyPaisa' ? 'EasyPaisa'
          : saved.method === 3 || saved.method === 'JazzCash' ? 'JazzCash'
            : saved.method === 4 || saved.method === 'Other' ? 'Other' : 'Cash';
      const payment: Payment = {
        id: saved.id,
        reference: saved.reference,
        customerId: saved.customerId,
        ledgerCycleId: saved.ledgerCycleId,
        amount: saved.amount,
        dateTime: saved.dateTimeUtc,
        method,
        refNumber: saved.referenceNumber,
        notes: saved.notes,
        createdBy: saved.createdBy,
        status: 'Completed',
      };
      const payments = this.data.getPayments().filter(existing => existing.id !== payment.id);
      payments.push(payment);
      this.data.savePayments(payments);
      this.committedOperationId = operationId;
      this.operationId = uid('PAY');
      this.resetForm();

      this.notifications.add('payment', 'Payment Received',
        `Payment of ${fmtAmount(payment.amount)} received from ${customer.name}.`);
      this.toast.show('Payment Received', 'Payment saved to the database', 'success');
      try {
        const navigated = await this.router.navigate(['/payments/ledger'], {
          queryParams: { customer: customer.id },
        });
        if (!navigated) {
          this.toast.show('Ledger Navigation Failed', 'Payment was saved, but the payment ledger could not be opened.', 'error');
        }
      } catch (error: unknown) {
        this.toast.show('Ledger Navigation Failed', error instanceof Error ? error.message : 'Payment was saved, but the payment ledger could not be opened.', 'error');
      }
      this.modal.open({
        title: 'Payment Recorded',
        body: `<div class="success-panel"><i class="fas fa-circle-check sp-icon"></i><h3>${esc(payment.reference)}</h3><p>${fmtAmount(payment.amount)}</p></div>`,
        buttons: [
          { label: 'WhatsApp', className: 'btn-green', close: true,
            onClick: () => this.whatsapp.sendPaymentReceipt(payment, submission.totalBalance) },
          { label: 'Print Receipt', className: 'btn-navy', close: true, onClick: () => this.print.printPaymentReceipt(payment.id) },
          { label: 'View Ledger', className: 'btn-primary', close: true,
            onClick: () => this.router.navigate(['/payments/ledger'], { queryParams: { customer: customer.id } }) },
        ],
      });
    } catch (error: unknown) {
      this.toast.show('Save Failed', error instanceof Error ? error.message : 'Could not save payment', 'error');
    } finally {
      this.isSaving = false;
    }
  }

  cancel(): void {
    this.router.navigate(['/payments/history']);
  }

  private paymentMethodCode(): number {
    return this.method === 'Bank Transfer' ? 1
      : this.method === 'EasyPaisa' ? 2
        : this.method === 'JazzCash' ? 3
          : this.method === 'Other' ? 4 : 0;
  }

  private resetForm(): void {
    this.customerId = '';
    this.currentBalance = 0;
    this.amount = null;
    this.date = '';
    this.method = '';
    this.refNumber = '';
    this.notes = '';
    this.errors = {};
  }
}
