import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { Customer } from '../../../core/models/customer.model';
import { Payment } from '../../../core/models/payment.model';
import { Transaction } from '../../../core/models/transaction.model';
import { DataService } from '../../../core/services/data.service';
import { CustomerLedgerService } from '../../../core/services/customer-ledger.service';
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
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => 'NK000001' } } } },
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
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => 'NK000001' } } } },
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
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: { get: () => 'NK000001' } } } },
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
});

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
