import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { CustomerSearchSelectComponent } from '../../../shared/components/customer-search-select/customer-search-select.component';
import { Customer } from '../../../core/models/customer.model';
import { Payment } from '../../../core/models/payment.model';
import { Transaction } from '../../../core/models/transaction.model';
import { ApiService } from '../../../core/services/api.service';
import { DataService } from '../../../core/services/data.service';
import { LayoutService } from '../../../core/services/layout.service';
import { ModalService } from '../../../core/services/modal.service';
import { NotificationService } from '../../../core/services/notification.service';
import { PrintService } from '../../../core/services/print.service';
import { ToastService } from '../../../core/services/toast.service';
import { NewKhataComponent } from './new-khata.component';

describe('NewKhataComponent', () => {
  const firstCustomer: Customer = {
    id: 'NK000001',
    name: 'Customer one',
    mobile: '5550001',
    openingBalance: 1000,
    createdDate: '2026-01-01T00:00:00Z',
    status: 'Active',
  };
  const secondCustomer: Customer = {
    ...firstCustomer,
    id: 'NK000002',
    name: 'Customer two',
    openingBalance: 200,
  };
  const transactions: Transaction[] = [
    { id: 'tx-1', reference: 'KH-1', customerId: firstCustomer.id, dateTime: '2026-01-02T00:00:00Z',
      items: [], total: 300, createdBy: 'employee-1', status: 'Completed', reversed: false },
    { id: 'tx-2', reference: 'KH-2', customerId: secondCustomer.id, dateTime: '2026-01-02T00:00:00Z',
      items: [], total: 100, createdBy: 'employee-1', status: 'Completed', reversed: false },
  ];
  const payments: Payment[] = [
    { id: 'pay-1', reference: 'PM-1', customerId: firstCustomer.id, amount: 250,
      dateTime: '2026-01-03T00:00:00Z', method: 'Cash', createdBy: 'employee-1', status: 'Completed' },
    { id: 'pay-2', reference: 'PM-2', customerId: secondCustomer.id, amount: 50,
      dateTime: '2026-01-03T00:00:00Z', method: 'Cash', createdBy: 'employee-1', status: 'Completed' },
  ];

  it('updates the selected customer summary above the unchanged payment slip', async () => {
    await TestBed.configureTestingModule({
      imports: [NewKhataComponent],
      providers: [
        provideRouter([]),
        { provide: DataService, useValue: {
          getCustomers: () => [firstCustomer, secondCustomer],
          getTransactions: () => transactions,
          getPayments: () => payments,
          getSettings: () => ({ shopName: 'Shop', ownerName: '', logo: '', mobile: '', address: '',
            currency: '', receiptFooter: '', whatsAppPaymentTemplate: '' }),
        } },
        { provide: LayoutService, useValue: { setTitle: vi.fn() } },
        { provide: ModalService, useValue: { confirm: vi.fn(), open: vi.fn() } },
        { provide: NotificationService, useValue: { add: vi.fn() } },
        { provide: ToastService, useValue: { show: vi.fn() } },
        { provide: PrintService, useValue: { printKhataReceipt: vi.fn() } },
        { provide: ApiService, useValue: { post: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(NewKhataComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const customerSelect = fixture.debugElement.query(By.directive(CustomerSearchSelectComponent))
      .componentInstance as CustomerSearchSelectComponent;
    customerSelect.select(firstCustomer);
    fixture.detectChanges();
    expect(component.customerSummary).toEqual({ opening: 1000, totalDebit: 300, totalCredit: 250, current: 1050 });

    customerSelect.select(secondCustomer);
    fixture.detectChanges();
    expect(component.customerSummary).toEqual({ opening: 200, totalDebit: 100, totalCredit: 50, current: 250 });
    expect(component.selectedCustomer()).toEqual(secondCustomer);
    const summary = fixture.nativeElement.querySelector('.page-head + .card') as HTMLElement;
    const layout = fixture.nativeElement.querySelector('.khata-layout') as HTMLElement;
    const slip = fixture.nativeElement.querySelector('.khata-slip-preview') as HTMLElement;
    expect(summary.textContent).toContain('Customer two');
    expect(summary.textContent).toContain('Total Outstanding');
    expect(fixture.nativeElement.firstElementChild.nextElementSibling).toBe(summary);
    expect(summary.compareDocumentPosition(slip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(slip.textContent).not.toContain('Total Outstanding');
    expect(slip.textContent).not.toContain('Total Payments');
    expect(layout.contains(slip)).toBe(true);
    fixture.destroy();
  });
});
