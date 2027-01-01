import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app.component';
import { Customer } from './core/models/customer.model';
import { CalcService } from './core/services/calc.service';
import { DataService } from './core/services/data.service';
import { LayoutService } from './core/services/layout.service';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { Transaction } from './core/models/transaction.model';
import { Payment } from './core/models/payment.model';

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([])],
    })
      .compileComponents();
  });

  describe('DashboardComponent', () => {
    it('shows only the five newest records and five highest balances', async () => {
      const layout = { setTitle: vi.fn(), setDarkMode: vi.fn(), darkMode: false };
      const customers: Customer[] = Array.from({ length: 7 }, (_, index) => ({
        id: `customer-${index}`,
        name: `Customer ${index}`,
        mobile: `555${index}`,
        openingBalance: 0,
        createdDate: '',
        status: 'Active',
      }));
      const transactions: Transaction[] = Array.from({ length: 7 }, (_, index) => ({
        id: `tx-${index}`,
        reference: `KH-${index}`,
        customerId: customers[0].id,
        dateTime: new Date(Date.now() - index * 1000).toISOString(),
        items: [],
        total: 10,
        createdBy: 'owner',
        status: 'Completed',
        reversed: false,
      }));
      const payments: Payment[] = transactions.map((transaction, index) => ({
        id: `pay-${index}`,
        reference: `PM-${index}`,
        customerId: customers[0].id,
        amount: 10,
        dateTime: transaction.dateTime,
        method: 'Cash',
        createdBy: 'owner',
        status: 'Completed',
      }));
      await TestBed.configureTestingModule({
        imports: [DashboardComponent],
        providers: [
          provideRouter([]),
          { provide: DataService, useValue: { getCustomers: () => customers, getTransactions: () => transactions, getPayments: () => payments } },
          { provide: CalcService, useValue: {
            customerBalances: () => new Map(customers.map((customer, index) => [customer.id, 100 - index])),
            totalTransactions: () => transactions.length,
            todaysPaymentTotal: () => 0,
            todaysEntries: () => [],
          } },
          { provide: LayoutService, useValue: layout },
        ],
      }).compileComponents();

      const fixture = TestBed.createComponent(DashboardComponent);
      fixture.detectChanges();

      expect(fixture.componentInstance.recentTransactions.map(item => item.id))
        .toEqual(['tx-0', 'tx-1', 'tx-2', 'tx-3', 'tx-4']);
      expect(fixture.componentInstance.recentPayments).toHaveLength(5);
      expect(fixture.componentInstance.topOutstanding).toHaveLength(5);
      expect(fixture.nativeElement.querySelectorAll('.dashboard-recent-table tbody tr')).toHaveLength(10);
      expect(fixture.nativeElement.querySelectorAll('.dashboard-outstanding-table tbody tr')).toHaveLength(5);
      expect(fixture.nativeElement.querySelector('app-pagination')).toBeNull();
      const themeToggle = fixture.nativeElement.querySelector('.theme-toggle') as HTMLButtonElement;
      expect(themeToggle.getAttribute('aria-checked')).toBe('true');
      themeToggle.click();
      fixture.detectChanges();
      expect(themeToggle.getAttribute('aria-checked')).toBe('false');
      expect(fixture.componentInstance.themeEnabled).toBe(false);
      expect(layout.setDarkMode).toHaveBeenCalledWith(true);
      fixture.destroy();
    });

    it('shows balance tiers and compares the highest and lowest positive balances', async () => {
      const customers: Customer[] = [
        { id: '1', name: 'Highest', mobile: '1', openingBalance: 0, createdDate: '', status: 'Active' },
        { id: '2', name: 'Medium', mobile: '2', openingBalance: 0, createdDate: '', status: 'Active' },
        { id: '3', name: 'Low', mobile: '3', openingBalance: 0, createdDate: '', status: 'Active' },
        { id: '4', name: 'Cleared', mobile: '4', openingBalance: 0, createdDate: '', status: 'Active' },
      ];
      const today = new Date().toISOString();
      const transactions: Transaction[] = [{
        id: 'tx-1', reference: 'KH-1', customerId: customers[0].id, dateTime: today,
        items: [], total: 100, createdBy: 'owner', status: 'Completed', reversed: false,
      }];
      const payments: Payment[] = [{
        id: 'pay-1', reference: 'PM-1', customerId: customers[0].id, amount: 40,
        dateTime: today, method: 'Cash', createdBy: 'owner', status: 'Completed',
      }];
      await TestBed.configureTestingModule({
        imports: [DashboardComponent],
        providers: [
          provideRouter([]),
          { provide: DataService, useValue: { getCustomers: () => customers, getTransactions: () => transactions, getPayments: () => payments } },
          { provide: CalcService, useValue: {
            customerBalances: () => new Map([['1', 1000], ['2', 600], ['3', 200], ['4', 0]]),
            totalTransactions: () => 0,
            todaysPaymentTotal: () => 0,
            todaysEntries: () => [],
          } },
          { provide: LayoutService, useValue: { setTitle: vi.fn(), setDarkMode: vi.fn(), darkMode: false } },
        ],
      }).compileComponents();

      const fixture = TestBed.createComponent(DashboardComponent);
      fixture.detectChanges();

      expect(fixture.componentInstance.balanceComparison.map(item => [item.label, item.customer.name, item.balance]))
        .toEqual([['Highest', 'Highest', 1000], ['Lowest', 'Low', 200]]);
      expect(fixture.nativeElement.textContent).toContain('Top / Highest');
      expect(fixture.nativeElement.textContent).toContain('Medium');
      expect(fixture.nativeElement.textContent).toContain('Low');
      expect(fixture.nativeElement.textContent).toContain('Cleared');
      expect(fixture.nativeElement.querySelector('.balance-tier-dot.balance-tier-highest')).toBeTruthy();
      expect(fixture.componentInstance.activityTotal).toBe(140);
      expect(fixture.componentInstance.chartData.some(day => day.entries === 100 && day.payments === 40)).toBe(true);
      expect(fixture.nativeElement.querySelector('.dashboard-line-chart svg')).toBeTruthy();
      expect(fixture.nativeElement.querySelector('.activity-doughnut')).toBeTruthy();
      fixture.destroy();
    });

    it('shows an empty state when no active customers have outstanding balances', async () => {
      await TestBed.configureTestingModule({
        imports: [DashboardComponent],
        providers: [
          provideRouter([]),
          { provide: DataService, useValue: { getCustomers: () => [], getTransactions: () => [], getPayments: () => [] } },
          { provide: CalcService, useValue: {
            customerBalances: () => new Map(),
            totalTransactions: () => 0,
            todaysPaymentTotal: () => 0,
            todaysEntries: () => [],
          } },
          { provide: LayoutService, useValue: { setTitle: vi.fn(), setDarkMode: vi.fn(), darkMode: false } },
        ],
      }).compileComponents();

      const fixture = TestBed.createComponent(DashboardComponent);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('No outstanding balances to compare.');
      expect(fixture.nativeElement.textContent).toContain('No activity to display.');
      expect(fixture.nativeElement.textContent).toContain('No activity in the last seven days.');
      fixture.destroy();
    });
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('applies shared theme changes to the root wrapper', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const layout = TestBed.inject(LayoutService);
    fixture.detectChanges();

    layout.setDarkMode(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.app-root.theme-dark')).toBeTruthy();

    layout.setDarkMode(false);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.app-root.theme-dark')).toBeNull();
  });
});
