import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { LayoutService } from '../../../core/services/layout.service';
import { DataService } from '../../../core/services/data.service';
import { CalcService, LedgerEntry } from '../../../core/services/calc.service';
import { CustomerLedgerService } from '../../../core/services/customer-ledger.service';
import { CustomerLedgerCycle, CustomerLedgerReport } from '../../../core/models/customer-ledger.model';
import { PrintService } from '../../../core/services/print.service';
import { ModalService } from '../../../core/services/modal.service';
import { ToastService } from '../../../core/services/toast.service';
import { fmtAmount, fmtDateTime } from '../../../core/utils/formatters';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { CustomerSearchSelectComponent } from '../../../shared/components/customer-search-select/customer-search-select.component';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

@Component({
  selector: 'app-ledger',
  standalone: true,
  imports: [FormsModule, CurrencyFormatPipe, EmptyStateComponent, CustomerSearchSelectComponent],
  template: `
<div class="page-head">
  <h1>Customer Ledger</h1>
  <div class="ledger-export-actions">
    <button class="btn btn-outline" (click)="exportExcel()" [disabled]="!customerId||!filtered.length">Excel</button>
    <button class="btn btn-navy" (click)="exportPdf()" [disabled]="!customerId||!filtered.length">PDF</button>
    <button class="btn btn-outline" (click)="printCurrentLedger()" [disabled]="!customerId||isPrinting">Print Current</button>
    <button class="btn btn-outline" (click)="printPreviousLedger()" [disabled]="!customerId||!hasPreviousCycles()||isPrinting">Print Previous</button>
    <button class="btn btn-outline" (click)="printCompleteHistory()" [disabled]="!customerId||isPrinting">Print Complete History</button>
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
      <select [ngModel]="completeHistory?'all':selectedCycleId" (ngModelChange)="selectCycle($event)">
        @for(cycle of report!.availableCycles;track cycle.id){
          <option [value]="cycle.id">Cycle {{cycle.cycleNumber}}{{cycle.isActive?' (Current)':' (Closed)'}}</option>
        }
        <option value="all">Complete Customer History</option>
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
    <h3>{{report.customerName}} — {{completeHistory?'Complete Customer History':selectedCycleLabel()}}</h3>
    @if(selectedCycle(); as cycle){
      <div class="ledger-summary-grid">
        <div class="ledger-summary-item"><small>Opening Balance</small><b>{{cycle.openingBalance|currencyFormat}}</b></div>
        <div class="ledger-summary-item"><small>Total Purchases</small><b class="text-orange">{{cycle.totalPurchases|currencyFormat}}</b></div>
        <div class="ledger-summary-item"><small>Payments Received</small><b class="text-green">{{cycle.totalPayments|currencyFormat}}</b></div>
        <div class="ledger-summary-item"><small>Remaining Balance</small><b>{{cycle.closingBalance|currencyFormat}}</b></div>
        @if(completeHistory){<div class="ledger-summary-item"><small>Total Customer Outstanding</small><b>{{report.totalOutstanding|currencyFormat}}</b></div>}
      </div>
    }
    @if(!completeHistory&&selectedCycle()&&!selectedCycle()?.closedAtUtc){
      <div class="form-grid">
        <div class="form-group">
          <label>Outstanding balance handling</label>
          <select [(ngModel)]="balanceDisposition">
            <option value="KeepPreviousBalance">Keep Previous Balance</option>
            <option value="CarryForwardBalance">Carry Forward Balance</option>
          </select>
        </div>
        <div class="form-group">
          <label>&nbsp;</label>
          <button class="btn btn-danger" (click)="confirmCloseCycle()" [disabled]="isClosing">Close Current Ledger</button>
        </div>
      </div>
      <p class="text-muted">Review the complete cycle summary below before closing. A new cycle will start immediately.</p>
    }
  </div>
}
@if(customerId&&filtered.length){
  <div class="ledger-summary-grid">
    <div class="ledger-summary-item"><small>Opening Balance</small><b>{{summary.opening|currencyFormat}}</b></div>
    <div class="ledger-summary-item"><small>Total Khata</small><b class="text-orange">{{summary.totalDebit|currencyFormat}}</b></div>
    <div class="ledger-summary-item"><small>Total Payments</small><b class="text-green">{{summary.totalCredit|currencyFormat}}</b></div>
    <div class="ledger-summary-item"><small>Current Outstanding</small><b [class.text-red]="summary.current>0">{{summary.current|currencyFormat}}</b></div>
    @if(report&&!completeHistory){<div class="ledger-summary-item"><small>Total Customer Outstanding</small><b [class.text-red]="report.totalOutstanding>0">{{report.totalOutstanding|currencyFormat}}</b></div>}
  </div>
  @for(cycle of displayedCycles();track cycle.id){
    <div class="card">
      <h3>Cycle {{cycle.cycleNumber}} Summary</h3>
      <div class="ledger-summary-grid">
        <div class="ledger-summary-item"><small>Period</small><b>{{fmtDate(cycle.startedAtUtc)}} – {{cycle.closedAtUtc?fmtDate(cycle.closedAtUtc):'Current'}}</b></div>
        <div class="ledger-summary-item"><small>Opening Balance</small><b>{{cycle.openingBalance|currencyFormat}}</b></div>
        <div class="ledger-summary-item"><small>Total Purchases</small><b class="text-orange">{{cycle.totalPurchases|currencyFormat}}</b></div>
        <div class="ledger-summary-item"><small>Payments Received</small><b class="text-green">{{cycle.totalPayments|currencyFormat}}</b></div>
        <div class="ledger-summary-item"><small>{{cycle.closedAtUtc?'Closing':'Current'}} Balance</small><b>{{cycle.closingBalance|currencyFormat}}</b></div>
        @if(cycle.balanceDisposition){<div class="ledger-summary-item"><small>Outstanding Handling</small><b>{{cycle.balanceDisposition}}</b></div>}
      </div>
    </div>
  }
  <div class="card table-wrap">
    <table class="data-table">
      <thead><tr><th>Date</th><th>Reference</th><th>Description</th><th>Debit (Khata)</th><th>Credit (Payment)</th><th>Running Balance</th></tr></thead>
      <tbody>@for(e of filtered;track e.reference+e.date){
        <tr><td>{{fmtDate(e.date)}}</td><td>{{e.reference}}</td><td>{{e.description}}</td>
          <td class="amount text-orange">{{e.debit?fmtAmount(e.debit):'—'}}</td>
          <td class="amount text-green">{{e.credit?fmtAmount(e.credit):'—'}}</td>
          <td class="amount">{{e.runningBalance|currencyFormat}}</td>
        </tr>
      }</tbody>
    </table>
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
  private readonly customerLedger = inject(CustomerLedgerService);
  private readonly print = inject(PrintService);
  private readonly modal = inject(ModalService);
  private readonly toast = inject(ToastService);

  customers = this.data.getCustomers();
  customerId = '';
  dateFrom = '';
  dateTo = '';
  entries: LedgerEntry[] = [];
  filtered: LedgerEntry[] = [];
  summary = { opening: 0, totalDebit: 0, totalCredit: 0, current: 0 };
  report?: CustomerLedgerReport;
  selectedCycleId = '';
  completeHistory = false;
  loadingLedger = false;
  isClosing = false;
  isPrinting = false;
  balanceDisposition = 'KeepPreviousBalance';
  fmtDate = fmtDateTime;
  fmtAmount = fmtAmount;
  private requestVersion = 0;

  ngOnInit(): void {
    this.layout.setTitle('Customer Ledger');
    this.customerId = this.route.snapshot.queryParamMap.get('customer') || '';
    this.load();
  }

  load(): void {
    if (!this.customerId) {
      this.requestVersion++;
      this.entries = [];
      this.filtered = [];
      this.report = undefined;
      this.summary = { opening: 0, totalDebit: 0, totalCredit: 0, current: 0 };
      return;
    }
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
    this.completeHistory = false;
    this.report = undefined;
    this.load();
  }

  selectCycle(value: string): void {
    this.completeHistory = value === 'all';
    if (!this.completeHistory) this.selectedCycleId = value;
    this.loadReport();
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
    return this.displayedCycles().find(cycle => cycle.id === this.selectedCycleId)
      || this.displayedCycles()[0];
  }

  selectedCycleLabel(): string {
    const cycle = this.selectedCycle();
    return cycle ? `Ledger Cycle ${cycle.cycleNumber}` : 'Ledger';
  }

  hasPreviousCycles(): boolean {
    return !!this.report?.availableCycles.some(cycle => !cycle.isActive);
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
      `Balance handling: ${this.balanceDisposition === 'CarryForwardBalance' ? 'Carry Forward Balance' : 'Keep Previous Balance'}`,
      'Closing starts a new ledger cycle for this customer.',
    ].join('\n');
    this.modal.confirm('Review and Close Ledger', message, () => { void this.closeCycle(); });
  }

  async printCurrentLedger(): Promise<void> {
    await this.printReport(undefined, false);
  }

  async printPreviousLedger(): Promise<void> {
    const previous = this.report?.availableCycles.find(cycle => cycle.id === this.selectedCycleId && !cycle.isActive)
      || this.report?.availableCycles.filter(cycle => !cycle.isActive).slice(-1)[0];
    if (previous) await this.printReport(previous.id, false);
  }

  async printCompleteHistory(): Promise<void> {
    await this.printReport(undefined, true);
  }

  exportExcel(): void {
    if (!this.customerId || !this.filtered.length) return;
    const rows = this.filtered.map(entry => [
      fmtDateTime(entry.date), entry.reference, entry.description, entry.debit || 0,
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

  exportPdf(): void {
    if (!this.customerId || !this.filtered.length) return;
    const doc = new jsPDF();
    doc.text(`${this.customerName()} - Customer Ledger`, 14, 15);
    doc.text(`Opening: ${fmtAmount(this.summary.opening)} | Khata: ${fmtAmount(this.summary.totalDebit)} | Payments: ${fmtAmount(this.summary.totalCredit)} | Balance: ${fmtAmount(this.summary.current)}`, 14, 23);
    autoTable(doc, {
      startY: 30,
      head: [['Date', 'Reference', 'Description', 'Debit', 'Credit', 'Balance']],
      body: this.filtered.map(entry => [
        fmtDateTime(entry.date), entry.reference, entry.description, fmtAmount(entry.debit),
        fmtAmount(entry.credit), fmtAmount(entry.runningBalance || 0),
      ]),
    });
    doc.save(`ledger-${this.fileName()}.pdf`);
  }

  private async loadReport(): Promise<void> {
    if (!this.customerId) return;
    const version = ++this.requestVersion;
    this.loadingLedger = true;
    try {
      const report = await this.customerLedger.getLedger(
        this.customerId,
        this.completeHistory ? undefined : this.selectedCycleId || undefined,
        this.completeHistory,
      );
      if (version !== this.requestVersion) return;
      this.report = report;
      if (!this.completeHistory && !this.selectedCycleId) this.selectedCycleId = report.currentCycleId;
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
    } catch (error: unknown) {
      if (version === this.requestVersion) {
        this.toast.show('Ledger Load Failed', error instanceof Error ? error.message : 'Could not load ledger history', 'error');
      }
    } finally {
      if (version === this.requestVersion) this.loadingLedger = false;
    }
  }

  private async closeCycle(): Promise<void> {
    if (!this.report || this.isClosing) return;
    this.isClosing = true;
    try {
      const result = await this.customerLedger.closeLedger(
        this.customerId,
        this.balanceDisposition === 'CarryForwardBalance',
      );
      const currentCustomer = this.data.getCustomers().find(customer => customer.id === this.customerId);
      const customers = this.data.getCustomers().map(customer => customer.id === this.customerId
        ? {
          ...customer,
          currentLedgerCycleId: result.newActiveCycle.id,
          currentLedgerCycleNumber: result.newActiveCycle.cycleNumber,
          currentLedgerStartedAtUtc: result.newActiveCycle.startedAtUtc,
          currentLedgerOpeningBalance: result.newActiveCycle.openingBalance,
          retainedPreviousBalance: (currentCustomer?.retainedPreviousBalance || 0) +
            (this.balanceDisposition === 'KeepPreviousBalance' ? result.closedCycle.closingBalance || 0 : 0),
        }
        : customer);
      this.data.saveCustomers(customers);
      this.customers = customers;
      this.selectedCycleId = result.newActiveCycle.id;
      this.completeHistory = false;
      this.toast.show('Ledger Closed', 'The previous cycle is preserved and a new cycle has started.', 'success');
      this.load();
    } catch (error: unknown) {
      this.toast.show('Close Failed', error instanceof Error ? error.message : 'Could not close the ledger', 'error');
    } finally {
      this.isClosing = false;
    }
  }

  private async printReport(cycleId?: string, completeHistory = false): Promise<void> {
    if (!this.customerId || this.isPrinting) return;
    this.isPrinting = true;
    try {
      const report = await this.customerLedger.getLedger(this.customerId, cycleId, completeHistory);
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
    const activity = this.filtered.filter(entry => entry.type !== 'opening' && entry.affectsBalance !== false);
    this.summary = {
      opening: this.report
        ? this.displayedCycles().reduce((sum, cycle) => sum + cycle.openingBalance, 0)
        : this.calc.customerLedger(this.customerId).summary.opening,
      totalDebit: activity.reduce((sum, entry) => sum + Math.round(entry.debit * 100), 0) / 100,
      totalCredit: activity.reduce((sum, entry) => sum + Math.round(entry.credit * 100), 0) / 100,
      current: this.filtered[this.filtered.length - 1]?.runningBalance ??
        (this.report ? this.selectedCycle()?.openingBalance || 0 : this.calc.customerLedger(this.customerId).summary.opening),
    };
    if (this.completeHistory && this.report) this.summary.current = this.report.totalOutstanding;
  }

  private customerName(): string {
    return this.customers.find(customer => customer.id === this.customerId)?.name || 'customer';
  }

  private fileName(): string {
    return this.customerName().toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'customer';
  }
}
