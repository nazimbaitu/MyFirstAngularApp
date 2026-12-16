import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Customer } from '../../../core/models/customer.model';
import { Payment } from '../../../core/models/payment.model';
import { DataService } from '../../../core/services/data.service';
import { LayoutService } from '../../../core/services/layout.service';
import { ModalService } from '../../../core/services/modal.service';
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
  const secondCustomer: Customer = {
    ...customer,
    id: 'NK000002',
    name: 'Customer two',
    mobile: '5550002',
  };
  const secondPayment: Payment = {
    ...payment,
    id: 'payment-2',
    reference: 'PM-2',
    customerId: secondCustomer.id,
  };

  it('displays cached payments for all customers by default and filters to a selected customer', async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentHistoryComponent],
      providers: [
        provideRouter([]),
        { provide: DataService, useValue: {
          getCustomers: () => [customer, secondCustomer],
          getPayments: () => [payment, secondPayment],
        } },
        { provide: LayoutService, useValue: { setTitle: vi.fn() } },
        { provide: ModalService, useValue: { open: vi.fn() } },
        { provide: PrintService, useValue: { printPaymentReceipt: vi.fn() } },
        { provide: WhatsAppService, useValue: { sendPaymentReceipt: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaymentHistoryComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.componentInstance.payments).toEqual([payment, secondPayment]);
    expect(fixture.nativeElement.textContent).toContain('PM-1');
    expect(fixture.nativeElement.textContent).toContain('PM-2');
    expect(fixture.nativeElement.textContent).toContain('Customer one');
    expect(fixture.nativeElement.textContent).toContain('Customer two');
    const customerFilter = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    customerFilter.value = customer.id;
    customerFilter.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.componentInstance.filtered).toEqual([payment]);
    expect(fixture.nativeElement.textContent).toContain('PM-1');
    expect(fixture.nativeElement.textContent).not.toContain('PM-2');
    fixture.destroy();
  });
});
