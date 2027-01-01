import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, OnDestroy, OnInit, inject } from '@angular/core';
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
import { ApiService } from '../../../core/services/api.service';
import { fmtAmount, fmtDateTime, todayISO, imageUrlToPngDataUrl, referenceDisplay } from '../../../core/utils/formatters';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { CustomerSearchSelectComponent } from '../../../shared/components/customer-search-select/customer-search-select.component';
import { ExpandableTextComponent } from '../../../shared/components/expandable-text/expandable-text.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';

@Component({
  selector: 'app-payment-ledger',
  standalone: true,
  imports: [CommonModule, FormsModule, EmptyStateComponent, CurrencyFormatPipe, CustomerSearchSelectComponent, ExpandableTextComponent, PaginationComponent],
  template: `
<div class="page-head">
  <div><h2>Payment Ledger</h2><p class="subtitle">Customer-wise payment history and summary.</p></div>
</div>
<div class="toolbar">
  <div class="form-group" style="flex:2 1 260px;">
    <label>Customer</label>
    <app-customer-search-select [customers]="customers" [selectedCustomerId]="selectedCustomerId"
      (selectedCustomerIdChange)="selectCustomer($event)"></app-customer-search-select>
  </div>
  <div class="form-group"><label>From</label><input type="date" [(ngModel)]="dateFrom" (ngModelChange)="scheduleLedgerLoad()"></div>
  <div class="form-group"><label>To</label><input type="date" [(ngModel)]="dateTo" (ngModelChange)="scheduleLedgerLoad()"></div>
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
        @for (e of pagedEntries; track e.reference; let i = $index) { <tr><td class="text-muted">{{ (page - 1) * pageSize + i + 1 }}</td><td class="nowrap">{{ e.date | date:'dd MMM yyyy, h:mm a' }}</td><td><strong>{{ e.reference }}</strong></td><td><span class="pill pill-active">{{ e.method }}</span></td><td class="text-muted"><app-expandable-text [text]="e.referenceNumber" [limit]="24"></app-expandable-text></td><td><app-expandable-text [text]="e.notes" [limit]="45"></app-expandable-text></td><td class="amount text-green">+{{ e.amount | currencyFormat }}</td><td class="amount">{{ e.cumulativeTotal | currencyFormat }}</td></tr> }
      </tbody><tfoot><tr style="font-weight:700;background:#f8fafc;"><td colspan="6" class="text-right">Total</td><td class="amount text-green">{{ ledger.totalPaid | currencyFormat }}</td><td></td></tr></tfoot></table></div>
      <app-pagination [totalItems]="ledger.entries.length" [page]="page" [pageSize]="pageSize"
        (pageChange)="page=$event" (pageSizeChange)="pageSize=$event"></app-pagination>
    }
  </div>
} @else {
  <div class="card"><app-empty-state icon="fa-book-open" title="Select a customer" message="Choose a customer to view their payment ledger."></app-empty-state></div>
}
`
})
export class PaymentLedgerComponent implements OnInit, OnDestroy {
  private readonly layout = inject(LayoutService);
  private readonly paymentService = inject(PaymentService);
  private readonly printService = inject(PrintService);
  private readonly route = inject(ActivatedRoute);
  private readonly data = inject(DataService);
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);

  customers: Customer[] = [];
  selectedCustomerId = '';
  dateFrom = '';
  dateTo = '';
  ledger: PaymentLedger | null = null;
  loading = false;
  ledgerError = '';
  page = 1;
  pageSize = 10;
  private ledgerRequestId = 0;
  private dateLoadTimer: ReturnType<typeof setTimeout> | undefined;

  ngOnInit(): void {
    this.layout.setTitle('Payment Ledger');
    this.customers = this.data.getCustomers();
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const customerId = params.get('customer') || '';
      this.customers = this.data.getCustomers();
      this.selectedCustomerId = customerId;
      this.loadLedger();
    });
  }

  selectCustomer(customerId: string): void {
    this.selectedCustomerId = customerId;
    this.loadLedger();
  }

  ngOnDestroy(): void {
    if (this.dateLoadTimer) clearTimeout(this.dateLoadTimer);
  }

  scheduleLedgerLoad(): void {
    if (this.dateLoadTimer) clearTimeout(this.dateLoadTimer);
    this.dateLoadTimer = setTimeout(() => {
      this.dateLoadTimer = undefined;
      this.loadLedger();
    }, 160);
  }

  loadLedger(): void {
    if (this.dateLoadTimer) clearTimeout(this.dateLoadTimer);
    this.dateLoadTimer = undefined;
    const requestId = ++this.ledgerRequestId;
    this.ledgerError = '';
    this.page = 1;
    if (!this.selectedCustomerId) {
      this.ledger = null;
      this.loading = false;
      this.changeDetector.markForCheck();
      return;
    }
    this.ledger = null;
    this.loading = true;
    this.changeDetector.markForCheck();
    this.paymentService.getPaymentLedger(this.selectedCustomerId, this.dateFrom, this.dateTo)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: ledger => {
        if (requestId !== this.ledgerRequestId) return;
        this.ledger = ledger;
        this.page = 1;
        this.loading = false;
        this.changeDetector.markForCheck();
      },
      error: error => {
        if (requestId !== this.ledgerRequestId) return;
        this.ledger = null;
        this.loading = false;
        this.ledgerError = error instanceof Error ? error.message : 'Payment ledger could not be loaded.';
        this.changeDetector.markForCheck();
      },
    });
  }

  reset(): void {
    if (this.dateLoadTimer) clearTimeout(this.dateLoadTimer);
    this.dateLoadTimer = undefined;
    this.selectedCustomerId = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.ledger = null;
    this.ledgerError = '';
    this.loading = false;
    this.ledgerRequestId++;
    this.changeDetector.markForCheck();
  }
  hasData(): boolean { return !!this.ledger && this.ledger.entries.length > 0; }
  get pagedEntries(): PaymentLedger['entries'] {
    const entries = this.ledger?.entries || [];
    return entries.slice((this.page - 1) * this.pageSize, this.page * this.pageSize);
  }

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

  async exportPdf(): Promise<void> {
    if (!this.ledger || !this.hasData()) return;
    const settings = this.data.getSettings();
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const pageWidth = doc.internal.pageSize.getWidth();
    doc.setFontSize(14);
    doc.text(settings.shopName, pageWidth / 2, 12, { align: 'center' });
    doc.setFontSize(11);
    doc.text('Payment Ledger', pageWidth / 2, 19, { align: 'center' });
    doc.setFontSize(8);
    doc.text(`${this.ledger.customerName} - ${this.ledger.customerMobile}`, 12, 26);
    const customer = this.data.getCustomers().find(item => item.id === this.ledger?.customerId);
    if (customer?.photoUrl) {
      const photo = await imageUrlToPngDataUrl(this.api.assetUrl(customer.photoUrl));
      if (photo) doc.addImage(photo, 'PNG', pageWidth - 37, 5, 24, 24);
    }
    let startY = 32;
    if (this.ledger.dateFrom || this.ledger.dateTo) {
      doc.text(`Date range: ${this.ledger.dateFrom ? fmtDateTime(this.ledger.dateFrom) : 'Any'} to ${this.ledger.dateTo ? fmtDateTime(this.ledger.dateTo) : 'Any'}`, 12, 32);
      startY = 38;
    }
    autoTable(doc, {
      startY,
      margin: { left: 12, right: 12, top: 12, bottom: 12 },
      theme: 'grid',
      pageBreak: 'auto',
      tableWidth: 'auto',
      styles: { fontSize: 7, cellPadding: 1.8, overflow: 'linebreak', valign: 'top' },
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 28 }, 1: { cellWidth: 22 }, 2: { cellWidth: 20 }, 3: { cellWidth: 18 }, 4: { cellWidth: 34 }, 5: { halign: 'right' }, 6: { halign: 'right' } },
      head: [['Date', 'Reference', 'Method', 'Ref No', 'Notes', 'Amount', 'Cumulative']],
      body: this.ledger.entries.map(e => [fmtDateTime(e.date), referenceDisplay(e.reference), e.method, e.referenceNumber || '', e.notes || '', fmtAmount(e.amount), fmtAmount(e.cumulativeTotal)]),
    });
    const finalTable = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
    let y = (finalTable?.finalY || startY) + 8;
    if (y > doc.internal.pageSize.getHeight() - 26) {
      doc.addPage();
      y = 22;
    }
    const summary = `Total Paid: ${fmtAmount(this.ledger.totalPaid)} | Count: ${this.ledger.paymentCount} | Average: ${fmtAmount(this.ledger.averagePayment)} | Outstanding: ${fmtAmount(this.ledger.currentOutstanding)}`;
    doc.setFontSize(8);
    doc.text(doc.splitTextToSize(summary, pageWidth - 24), 12, y);
    const signatureY = Math.min(y + 12, doc.internal.pageSize.getHeight() - 14);
    doc.line(pageWidth - 78, signatureY, pageWidth - 12, signatureY);
    doc.text(`Authorized Signature / ${settings.ownerName || 'Owner'} — ${settings.shopName}`, pageWidth - 78, signatureY + 5);
    doc.save(`PaymentLedger_${this.ledger.customerName.replace(/\s+/g, '_')}_${todayISO()}.pdf`);
  }

  print(): void { if (this.ledger) this.printService.printPaymentLedger(this.ledger); }
}
