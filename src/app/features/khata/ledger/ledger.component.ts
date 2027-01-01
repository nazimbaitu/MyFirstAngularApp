import { ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LayoutService } from '../../../core/services/layout.service';
import { DataService } from '../../../core/services/data.service';
import { CalcService, LedgerEntry } from '../../../core/services/calc.service';
import { CustomerLedgerService } from '../../../core/services/customer-ledger.service';
import { CustomerLedgerCycle, CustomerLedgerReport } from '../../../core/models/customer-ledger.model';
import { PrintService } from '../../../core/services/print.service';
import { ModalService } from '../../../core/services/modal.service';
import { ToastService } from '../../../core/services/toast.service';
import { fmtAmount, fmtDateTime, referenceDisplay } from '../../../core/utils/formatters';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { CustomerSearchSelectComponent } from '../../../shared/components/customer-search-select/customer-search-select.component';
import { ExpandableTextComponent } from '../../../shared/components/expandable-text/expandable-text.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ApiService } from '../../../core/services/api.service';
import { imageUrlToPngDataUrl } from '../../../core/utils/formatters';

@Component({
  selector: 'app-ledger',
  standalone: true,
  imports: [FormsModule, CurrencyFormatPipe, EmptyStateComponent, CustomerSearchSelectComponent, ExpandableTextComponent, PaginationComponent],
  template: `
<div class="page-head">
  <h1>Customer Ledger</h1>
  <div class="ledger-export-actions">
    <button class="btn btn-outline" (click)="exportExcel()" [disabled]="!customerId||!filtered.length">Excel</button>
    <button class="btn btn-navy" (click)="exportPdf()" [disabled]="!customerId||!filtered.length">PDF</button>
    <button class="btn btn-outline" (click)="printLedger()" [disabled]="!customerId||isPrinting">Print Ledger</button>
  </div>
</div>
<div class="card toolbar">
  <div class="form-group">
    <label>Customer</label>
    <app-customer-search-select [customers]="customers" [selectedCustomerId]="customerId"
      (selectedCustomerIdChange)="selectCustomer($event)"></app-customer-search-select>
  </div>
  @if(report?.availableCycles?.length){
    <div class="form-group">
      <label>Ledger Cycle</label>
      <select [ngModel]="selectedCycleId" (ngModelChange)="selectCycle($event)">
        @for(cycle of report!.availableCycles;track cycle.id){
          <option [value]="cycle.id">Cycle {{cycle.cycleNumber}}{{cycle.isActive?' (Current)':' (Closed)'}}</option>
        }
      </select>
    </div>
  }
  <div class="form-group"><label>From</label><input type="date" [(ngModel)]="dateFrom" (change)="loadFiltered()"></div>
  <div class="form-group"><label>To</label><input type="date" [(ngModel)]="dateTo" (change)="loadFiltered()"></div>
  <button class="btn btn-outline" (click)="reset()">Reset</button>
</div>
@if(customerId&&loadingLedger){<div class="card">Loading ledger history…</div>}
@if(customerId&&report){
  <div class="card">
    <h3>{{report.customerName}} — {{selectedCycleLabel()}}</h3>
    @if(selectedCycle(); as cycle){
      <div class="ledger-summary-grid">
        <div class="ledger-summary-item"><small>Opening Balance</small><b>{{cycle.openingBalance|currencyFormat}}</b></div>
        <div class="ledger-summary-item"><small>Total Purchases</small><b class="text-orange">{{cycle.totalPurchases|currencyFormat}}</b></div>
        <div class="ledger-summary-item"><small>Payments Received</small><b class="text-green">{{cycle.totalPayments|currencyFormat}}</b></div>
        <div class="ledger-summary-item"><small>Outstanding Balance</small><b [class.text-red]="cycle.closingBalance>0">{{cycle.closingBalance|currencyFormat}}</b></div>
      </div>
    }
    @if(selectedCycle()&&!selectedCycle()?.closedAtUtc){
      <button class="btn btn-danger" (click)="confirmCloseCycle()" [disabled]="isClosing">{{isClosing?'Closing…':'Close Current Ledger'}}</button>
    }
  </div>
}
@if(customerId&&filtered.length){
  <div class="card table-wrap">
    <table class="data-table">
      <thead><tr><th>Date</th><th>Reference</th><th>Description</th><th>Debit (Khata)</th><th>Credit (Payment)</th><th>Running Balance</th></tr></thead>
      <tbody>@for(e of pagedEntries;track e.reference+e.date){
        <tr><td>{{fmtDate(e.date)}}</td><td>{{referenceDisplay(e.reference)}}</td><td><app-expandable-text [text]="e.description"></app-expandable-text></td>
          <td class="amount text-orange">{{e.debit?fmtAmount(e.debit):'—'}}</td>
          <td class="amount text-green">{{e.credit?fmtAmount(e.credit):'—'}}</td>
          <td class="amount">{{e.runningBalance|currencyFormat}}</td>
        </tr>
      }</tbody>
    </table>
    <app-pagination [totalItems]="filtered.length" [page]="page" [pageSize]="pageSize"
      (pageChange)="page=$event" (pageSizeChange)="pageSize=$event"></app-pagination>
  </div>
}@else if(!loadingLedger){
  <app-empty-state icon="fa-scroll" [title]="customerId?'No ledger entries':'Select a customer'"
    [message]="customerId?'No ledger entries match the selected date range.':'Search for a customer to view ledger entries.'"></app-empty-state>
}
`,
})
export class LedgerComponent implements OnInit {
  private readonly layout = inject(LayoutService);
  private readonly data = inject(DataService);
  private readonly calc = inject(CalcService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private readonly customerLedger = inject(CustomerLedgerService);
  private readonly print = inject(PrintService);
  private readonly modal = inject(ModalService);
  private readonly toast = inject(ToastService);
  private readonly api = inject(ApiService);

  customers = this.data.getCustomers();
  customerId = '';
  dateFrom = '';
  dateTo = '';
  entries: LedgerEntry[] = [];
  filtered: LedgerEntry[] = [];
  summary = { opening: 0, totalDebit: 0, totalCredit: 0, current: 0 };
  report?: CustomerLedgerReport;
  selectedCycleId = '';
  loadingLedger = false;
  isClosing = false;
  isPrinting = false;
  page = 1;
  pageSize = 10;
  fmtDate = fmtDateTime;
  fmtAmount = fmtAmount;
  referenceDisplay = referenceDisplay;
  private requestVersion = 0;

  ngOnInit(): void {
    this.layout.setTitle('Customer Ledger');
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.customerId = params.get('customer') || '';
      this.selectedCycleId = '';
      this.report = undefined;
      this.load();
    });
  }

  load(): void {
    if (!this.customerId) {
      this.requestVersion++;
      this.entries = [];
      this.filtered = [];
      this.report = undefined;
      this.loadingLedger = false;
      this.summary = { opening: 0, totalDebit: 0, totalCredit: 0, current: 0 };
      this.changeDetector.markForCheck();
      return;
    }
    if (this.report) this.report = { ...this.report, cycles: [] };
    const ledger = this.calc.customerLedger(this.customerId);
    this.entries = ledger.entries;
    this.updateFiltered();
    void this.loadReport();
  }

  loadFiltered(): void {
    this.updateFiltered();
  }

  selectCustomer(customerId: string): void {
    this.customerId = customerId;
    this.selectedCycleId = '';
    this.report = undefined;
    this.load();
  }

  selectCycle(value: string): void {
    if (value === this.selectedCycleId) return;
    this.selectedCycleId = value;
    this.entries = [];
    this.filtered = [];
    this.summary = { opening: 0, totalDebit: 0, totalCredit: 0, current: 0 };
    if (this.report) this.report = { ...this.report, cycles: [] };
    void this.loadReport();
    this.changeDetector.markForCheck();
  }

  reset(): void {
    this.dateFrom = '';
    this.dateTo = '';
    this.updateFiltered();
    this.loadReport();
  }

  displayedCycles(): CustomerLedgerCycle[] {
    return this.report?.cycles || [];
  }

  selectedCycle(): CustomerLedgerCycle | undefined {
    return this.selectedCycleId
      ? this.displayedCycles().find(cycle => cycle.id === this.selectedCycleId)
      : this.displayedCycles()[0];
  }

  selectedCycleLabel(): string {
    const cycleNumber = this.selectedCycle()?.cycleNumber
      || this.report?.availableCycles.find(cycle => cycle.id === this.selectedCycleId)?.cycleNumber;
    return cycleNumber ? `Ledger Cycle ${cycleNumber}` : 'Ledger';
  }

  confirmCloseCycle(): void {
    const cycle = this.selectedCycle();
    if (!cycle || cycle.closedAtUtc || this.isClosing) return;
    const message = [
      `Customer: ${this.report?.customerName || ''} (${this.customerId})`,
      `Cycle: ${cycle.cycleNumber}`,
      `Total purchases: ${fmtAmount(cycle.totalPurchases)}`,
      `Payments received: ${fmtAmount(cycle.totalPayments)}`,
      `Outstanding balance: ${fmtAmount(cycle.closingBalance)}`,
      'Closing transfers this remaining balance to the next cycle.',
    ].join('\n');
    this.modal.confirm('Review and Close Ledger', message, () => { void this.closeCycle(); });
  }

  async printLedger(): Promise<void> {
    await this.printReport(this.selectedCycleId);
  }

  exportExcel(): void {
    if (!this.customerId || !this.filtered.length) return;
    const rows = this.filtered.map(entry => [
      fmtDateTime(entry.date), referenceDisplay(entry.reference), entry.description, entry.debit || 0,
      entry.credit || 0, entry.runningBalance || 0,
    ]);
    const sheet = XLSX.utils.aoa_to_sheet([
      ['Customer Ledger'], ['Customer', this.customerName()], ['Opening Balance', this.summary.opening],
      ['Total Khata', this.summary.totalDebit], ['Total Payments', this.summary.totalCredit],
      ['Current Outstanding', this.summary.current], [],
      ['Date', 'Reference', 'Description', 'Debit (Khata)', 'Credit (Payment)', 'Running Balance'], ...rows,
    ]);
    sheet['!cols'] = [{ wch: 22 }, { wch: 18 }, { wch: 40 }, { wch: 18 }, { wch: 18 }, { wch: 18 }];
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Ledger');
    XLSX.writeFile(book, `ledger-${this.fileName()}.xlsx`);
  }

  async exportPdf(): Promise<void> {
    if (!this.customerId || !this.filtered.length) return;
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const pageWidth = doc.internal.pageSize.getWidth();
    doc.setFontSize(14);
    doc.text(`${this.customerName()} - Customer Ledger`, pageWidth / 2, 12, { align: 'center' });
    const customer = this.customers.find(item => item.id === this.customerId);
    if (customer?.photoUrl) {
      const photo = await imageUrlToPngDataUrl(this.api.assetUrl(customer.photoUrl));
      if (photo) doc.addImage(photo, 'PNG', pageWidth - 37, 5, 24, 24);
    }
    doc.setFontSize(8);
    const summaryText = `Opening: ${fmtAmount(this.summary.opening)} | Khata: ${fmtAmount(this.summary.totalDebit)} | Payments: ${fmtAmount(this.summary.totalCredit)} | Balance: ${fmtAmount(this.summary.current)}`;
    const summaryLines = doc.splitTextToSize(summaryText, pageWidth - 24);
    doc.text(summaryLines, 12, 20);
    autoTable(doc, {
      startY: 20 + (summaryLines.length * 4),
      margin: { left: 12, right: 12, top: 12, bottom: 12 },
      theme: 'grid',
      pageBreak: 'auto',
      tableWidth: 'auto',
      styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak', valign: 'top' },
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold', halign: 'left' },
      columnStyles: { 0: { cellWidth: 31 }, 1: { cellWidth: 22 }, 2: { cellWidth: 55 }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
      head: [['Date', 'Reference', 'Description', 'Debit', 'Credit', 'Balance']],
      body: this.filtered.map(entry => [
        fmtDateTime(entry.date), referenceDisplay(entry.reference), entry.description, fmtAmount(entry.debit),
        fmtAmount(entry.credit), fmtAmount(entry.runningBalance || 0),
      ]),
    });
    const finalTable = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
    let signatureY = (finalTable?.finalY || 28) + 10;
    if (signatureY > doc.internal.pageSize.getHeight() - 24) {
      doc.addPage();
      signatureY = 24;
    }
    doc.line(pageWidth - 78, signatureY, pageWidth - 12, signatureY);
    const settings = this.data.getSettings();
    doc.setFontSize(8);
    doc.text(`Authorized Signature / ${settings.ownerName || 'Owner'} — ${settings.shopName}`, pageWidth - 78, signatureY + 5);
    doc.save(`ledger-${this.fileName()}.pdf`);
  }

  private async loadReport(): Promise<void> {
    if (!this.customerId) return;
    const customerId = this.customerId;
    const cycleId = this.selectedCycleId || undefined;
    const version = ++this.requestVersion;
    this.loadingLedger = true;
    this.changeDetector.markForCheck();
    try {
      const report = await this.customerLedger.getLedger(
        customerId,
        cycleId,
        false,
      );
      if (version !== this.requestVersion) return;
      if (cycleId && !report.cycles.some(cycle => cycle.id === cycleId)) {
        throw new Error('The requested ledger cycle was not returned.');
      }
      this.report = report;
      if (!cycleId) this.selectedCycleId = report.currentCycleId;
      this.entries = report.cycles.flatMap(cycle => cycle.entries.map(entry => ({
        date: entry.dateTimeUtc,
        reference: entry.reference,
        description: entry.description,
        debit: entry.debit,
        credit: entry.credit,
        type: entry.entryType === 'Opening' ? 'opening' : entry.entryType === 'Payment' ? 'payment' : 'credit',
        runningBalance: entry.runningBalance,
        affectsBalance: entry.affectsBalance,
      })));
      this.updateFiltered();
      this.changeDetector.markForCheck();
    } catch (error: unknown) {
      if (version === this.requestVersion) {
        this.toast.show('Ledger Load Failed', error instanceof Error ? error.message : 'Could not load ledger history', 'error');
        this.changeDetector.markForCheck();
      }
    } finally {
      if (version === this.requestVersion) {
        this.loadingLedger = false;
        this.changeDetector.markForCheck();
      }
    }
  }

  private async closeCycle(): Promise<void> {
    if (!this.report || this.isClosing) return;
    this.isClosing = true;
    try {
      const result = await this.customerLedger.closeLedger(
        this.customerId,
        true,
      );
      const customers = this.data.getCustomers().map(customer => customer.id === this.customerId
        ? {
          ...customer,
          currentLedgerCycleId: result.newActiveCycle.id,
          currentLedgerCycleNumber: result.newActiveCycle.cycleNumber,
          currentLedgerStartedAtUtc: result.newActiveCycle.startedAtUtc,
          currentLedgerOpeningBalance: result.newActiveCycle.openingBalance,
          retainedPreviousBalance: 0,
        }
        : customer);
      this.data.saveCustomers(customers);
      this.customers = customers;
      this.selectedCycleId = result.newActiveCycle.id;
      this.toast.show('Ledger Closed', 'The previous cycle is preserved and a new cycle has started.', 'success');
      this.load();
    } catch (error: unknown) {
      this.toast.show('Close Failed', error instanceof Error ? error.message : 'Could not close the ledger', 'error');
    } finally {
      this.isClosing = false;
      this.changeDetector.markForCheck();
    }
  }

  private async printReport(cycleId?: string): Promise<void> {
    if (!this.customerId || this.isPrinting) return;
    this.isPrinting = true;
    try {
      const report = await this.customerLedger.getLedger(this.customerId, cycleId, false);
      this.print.printCustomerLedgerReport(report, report.cycles);
    } catch (error: unknown) {
      this.toast.show('Print Failed', error instanceof Error ? error.message : 'Could not load the ledger report', 'error');
    } finally {
      this.isPrinting = false;
    }
  }

  private updateFiltered(): void {
    this.filtered = this.entries.filter(entry =>
      (!this.dateFrom || entry.date.slice(0, 10) >= this.dateFrom) &&
      (!this.dateTo || entry.date.slice(0, 10) <= this.dateTo));
    this.page = 1;
    const activity = this.filtered.filter(entry => entry.type !== 'opening' && entry.affectsBalance !== false);
    const cycle = this.selectedCycle();
    if (cycle) {
      this.summary = {
        opening: cycle.openingBalance,
        totalDebit: cycle.totalPurchases,
        totalCredit: cycle.totalPayments,
        current: cycle.closingBalance,
      };
    } else {
      const local = this.calc.customerLedger(this.customerId).summary;
      this.summary = {
        opening: local.opening,
        totalDebit: activity.reduce((sum, entry) => sum + Math.round(entry.debit * 100), 0) / 100,
        totalCredit: activity.reduce((sum, entry) => sum + Math.round(entry.credit * 100), 0) / 100,
        current: this.filtered[this.filtered.length - 1]?.runningBalance ?? local.current,
      };
    }

  }

  get pagedEntries(): LedgerEntry[] {
    return this.filtered.slice((this.page - 1) * this.pageSize, this.page * this.pageSize);
  }

  private customerName(): string {
    return this.customers.find(customer => customer.id === this.customerId)?.name || 'customer';
  }

  private fileName(): string {
    return this.customerName().toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'customer';
  }
}
