import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { Customer } from '../../../core/models/customer.model';
import { Payment } from '../../../core/models/payment.model';
import { Transaction } from '../../../core/models/transaction.model';
import { DataService } from '../../../core/services/data.service';
import { CustomerLedgerService } from '../../../core/services/customer-ledger.service';
import { CustomerLedgerReport } from '../../../core/models/customer-ledger.model';
import { CalcService } from '../../../core/services/calc.service';
import { StorageService } from '../../../core/services/storage.service';
import { LedgerComponent } from './ledger.component';

describe('LedgerComponent', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('displays the opening balance and each debit and payment exactly once', async () => {
    await TestBed.configureTestingModule({
      imports: [LedgerComponent],
      providers: [
        StorageService,
        { provide: CustomerLedgerService, useValue: { getLedger: () => new Promise(() => undefined) } },
        { provide: ActivatedRoute, useValue: { queryParamMap: new BehaviorSubject(convertToParamMap({ customer: 'NK000001' })) } },
      ],
    }).compileComponents();

    const data = TestBed.inject(DataService);
    data.saveCustomers([customer]);
    data.saveTransactions(transactions);
    data.savePayments([payment]);

    const fixture = TestBed.createComponent(LedgerComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.filtered.map(entry => entry.runningBalance))
      .toEqual([1200, 1650, 1750, 1250]);
    expect(fixture.componentInstance.summary).toEqual({
      opening: 1200,
      totalDebit: 550,
      totalCredit: 500,
      current: 1250,
    });
    fixture.destroy();
  });

  it('preserves chronological running balance when a date range filters earlier entries', async () => {
    await TestBed.configureTestingModule({
      imports: [LedgerComponent],
      providers: [
        StorageService,
        { provide: CustomerLedgerService, useValue: { getLedger: () => new Promise(() => undefined) } },
        { provide: ActivatedRoute, useValue: { queryParamMap: new BehaviorSubject(convertToParamMap({ customer: 'NK000001' })) } },
      ],
    }).compileComponents();

    const data = TestBed.inject(DataService);
    data.saveCustomers([customer]);
    data.saveTransactions(transactions);
    data.savePayments([payment]);

    const fixture = TestBed.createComponent(LedgerComponent);
    fixture.detectChanges();
    fixture.componentInstance.dateFrom = '2026-01-03';
    fixture.componentInstance.load();

    expect(fixture.componentInstance.filtered.map(entry => entry.runningBalance))
      .toEqual([1750, 1250]);
    expect(fixture.componentInstance.summary).toEqual({
      opening: 1200,
      totalDebit: 100,
      totalCredit: 500,
      current: 1250,
    });
    fixture.destroy();
  });

  it('calculates only the selected customer active cycle balance', async () => {
    await TestBed.configureTestingModule({
      imports: [LedgerComponent],
      providers: [
        StorageService,
        { provide: CustomerLedgerService, useValue: { getLedger: () => new Promise(() => undefined) } },
        { provide: ActivatedRoute, useValue: { queryParamMap: new BehaviorSubject(convertToParamMap({ customer: 'NK000001' })) } },
      ],
    }).compileComponents();

    const data = TestBed.inject(DataService);
    data.saveCustomers([{
      ...customer,
      openingBalance: 3000,
      currentLedgerCycleId: 'cycle-current',
      currentLedgerCycleNumber: 2,
      currentLedgerStartedAtUtc: '2026-02-01T00:00:00Z',
      currentLedgerOpeningBalance: 250,
      retainedPreviousBalance: 200,
    }]);
    data.saveTransactions([
      { ...transactions[0], ledgerCycleId: 'cycle-previous' },
      { ...transactions[1], ledgerCycleId: 'cycle-current' },
    ]);
    data.savePayments([{ ...payment, ledgerCycleId: 'cycle-current' }]);

    const fixture = TestBed.createComponent(LedgerComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.summary).toEqual({
      opening: 250,
      totalDebit: 100,
      totalCredit: 500,
      current: -150,
    });
    expect(TestBed.inject(CalcService).customerBalance(customer.id)).toBe(50);
    fixture.destroy();
  });

  it('calculates all active-cycle balances and latest activity in one pass', async () => {
    const secondCustomer: Customer = {
      ...customer,
      id: 'NK000002',
      currentLedgerCycleId: 'cycle-current',
      currentLedgerOpeningBalance: 200,
      retainedPreviousBalance: 50,
    };
    await TestBed.configureTestingModule({ providers: [StorageService] }).compileComponents();
    const data = TestBed.inject(DataService);
    data.saveCustomers([{
      ...customer,
      currentLedgerCycleId: 'cycle-current',
      currentLedgerOpeningBalance: 250,
      retainedPreviousBalance: 200,
    }, secondCustomer]);
    data.saveTransactions([
      { ...transactions[0], ledgerCycleId: 'cycle-previous' },
      { ...transactions[1], ledgerCycleId: 'cycle-current' },
    ]);
    data.savePayments([{ ...payment, ledgerCycleId: 'cycle-current' }]);

    const calc = TestBed.inject(CalcService);
    expect(calc.customerBalances()).toEqual(new Map([
      [customer.id, 50],
      [secondCustomer.id, 250],
    ]));
    expect(calc.customerLastActivityDates()).toEqual(new Map([
      [customer.id, '2026-01-04T10:00:00Z'],
    ]));
  });

  it('reloads when the routed customer changes and clears loading when deselected', async () => {
    const queryParamMap = new BehaviorSubject(convertToParamMap({ customer: customer.id }));
    const getLedger = vi.fn(() => new Promise<never>(() => undefined));
    await TestBed.configureTestingModule({
      imports: [LedgerComponent],
      providers: [
        StorageService,
        { provide: CustomerLedgerService, useValue: { getLedger } },
        { provide: ActivatedRoute, useValue: { queryParamMap } },
      ],
    }).compileComponents();

    const data = TestBed.inject(DataService);
    data.saveCustomers([customer]);
    const fixture = TestBed.createComponent(LedgerComponent);
    fixture.detectChanges();

    expect(getLedger).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.loadingLedger).toBe(true);

    queryParamMap.next(convertToParamMap({ customer: customer.id }));
    expect(getLedger).toHaveBeenCalledTimes(2);

    queryParamMap.next(convertToParamMap({}));
    expect(fixture.componentInstance.customerId).toBe('');
    expect(fixture.componentInstance.loadingLedger).toBe(false);
    fixture.destroy();
  });

  it('shows only the newly selected cycle while its report loads', async () => {
    const pending: Array<(report: CustomerLedgerReport) => void> = [];
    const getLedger = vi.fn(() => new Promise<CustomerLedgerReport>(resolve => pending.push(resolve)));
    await TestBed.configureTestingModule({
      imports: [LedgerComponent],
      providers: [
        StorageService,
        { provide: CustomerLedgerService, useValue: { getLedger } },
        { provide: ActivatedRoute, useValue: { queryParamMap: new BehaviorSubject(convertToParamMap({ customer: customer.id })) } },
      ],
    }).compileComponents();

    const data = TestBed.inject(DataService);
    data.saveCustomers([customer]);
    const fixture = TestBed.createComponent(LedgerComponent);
    fixture.detectChanges();
    pending.shift()!(cycleReport('cycle-4', 4, 90, 50, 0));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.selectedCycle()?.cycleNumber).toBe(4);

    fixture.componentInstance.selectCycle('cycle-2');
    expect(fixture.componentInstance.selectedCycle()).toBeUndefined();
    expect(fixture.componentInstance.filtered).toEqual([]);
    pending.shift()!(cycleReport('cycle-2', 2, 20, 100, 30));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedCycle()?.cycleNumber).toBe(2);
    expect(fixture.componentInstance.summary).toEqual({
      opening: 20,
      totalDebit: 100,
      totalCredit: 30,
      current: 90,
    });
    expect(fixture.nativeElement.textContent).toContain('KH-C2');
    expect(fixture.nativeElement.textContent).not.toContain('KH-C4');
    fixture.destroy();
  });
});

function cycleReport(
  cycleId: string,
  cycleNumber: number,
  openingBalance: number,
  totalPurchases: number,
  totalPayments: number,
): CustomerLedgerReport {
  const closingBalance = openingBalance + totalPurchases - totalPayments;
  const cycle = {
    id: cycleId,
    cycleNumber,
    startedAtUtc: '2026-01-01T00:00:00Z',
    openingBalance,
    totalPurchases,
    totalPayments,
    closingBalance,
    entries: [{
      dateTimeUtc: '2026-01-02T10:00:00Z',
      reference: `KH-C${cycleNumber}`,
      entryType: 'Transaction',
      description: `Cycle ${cycleNumber} purchase`,
      debit: totalPurchases,
      credit: 0,
      runningBalance: closingBalance,
      affectsBalance: true,
      items: [],
    }],
  };
  return {
    customerId: customer.id,
    customerName: customer.name,
    customerMobile: customer.mobile,
    currentCycleId: 'cycle-4',
    isCompleteHistory: false,
    totalOutstanding: closingBalance,
    availableCycles: [2, 4].map(number => ({
      id: `cycle-${number}`,
      cycleNumber: number,
      startedAtUtc: '2026-01-01T00:00:00Z',
      openingBalance: number === cycleNumber ? openingBalance : 0,
      closingBalance: number === cycleNumber ? closingBalance : 0,
      totalPurchases: number === cycleNumber ? totalPurchases : 0,
      totalPayments: number === cycleNumber ? totalPayments : 0,
      currentBalance: number === cycleNumber ? closingBalance : 0,
      isActive: number === 4,
    })),
    cycles: [cycle],
  };
}

const customer: Customer = {
  id: 'NK000001',
  name: 'Customer one',
  mobile: '5550001',
  openingBalance: 1200,
  createdDate: '2026-01-01T00:00:00Z',
  status: 'Active',
};

const transactions: Transaction[] = [
  {
    id: 'transaction-1',
    reference: 'KH-1',
    customerId: customer.id,
    dateTime: '2026-01-02T10:00:00Z',
    items: [{ desc: 'Apple', qty: 1, price: 450, total: 450 }],
    total: 450,
    createdBy: 'employee-1',
    status: 'Completed',
    reversed: false,
  },
  {
    id: 'transaction-2',
    reference: 'KH-2',
    customerId: customer.id,
    dateTime: '2026-01-03T10:00:00Z',
    items: [{ desc: 'Rice', qty: 1, price: 100, total: 100 }],
    total: 100,
    createdBy: 'employee-1',
    status: 'Completed',
    reversed: false,
  },
];

const payment: Payment = {
  id: 'payment-1',
  reference: 'PM-1',
  customerId: customer.id,
  amount: 500,
  dateTime: '2026-01-04T10:00:00Z',
  method: 'Cash',
  createdBy: 'employee-1',
  status: 'Completed',
};
