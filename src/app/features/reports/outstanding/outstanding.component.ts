import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Customer } from '../../../core/models/customer.model';
import { CalcService } from '../../../core/services/calc.service';
import { DataService } from '../../../core/services/data.service';
import { LayoutService } from '../../../core/services/layout.service';
import { fmtDate, fromPaisa, toPaisa } from '../../../core/utils/formatters';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ExpandableTextComponent } from '../../../shared/components/expandable-text/expandable-text.component';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';

@Component({
  selector: 'app-outstanding',
  standalone: true,
  imports: [FormsModule, RouterLink, CurrencyFormatPipe, EmptyStateComponent, ExpandableTextComponent, PaginationComponent],
  template: `
    <div class="page-head"><h1>Outstanding Balances</h1><button class="btn btn-navy" (click)="print()"><i class="fas fa-print"></i> Export / Print</button></div>
    <div class="card toolbar"><div class="search-input-wrap"><i class="fas fa-search"></i>
      <input [(ngModel)]="search" (ngModelChange)="scheduleSearch()" placeholder="Search customer"></div></div>
    @if (filtered.length) {
      <div class="card table-wrap"><table class="data-table">
        <thead><tr><th>#</th><th>Customer</th><th>Mobile</th><th>Balance</th><th>Last Transaction</th><th>Action</th></tr></thead>
        <tbody>
          @for (customer of paged; track customer.id; let i = $index) {
            <tr><td>{{i+1}}</td><td><app-expandable-text [text]="customer.name" [limit]="32"></app-expandable-text></td>
              <td>{{customer.mobile}}</td><td class="amount text-red">{{balance(customer.id)|currencyFormat}}</td>
              <td>{{fmtDate(lastTxDate(customer.id))}}</td>
              <td><a class="btn btn-xs btn-outline" [routerLink]="['/ledger']" [queryParams]="{customer:customer.id}">Ledger</a></td>
            </tr>
          }
          <tr><td colspan="3"><b>Total</b></td><td class="amount text-red"><b>{{total|currencyFormat}}</b></td><td colspan="2"></td></tr>
        </tbody>
      </table><app-pagination [totalItems]="filtered.length" [page]="page" [pageSize]="pageSize"
        (pageChange)="page=$event" (pageSizeChange)="pageSize=$event"></app-pagination></div>
    } @else {
      <app-empty-state icon="fa-hand-holding-usd" title="No outstanding balances" message="No customers have an outstanding balance matching your search."></app-empty-state>
    }
  `,
})
export class OutstandingComponent implements OnInit, OnDestroy {
  private readonly layout = inject(LayoutService);
  private readonly data = inject(DataService);
  private readonly calc = inject(CalcService);
  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private customers: Customer[] = [];
  private balances = new Map<string, number>();
  private lastActivity = new Map<string, string>();
  search = '';
  filtered: Customer[] = [];
  page = 1;
  pageSize = 10;
  total = 0;
  fmtDate = fmtDate;

  ngOnInit(): void {
    this.layout.setTitle('Outstanding Balances');
    this.customers = this.data.getCustomers();
    this.balances = this.calc.customerBalances();
    this.lastActivity = this.calc.customerLastActivityDates();
    this.apply();
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }

  scheduleSearch(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.apply(), 160);
  }

  apply(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = undefined;
    const query = this.search.trim().toLowerCase();
    this.filtered = this.customers
      .filter(customer => customer.status === 'Active' && this.balance(customer.id) > 0 &&
        (!query || customer.name.toLowerCase().includes(query) || customer.id.toLowerCase().includes(query) ||
          customer.mobile.toLowerCase().includes(query)))
      .sort((a, b) => this.balance(b.id) - this.balance(a.id));
    this.total = fromPaisa(this.filtered.reduce((sum, customer) => sum + toPaisa(this.balance(customer.id)), 0));
    this.page = 1;
  }

  get paged(): Customer[] {
    return this.filtered.slice((this.page - 1) * this.pageSize, this.page * this.pageSize);
  }

  balance(customerId: string): number {
    return this.balances.get(customerId) || 0;
  }

  lastTxDate(customerId: string): string | null {
    return this.lastActivity.get(customerId) || null;
  }

  print(): void {
    window.print();
  }
}
