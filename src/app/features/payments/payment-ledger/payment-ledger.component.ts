import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Customer } from '../../../core/models/customer.model';
import { PaymentLedger } from '../../../core/models/payment.model';
import { LayoutService } from '../../../core/services/layout.service';
import { PaymentService } from '../../../core/services/payment.service';
import { PrintService } from '../../../core/services/print.service';
import { DataService } from '../../../core/services/data.service';
import { fmtAmount, fmtDateTime, todayISO } from '../../../core/utils/formatters';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';

@Component({
  selector: 'app-payment-ledger',
  standalone: true,
  imports: [CommonModule, FormsModule, EmptyStateComponent, CurrencyFormatPipe],
  template: `
<div class="page-head">
  <div><h2>Payment Ledger</h2><p class="subtitle">Customer-wise payment history and summary.</p></div>
</div>
<div class="toolbar">
  <div class="form-group" style="flex:2 1 260px;">
    <label>Customer</label>
    <div class="search-input-wrap"><i class="fas fa-search"></i><input type="text" [(ngModel)]="searchTerm" (ngModelChange)="filterCustomers($event)" placeholder="Search customer..."></div>
    <select [(ngModel)]="selectedCustomerId" (ngModelChange)="loadLedger()" style="margin-top:6px;">
      <option value="">-- Select Customer --</option>
      @for (c of filteredCustomers; track c.id) { <option [value]="c.id">{{ c.name }} ({{ c.mobile }})</option> }
    </select>
  </div>
  <div class="form-group"><label>From</label><input type="date" [(ngModel)]="dateFrom" (ngModelChange)="loadLedger()"></div>
  <div class="form-group"><label>To</label><input type="date" [(ngModel)]="dateTo" (ngModelChange)="loadLedger()"></div>
  <div class="toolbar-actions">
    <button class="btn btn-outline" (click)="reset()"><i class="fas fa-redo"></i> Reset</button>
    <button class="btn btn-green" (click)="exportExcel()" [disabled]="!hasData()"><i class="fas fa-file-excel"></i> Excel</button>
    <button class="btn btn-danger" (click)="exportPdf()" [disabled]="!hasData()"><i class="fas fa-file-pdf"></i> PDF</button>
    <button class="btn btn-primary" (click)="print()" [disabled]="!hasData()"><i class="fas fa-print"></i> Print</button>
  </div>
</div>
@if (loading) {
  <div class="card"><app-empty-state icon="fa-spinner fa-spin" title="Loading payment ledger" message="Fetching this customer's payments."></app-empty-state></div>
} @else if (ledgerError) {
  <div class="card"><app-empty-state icon="fa-exclamation-circle" title="Could not load payment ledger" [message]="ledgerError"></app-empty-state></div>
} @else if (ledger) {
  <div class="card">
    <div style="margin-bottom:14px;"><strong>{{ ledger.customerName }}</strong><span class="text-muted"> — {{ ledger.customerMobile }}</span></div>
    <div class="ledger-summary-grid">
      <div class="ledger-summary-item"><div class="ls-label">Opening Balance</div><div class="ls-value">{{ ledger.openingBalance | currencyFormat }}</div></div>
      <div class="ledger-summary-item"><div class="ls-label">Current Outstanding</div><div class="ls-value" [ngClass]="ledger.currentOutstanding > 0 ? 'text-red' : 'text-green'">{{ ledger.currentOutstanding | currencyFormat }}</div></div>
      <div class="ledger-summary-item"><div class="ls-label">Total Paid ({{ ledger.paymentCount }})</div><div class="ls-value text-green">{{ ledger.totalPaid | currencyFormat }}</div></div>
      <div class="ledger-summary-item"><div class="ls-label">Average Payment</div><div class="ls-value">{{ ledger.averagePayment | currencyFormat }}</div></div>
    </div>
    @if (ledger.lastPaymentDate) { <p class="text-muted" style="margin-top:10px;font-size:0.85rem;"><i class="fas fa-clock"></i> Last payment: {{ ledger.lastPaymentDate | date:'dd MMM yyyy, h:mm a' }}</p> }
  </div>
  <div class="card">
    @if (ledger.entries.length === 0) {
      <app-empty-state icon="fa-hand-holding-usd" title="No payments found" message="No completed payments for this customer in the selected period."></app-empty-state>
    } @else {
      <div class="table-wrap"><table class="data-table"><thead><tr><th style="width:36px;">#</th><th>Date</th><th>Reference</th><th>Method</th><th>Ref No.</th><th>Notes</th><th class="text-right">Amount</th><th class="text-right">Cumulative</th></tr></thead><tbody>
        @for (e of ledger.entries; track e.reference; let i = $index) { <tr><td class="text-muted">{{ i + 1 }}</td><td class="nowrap">{{ e.date | date:'dd MMM yyyy, h:mm a' }}</td><td><strong>{{ e.reference }}</strong></td><td><span class="pill pill-active">{{ e.method }}</span></td><td class="text-muted">{{ e.referenceNumber || '—' }}</td><td>{{ e.notes || '—' }}</td><td class="amount text-green">+{{ e.amount | currencyFormat }}</td><td class="amount">{{ e.cumulativeTotal | currencyFormat }}</td></tr> }
      </tbody><tfoot><tr style="font-weight:700;background:#f8fafc;"><td colspan="6" class="text-right">Total</td><td class="amount text-green">{{ ledger.totalPaid | currencyFormat }}</td><td></td></tr></tfoot></table></div>
    }
  </div>
} @else {
  <div class="card"><app-empty-state icon="fa-book-open" title="Select a customer" message="Choose a customer to view their payment ledger."></app-empty-state></div>
}
`
})
export class PaymentLedgerComponent implements OnInit {
  private readonly layout = inject(LayoutService);
  private readonly paymentService = inject(PaymentService);
  private readonly printService = inject(PrintService);
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(DataService);
  private readonly destroyRef = inject(DestroyRef);

  customers: Customer[] = [];
  filteredCustomers: Customer[] = [];
  private customerSearchIndex: Array<{ customer: Customer; name: string; mobile: string }> = [];
  selectedCustomerId = '';
  dateFrom = '';
  dateTo = '';
  ledger: PaymentLedger | null = null;
  loading = false;
  ledgerError = '';
  searchTerm = '';
  private ledgerRequestId = 0;

  ngOnInit(): void {
    this.layout.setTitle('Payment Ledger');
    this.customers = this.data.getCustomers();
    this.updateCustomerSearchIndex();
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const customerId = params.get('customer') || '';
      if (customerId === this.selectedCustomerId) return;
      this.selectedCustomerId = customerId;
      this.loadLedger();
    });
  }

  filterCustomers(term: string): void {
    const normalizedTerm = term.trim().toLowerCase();
    this.filteredCustomers = normalizedTerm
      ? this.customerSearchIndex
          .filter(item => item.name.includes(normalizedTerm) || item.mobile.includes(normalizedTerm))
          .map(item => item.customer)
      : this.customers;
  }

  private setCustomers(customers: Customer[]): void {
    this.customers = customers;
    this.updateCustomerSearchIndex();
    this.filterCustomers(this.searchTerm);
  }

  private updateCustomerSearchIndex(): void {
    this.customerSearchIndex = this.customers.map(customer => ({
      customer,
      name: customer.name.toLowerCase(),
      mobile: customer.mobile.toLowerCase(),
    }));
    this.filteredCustomers = this.customers;
  }

  loadLedger(): void {
    const requestId = ++this.ledgerRequestId;
    this.ledgerError = '';
    if (!this.selectedCustomerId) { this.ledger = null; this.loading = false; return; }
    this.loading = true;
    this.paymentService.getPaymentLedger(this.selectedCustomerId, this.dateFrom, this.dateTo).subscribe({
      next: ledger => {
        if (requestId !== this.ledgerRequestId) return;
        this.ledger = ledger;
        this.loading = false;
      },
      error: error => {
        if (requestId !== this.ledgerRequestId) return;
        this.ledger = null;
        this.loading = false;
        this.ledgerError = error instanceof Error ? error.message : 'Payment ledger could not be loaded.';
      },
    });
  }

  reset(): void {
    this.searchTerm = '';
    this.filterCustomers('');
    this.selectedCustomerId = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.ledger = null;
    this.ledgerError = '';
    this.loading = false;
    this.ledgerRequestId++;
  }
  hasData(): boolean { return !!this.ledger && this.ledger.entries.length > 0; }

  exportExcel(): void {
    if (!this.ledger || !this.hasData()) return;
    const rows = this.ledger.entries.map(e => ({
      Date: fmtDateTime(e.date), Reference: e.reference, Method: e.method,
      'Ref No': e.referenceNumber || '', Notes: e.notes || '',
      Amount: e.amount, Cumulative: e.cumulativeTotal,
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Payment Ledger');
    XLSX.writeFile(book, `PaymentLedger_${this.ledger.customerName.replace(/\s+/g, '_')}_${todayISO()}.xlsx`);
  }

  exportPdf(): void {
    if (!this.ledger || !this.hasData()) return;
    const settings = this.data.getSettings();
    const doc = new jsPDF();
    doc.text(settings.shopName, 14, 15);
    doc.text('Payment Ledger', 14, 23);
    doc.text(`${this.ledger.customerName} - ${this.ledger.customerMobile}`, 14, 31);
    if (this.ledger.dateFrom || this.ledger.dateTo) {
      doc.text(`Date range: ${this.ledger.dateFrom ? fmtDateTime(this.ledger.dateFrom) : 'Any'} to ${this.ledger.dateTo ? fmtDateTime(this.ledger.dateTo) : 'Any'}`, 14, 39);
    }
    autoTable(doc, {
      startY: 46,
      head: [['Date', 'Reference', 'Method', 'Ref No', 'Notes', 'Amount', 'Cumulative']],
      body: this.ledger.entries.map(e => [fmtDateTime(e.date), e.reference, e.method, e.referenceNumber || '', e.notes || '', fmtAmount(e.amount), fmtAmount(e.cumulativeTotal)]),
    });
    const y = 46 + (this.ledger.entries.length * 8) + 12;
    doc.text(`Total Paid: ${fmtAmount(this.ledger.totalPaid)} | Count: ${this.ledger.paymentCount} | Average: ${fmtAmount(this.ledger.averagePayment)} | Outstanding: ${fmtAmount(this.ledger.currentOutstanding)}`, 14, y);
    doc.save(`PaymentLedger_${this.ledger.customerName.replace(/\s+/g, '_')}_${todayISO()}.pdf`);
  }

  print(): void { if (this.ledger) this.printService.printPaymentLedger(this.ledger); }
}
