import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, Subject } from 'rxjs';
import { Customer } from '../../../core/models/customer.model';
import { PaymentLedger } from '../../../core/models/payment.model';
import { LayoutService } from '../../../core/services/layout.service';
import { PaymentService } from '../../../core/services/payment.service';
import { PrintService } from '../../../core/services/print.service';
import { DataService } from '../../../core/services/data.service';
import { CalcService } from '../../../core/services/calc.service';
import { PaymentLedgerComponent } from './payment-ledger.component';

describe('PaymentLedgerComponent', () => {
  const customer: Customer = {
    id: 'NK000001',
    name: 'Customer one',
    mobile: '5550001',
    openingBalance: 100,
    createdDate: '2026-01-01T00:00:00Z',
    status: 'Active',
  };
  const ledger: PaymentLedger = {
    customerId: customer.id,
    customerName: customer.name,
    customerMobile: customer.mobile,
    ledgerCycleId: 'cycle-1',
    cycleNumber: 1,
    startedAtUtc: '2026-01-01T00:00:00Z',
    openingBalance: 100,
    currentOutstanding: 50,
    totalPaid: 50,
    paymentCount: 1,
    averagePayment: 50,
    entries: [{
      date: '2026-01-02T10:00:00Z',
      reference: 'PM-1',
      method: 'Cash',
      amount: 50,
      cumulativeTotal: 50,
    }],
  };

  it('displays the selected customer details and their payment ledger', async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentLedgerComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParamMap: of(convertToParamMap({ customer: customer.id })) } },
        { provide: DataService, useValue: { getCustomers: () => [customer], getSettings: () => ({ shopName: 'Shop' }) } },
        { provide: CalcService, useValue: { customerBalances: () => new Map([[customer.id, 100]]) } },
        { provide: LayoutService, useValue: { setTitle: vi.fn() } },
        { provide: PaymentService, useValue: { getPaymentLedger: () => of(ledger) } },
        { provide: PrintService, useValue: { printPaymentLedger: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaymentLedgerComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Customer one');
    expect(fixture.nativeElement.textContent).toContain('5550001');
    expect(fixture.nativeElement.textContent).toContain('PM-1');
    expect(fixture.componentInstance.ledger?.customerId).toBe(customer.id);
    fixture.destroy();
  });

  it('reloads payment history when the route selects the same customer again', async () => {
    const queryParamMap = new Subject<ReturnType<typeof convertToParamMap>>();
    const getPaymentLedger = vi.fn(() => of(ledger));
    await TestBed.configureTestingModule({
      imports: [PaymentLedgerComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParamMap } },
        { provide: DataService, useValue: { getCustomers: () => [customer], getSettings: () => ({ shopName: 'Shop' }) } },
        { provide: CalcService, useValue: { customerBalances: () => new Map([[customer.id, 100]]) } },
        { provide: LayoutService, useValue: { setTitle: vi.fn() } },
        { provide: PaymentService, useValue: { getPaymentLedger } },
        { provide: PrintService, useValue: { printPaymentLedger: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaymentLedgerComponent);
    fixture.detectChanges();
    queryParamMap.next(convertToParamMap({ customer: customer.id }));
    queryParamMap.next(convertToParamMap({ customer: customer.id }));
    await fixture.whenStable();

    expect(getPaymentLedger).toHaveBeenCalledTimes(2);
    expect(fixture.componentInstance.selectedCustomerId).toBe(customer.id);
    fixture.destroy();
  });
});
