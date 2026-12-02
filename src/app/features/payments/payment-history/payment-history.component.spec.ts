import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Customer } from '../../../core/models/customer.model';
import { Payment } from '../../../core/models/payment.model';
import { DataService } from '../../../core/services/data.service';
import { LayoutService } from '../../../core/services/layout.service';
import { ModalService } from '../../../core/services/modal.service';
import { PaymentService } from '../../../core/services/payment.service';
import { PrintService } from '../../../core/services/print.service';
import { WhatsAppService } from '../../../core/services/whatsapp.service';
import { PaymentHistoryComponent } from './payment-history.component';

describe('PaymentHistoryComponent', () => {
  const customer: Customer = {
    id: 'NK000001',
    name: 'Customer one',
    mobile: '5550001',
    openingBalance: 0,
    createdDate: '2026-01-01T00:00:00Z',
    status: 'Active',
  };
  const payment: Payment = {
    id: 'payment-1',
    reference: 'PM-1',
    customerId: customer.id,
    amount: 125,
    dateTime: '2026-01-02T10:00:00Z',
    method: 'Cash',
    createdBy: 'employee-1',
    status: 'Completed',
  };

  it('finishes loading and displays API payment records', async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentHistoryComponent],
      providers: [
        provideRouter([]),
        { provide: DataService, useValue: { getCustomers: () => [customer], savePayments: vi.fn() } },
        { provide: LayoutService, useValue: { setTitle: vi.fn() } },
        { provide: ModalService, useValue: { open: vi.fn() } },
        { provide: PaymentService, useValue: { getPayments: () => of([payment]) } },
        { provide: PrintService, useValue: { printPaymentReceipt: vi.fn() } },
        { provide: WhatsAppService, useValue: { sendPaymentReceipt: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaymentHistoryComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.componentInstance.payments).toEqual([payment]);
    expect(fixture.nativeElement.textContent).toContain('PM-1');
    expect(fixture.nativeElement.textContent).toContain('Customer one');
    fixture.destroy();
  });

  it('stops loading and shows an error when the API request fails', async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentHistoryComponent],
      providers: [
        provideRouter([]),
        { provide: DataService, useValue: { getCustomers: () => [customer], savePayments: vi.fn() } },
        { provide: LayoutService, useValue: { setTitle: vi.fn() } },
        { provide: ModalService, useValue: { open: vi.fn() } },
        { provide: PaymentService, useValue: { getPayments: () => throwError(() => new Error('API unavailable')) } },
        { provide: PrintService, useValue: { printPaymentReceipt: vi.fn() } },
        { provide: WhatsAppService, useValue: { sendPaymentReceipt: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaymentHistoryComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.loading).toBe(false);
    expect(fixture.componentInstance.error).toBe('API unavailable');
    expect(fixture.nativeElement.textContent).toContain('Could not load payments');
    fixture.destroy();
  });
});
