import { Component, OnInit, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Customer } from '../../core/models/customer.model';
import { Payment } from '../../core/models/payment.model';
import { Transaction } from '../../core/models/transaction.model';
import { CalcService } from '../../core/services/calc.service';
import { DataService } from '../../core/services/data.service';
import { LayoutService } from '../../core/services/layout.service';
import { fmtDateTime, referenceDisplay } from '../../core/utils/formatters';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { ExpandableTextComponent } from '../../shared/components/expandable-text/expandable-text.component';

type BalanceTier = 'Highest' | 'Medium' | 'Low' | 'Cleared';

interface DashboardCustomer {
  customer: Customer;
  balance: number;
  tier: BalanceTier;
}

interface ActivityDay {
  date: string;
  label: string;
  entries: number;
  payments: number;
  entryHeight: number;
}

interface BalanceComparison {
  label: 'Highest' | 'Lowest';
  customer: Customer;
  balance: number;
  width: number;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DecimalPipe, RouterLink, CurrencyFormatPipe, ExpandableTextComponent],
  styleUrl: './dashboard.component.css',
  template: `
    <section class="dashboard-page" [class.theme-enabled]="themeEnabled">
    <div class="page-head dashboard-page-head">
      <div><h1>Dashboard</h1><p class="subtitle">ShopKhata overview</p></div>
      <button type="button" class="theme-toggle" role="switch" [attr.aria-checked]="themeEnabled"
        [attr.aria-label]="'Application color theme ' + (themeEnabled ? 'on' : 'off')"
        (click)="toggleTheme()">
        <span class="theme-toggle-track" aria-hidden="true"><span></span></span>
        <span>Theme {{themeEnabled ? 'ON' : 'OFF'}}</span>
      </button>
    </div>
    <div class="stats-grid">
      <div class="stat-card"><span>Total Customers</span><strong>{{totalCustomers}}</strong></div>
      <div class="stat-card red"><span>Outstanding Receivable</span><strong>{{totalOutstanding|currencyFormat}}</strong></div>
      <div class="stat-card orange"><span>Today's Khata Entries</span><strong>{{todaysEntries.length}}</strong></div>
      <div class="stat-card green"><span>Today's Received</span><strong>{{todaysPaymentTotal|currencyFormat}}</strong></div>
      <div class="stat-card"><span>Total Transactions</span><strong>{{totalTransactions}}</strong></div>
    </div>
    <div class="card">
      <h3 class="card-title"><i class="fas fa-bolt"></i> Quick Actions</h3>
      <div class="quick-actions">
        <a class="btn btn-primary" routerLink="/customers/add"><i class="fas fa-user-plus"></i> Add Customer</a>
        <a class="btn btn-primary" routerLink="/khata/new"><i class="fas fa-plus-circle"></i> New Khata Entry</a>
        <a class="btn btn-green" routerLink="/payments/receive"><i class="fas fa-money-bill-wave"></i> Receive Payment</a>
        <a class="btn btn-outline" routerLink="/customers"><i class="fas fa-users"></i> View Customers</a>
        <a class="btn btn-navy" routerLink="/reports/daily"><i class="fas fa-chart-bar"></i> View Reports</a>
      </div>
    </div>
    <div class="dashboard-chart-grid">
      <div class="card">
        <h3 class="card-title"><i class="fas fa-chart-bar"></i> Last 7 Days Activity</h3>
        <div class="bar-chart" role="group" aria-label="Khata entries for the last seven days">
          @for (day of chartData; track day.date) {
            <div class="bar-column">
              <span class="bar-value">{{day.entries|currencyFormat}}</span>
              <div class="bar entry" [style.height.%]="day.entryHeight"
                [attr.aria-label]="day.label + ': ' + (day.entries|currencyFormat)"
                [title]="day.label + ': ' + (day.entries|currencyFormat)"></div>
              <small>{{day.label}}</small>
            </div>
          }
        </div>
        <div class="dashboard-chart-legend"><span><i class="entries-dot"></i>Khata entries</span></div>
      </div>
      <div class="card">
        <h3 class="card-title"><i class="fas fa-chart-line"></i> Entries vs. Payments</h3>
        @if (hasActivity) {
          <div class="dashboard-line-chart">
            <svg viewBox="0 0 700 220" role="img" aria-label="Khata entries and payments over the last seven days">
              <line x1="35" y1="30" x2="665" y2="30" class="chart-grid-line"></line>
              <line x1="35" y1="105" x2="665" y2="105" class="chart-grid-line"></line>
              <line x1="35" y1="180" x2="665" y2="180" class="chart-grid-line"></line>
              <polyline [attr.points]="linePoints('entries')" class="dashboard-line entries-line"></polyline>
              <polyline [attr.points]="linePoints('payments')" class="dashboard-line payments-line"></polyline>
              @for (point of chartPoints('entries'); track point.x; let index = $index) {
                <circle [attr.cx]="point.x" [attr.cy]="point.y" r="4" class="chart-point entries-point">
                  <title>{{chartData[index].label}} Khata entries: {{chartData[index].entries|currencyFormat}}</title>
                </circle>
              }
              @for (point of chartPoints('payments'); track point.x; let index = $index) {
                <circle [attr.cx]="point.x" [attr.cy]="point.y" r="4" class="chart-point payments-point">
                  <title>{{chartData[index].label}} Payments: {{chartData[index].payments|currencyFormat}}</title>
                </circle>
              }
            </svg>
            <div class="dashboard-chart-labels">@for (day of chartData; track day.date) { <small>{{day.label}}</small> }</div>
            <div class="dashboard-chart-legend"><span><i class="entries-dot"></i>Khata entries</span><span><i class="payments-dot"></i>Payments</span></div>
          </div>
        } @else {
          <p class="text-muted balance-empty">No activity in the last seven days.</p>
        }
      </div>
    </div>
    <div class="dashboard-chart-grid">
      <div class="card">
        <h3 class="card-title"><i class="fas fa-chart-pie"></i> Activity Distribution</h3>
        @if (hasActivity) {
          <div class="activity-distribution">
            <svg class="activity-doughnut" viewBox="0 0 120 120" role="img" aria-label="Distribution of khata entries and payments">
              <circle cx="60" cy="60" r="52" class="doughnut-track"></circle>
              <circle cx="60" cy="60" r="52" class="doughnut-segment entries-segment"
                [attr.stroke-dasharray]="entryCircumference + ' ' + doughnutCircumference">
                <title>Khata entries: {{entryActivityTotal|currencyFormat}} ({{entryShare|number:'1.0-0'}}%)</title>
              </circle>
              <circle cx="60" cy="60" r="52" class="doughnut-segment payments-segment"
                [attr.stroke-dasharray]="paymentCircumference + ' ' + doughnutCircumference"
                [attr.stroke-dashoffset]="-entryCircumference">
                <title>Payments: {{paymentActivityTotal|currencyFormat}} ({{100-entryShare|number:'1.0-0'}}%)</title>
              </circle>
              <text x="60" y="57" text-anchor="middle" class="doughnut-total">{{activityTotal|currencyFormat}}</text>
              <text x="60" y="72" text-anchor="middle" class="doughnut-caption">7-day total</text>
            </svg>
            <div class="activity-distribution-legend">
              <div><span class="activity-legend-label"><i class="entries-dot"></i>Khata entries</span><strong>{{entryActivityTotal|currencyFormat}} ({{entryShare|number:'1.0-0'}}%)</strong></div>
              <div><span class="activity-legend-label"><i class="payments-dot"></i>Payments</span><strong>{{paymentActivityTotal|currencyFormat}} ({{100-entryShare|number:'1.0-0'}}%)</strong></div>
            </div>
          </div>
        } @else {
          <p class="text-muted balance-empty">No activity to display.</p>
        }
      </div>
      <div class="card">
        <h3 class="card-title"><i class="fas fa-scale-balanced"></i> Highest vs. Lowest Balance</h3>
        @if (balanceComparison.length) {
          <div class="balance-comparison">
            @for (item of balanceComparison; track item.label) {
              <div class="balance-comparison-item">
                <div class="balance-comparison-heading">
                  <strong>{{item.label}}: <app-expandable-text [text]="item.customer.name" [limit]="28"></app-expandable-text></strong>
                  <span class="amount">{{item.balance|currencyFormat}}</span>
                </div>
                <div class="balance-bar-track" role="img" [attr.aria-label]="item.label + ' balance ' + item.balance">
                  <div class="balance-bar-fill" [class.highest]="item.label==='Highest'" [class.lowest]="item.label==='Lowest'"
                    [style.width.%]="item.width"></div>
                </div>
              </div>
            }
          </div>
        } @else {
          <p class="text-muted balance-empty">No outstanding balances to compare.</p>
        }
      </div>
    </div>
    <div class="dashboard-grid">
      <div class="card dashboard-recent-card">
        <h3 class="card-title">Recent Khata Transactions</h3>
        <div class="table-wrap dashboard-recent-scroll"><table class="data-table dashboard-recent-table">
          <thead><tr><th>Ref</th><th>Customer</th><th>Items</th><th>Amount</th><th>Date</th></tr></thead>
          <tbody>
            @for (transaction of recentTransactions; track transaction.id) {
              <tr><td>{{referenceDisplay(transaction.reference)}}</td><td><app-expandable-text [text]="customerName(transaction.customerId)" [limit]="28"></app-expandable-text></td>
                <td><app-expandable-text [text]="itemSummary(transaction.items)"></app-expandable-text></td>
                <td class="amount">{{transaction.total|currencyFormat}}</td><td>{{fmtDate(transaction.dateTime)}}</td></tr>
            } @empty { <tr><td colspan="5" class="text-center">No transactions</td></tr> }
          </tbody>
        </table></div>
      </div>
      <div class="card dashboard-recent-card">
        <h3 class="card-title">Recent Payments</h3>
        <div class="table-wrap dashboard-recent-scroll"><table class="data-table dashboard-recent-table payments-recent-table">
          <thead><tr><th>Ref</th><th>Customer</th><th>Amount</th><th>Date</th></tr></thead>
          <tbody>
            @for (payment of recentPayments; track payment.id) {
              <tr><td>{{payment.reference}}</td><td><app-expandable-text [text]="customerName(payment.customerId)" [limit]="28"></app-expandable-text></td>
                <td class="amount text-green">{{payment.amount|currencyFormat}}</td><td>{{fmtDate(payment.dateTime)}}</td></tr>
            } @empty { <tr><td colspan="4" class="text-center">No payments</td></tr> }
          </tbody>
        </table></div>
      </div>
    </div>
    <div class="card">
      <h3 class="card-title">Outstanding Customers</h3>
      <div class="balance-legend" aria-label="Balance levels">
        @for (tier of balanceTiers; track tier.label) {
          <span class="balance-tier"><span [class]="'balance-tier-dot ' + tier.class" aria-hidden="true"></span>{{tier.label}}</span>
        }
      </div>
      <div class="table-wrap"><table class="data-table dashboard-outstanding-table">
        <thead><tr><th>Customer</th><th>Mobile</th><th>Level</th><th>Balance</th><th>Action</th></tr></thead>
        <tbody>
          @for (row of topOutstanding; track row.customer.id) {
            <tr><td><app-expandable-text [text]="row.customer.name" [limit]="28"></app-expandable-text></td>
              <td>{{row.customer.mobile}}</td>
              <td><span class="balance-tier"><span [class]="'balance-tier-dot balance-tier-' + row.tier.toLowerCase()"
                [attr.aria-label]="row.tier" [title]="row.tier"></span>{{row.tier}}</span></td>
              <td class="amount" [class.text-red]="row.balance>0">{{row.balance|currencyFormat}}</td>
              <td><a class="btn btn-xs btn-outline" [routerLink]="['/ledger']" [queryParams]="{customer:row.customer.id}">Ledger</a></td>
            </tr>
          } @empty { <tr><td colspan="5" class="text-center">No outstanding balances</td></tr> }
        </tbody>
      </table></div>
    </div>
    </section>
  `,
})
export class DashboardComponent implements OnInit {
  private readonly layout = inject(LayoutService);
  private readonly data = inject(DataService);
  private readonly calc = inject(CalcService);

  readonly balanceTiers = [
    { label: 'Top / Highest', class: 'balance-tier-highest' },
    { label: 'Medium', class: 'balance-tier-medium' },
    { label: 'Low', class: 'balance-tier-low' },
    { label: 'Cleared', class: 'balance-tier-cleared' },
  ];
  totalCustomers = 0;
  totalOutstanding = 0;
  totalTransactions = 0;
  todaysPaymentTotal = 0;
  todaysEntries: Transaction[] = [];
  recentTransactions: Transaction[] = [];
  recentPayments: Payment[] = [];
  topOutstanding: DashboardCustomer[] = [];
  chartData: ActivityDay[] = [];
  balanceComparison: BalanceComparison[] = [];
  themeEnabled = true;
  fmtDate = fmtDateTime;
  referenceDisplay = referenceDisplay;
  private customerNames = new Map<string, string>();
  readonly doughnutCircumference = 2 * Math.PI * 52;

  get entryActivityTotal(): number {
    return this.chartData.reduce((sum, day) => sum + day.entries, 0);
  }

  get paymentActivityTotal(): number {
    return this.chartData.reduce((sum, day) => sum + day.payments, 0);
  }

  get activityTotal(): number {
    return this.entryActivityTotal + this.paymentActivityTotal;
  }

  get hasActivity(): boolean {
    return this.activityTotal > 0;
  }

  get entryShare(): number {
    return this.activityTotal ? this.entryActivityTotal / this.activityTotal * 100 : 0;
  }

  get entryCircumference(): number {
    return this.doughnutCircumference * this.entryActivityTotal / (this.activityTotal || 1);
  }

  get paymentCircumference(): number {
    return this.doughnutCircumference * this.paymentActivityTotal / (this.activityTotal || 1);
  }

  toggleTheme(): void {
    this.themeEnabled = !this.themeEnabled;
    this.layout.setDarkMode(!this.themeEnabled);
  }

  linePoints(series: 'entries' | 'payments'): string {
    return this.chartPoints(series).map(point => `${point.x},${point.y}`).join(' ');
  }

  chartPoints(series: 'entries' | 'payments'): { x: number; y: number }[] {
    const max = Math.max(1, ...this.chartData.flatMap(day => [day.entries, day.payments]));
    return this.chartData.map((day, index) => ({
      x: 35 + index * (630 / Math.max(1, this.chartData.length - 1)),
      y: 180 - day[series] / max * 150,
    }));
  }

  ngOnInit(): void {
    this.layout.setTitle('Dashboard');
    this.themeEnabled = !this.layout.darkMode;
    const customers = this.data.getCustomers();
    const transactions = this.data.getTransactions();
    const payments = this.data.getPayments();
    const balances = this.calc.customerBalances();
    const activeCustomers = customers.filter(customer => customer.status === 'Active');
    const highestBalance = activeCustomers.reduce(
      (highest, customer) => Math.max(highest, balances.get(customer.id) || 0), 0,
    );
    this.customerNames = new Map(customers.map(customer => [customer.id, customer.name]));
    this.totalCustomers = customers.length;
    this.totalOutstanding = activeCustomers.reduce(
      (sum, customer) => sum + Math.round((balances.get(customer.id) || 0) * 100), 0,
    ) / 100;
    this.totalTransactions = this.calc.totalTransactions();
    this.todaysPaymentTotal = this.calc.todaysPaymentTotal();
    this.todaysEntries = this.calc.todaysEntries();
    this.recentTransactions = [...transactions].sort((a, b) => b.dateTime.localeCompare(a.dateTime)).slice(0, 5);
    this.recentPayments = [...payments].sort((a, b) => b.dateTime.localeCompare(a.dateTime)).slice(0, 5);
    this.topOutstanding = activeCustomers
      .map(customer => {
        const balance = balances.get(customer.id) || 0;
        const tier: BalanceTier = balance <= 0 ? 'Cleared'
          : balance === highestBalance ? 'Highest'
            : balance >= highestBalance * 0.5 ? 'Medium' : 'Low';
        return { customer, balance, tier };
      })
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 5);

    const positiveBalances = activeCustomers
      .map(customer => ({ customer, balance: balances.get(customer.id) || 0 }))
      .filter(item => item.balance > 0)
      .sort((a, b) => b.balance - a.balance);
    if (positiveBalances.length) {
      const highest = positiveBalances[0];
      const lowest = positiveBalances[positiveBalances.length - 1];
      this.balanceComparison = [
        { label: 'Highest', ...highest, width: 100 },
        { label: 'Lowest', ...lowest, width: highest.balance ? lowest.balance / highest.balance * 100 : 0 },
      ];
    }

    const today = new Date();
    const dayAmounts = new Map<string, { entries: number; payments: number }>();
    for (let offset = 6; offset >= 0; offset--) {
      const date = new Date(today);
      date.setDate(date.getDate() - offset);
      const key = date.toISOString().slice(0, 10);
      dayAmounts.set(key, { entries: 0, payments: 0 });
    }
    for (const transaction of transactions) {
      const key = transaction.dateTime.slice(0, 10);
      if (transaction.status === 'Completed' && !transaction.reversed && dayAmounts.has(key)) {
        const amounts = dayAmounts.get(key)!;
        amounts.entries += Math.round(transaction.total * 100) / 100;
      }
    }
    for (const payment of payments) {
      const amounts = dayAmounts.get(payment.dateTime.slice(0, 10));
      if (payment.status === 'Completed' && amounts) {
        amounts.payments += Math.round(payment.amount * 100) / 100;
      }
    }
    const maxDayAmount = Math.max(1, ...[...dayAmounts.values()].map(amount => amount.entries));
    this.chartData = [...dayAmounts].map(([date, amounts]) => ({
      date,
      label: new Date(`${date}T00:00:00`).toLocaleDateString('en-PK', { weekday: 'short' }),
      entries: amounts.entries,
      payments: amounts.payments,
      entryHeight: amounts.entries / maxDayAmount * 100,
    }));
  }

  customerName(id: string): string {
    return this.customerNames.get(id) || 'Unknown';
  }

  itemSummary(items: Transaction['items']): string {
    return items.map(item => item.desc).join(', ');
  }
}
