import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { CustomerSearchSelectComponent } from '../../../shared/components/customer-search-select/customer-search-select.component';
import { Customer } from '../../../core/models/customer.model';
import { Payment } from '../../../core/models/payment.model';
import { CalcService } from '../../../core/services/calc.service';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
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
        { provide: CalcService, useValue: { customerBalances: () => new Map() } },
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
    const customerSelector = fixture.debugElement.query(By.directive(CustomerSearchSelectComponent))
      .componentInstance as CustomerSearchSelectComponent;
    customerSelector.onInput({ target: { value: 'nk000002' } } as unknown as Event);
    fixture.detectChanges();
    expect(customerSelector.filteredCustomers.map(item => item.id)).toEqual([secondCustomer.id]);
    customerSelector.select(secondCustomer);
    fixture.detectChanges();
    expect(fixture.componentInstance.filtered).toEqual([secondPayment]);
    expect(fixture.nativeElement.textContent).toContain('PM-2');
    expect(fixture.nativeElement.textContent).not.toContain('PM-1');
    fixture.componentInstance.selectCustomer('');
    fixture.componentInstance.search = 'nK000001';
    fixture.componentInstance.apply();
    expect(fixture.componentInstance.filtered).toEqual([payment]);
    fixture.destroy();
  });

  it('keeps the table populated when changing page size and navigating pages', async () => {
    const payments: Payment[] = Array.from({ length: 25 }, (_, index) => ({
      ...payment,
      id: `payment-${index}`,
      reference: `PM-${index}`,
      dateTime: new Date(Date.now() - index * 1000).toISOString(),
    }));
    await TestBed.configureTestingModule({
      imports: [PaymentHistoryComponent],
      providers: [
        provideRouter([]),
        { provide: DataService, useValue: { getCustomers: () => [customer], getPayments: () => payments } },
        { provide: LayoutService, useValue: { setTitle: vi.fn() } },
        { provide: CalcService, useValue: { customerBalances: () => new Map() } },
        { provide: ModalService, useValue: { open: vi.fn() } },
        { provide: PrintService, useValue: { printPaymentReceipt: vi.fn() } },
        { provide: WhatsAppService, useValue: { sendPaymentReceipt: vi.fn() } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PaymentHistoryComponent);
    fixture.detectChanges();
    const countRows = () => fixture.nativeElement.querySelectorAll('tbody tr').length;
    const pageSize = fixture.nativeElement.querySelector('.pagination-size select') as HTMLSelectElement;
    expect(countRows()).toBe(10);

    pageSize.selectedIndex = 1;
    pageSize.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.pageSize).toBe(20);
    expect(countRows()).toBe(20);

    (fixture.nativeElement.querySelector('[aria-label="Next page"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.componentInstance.page).toBe(2);
    expect(countRows()).toBe(5);

    pageSize.selectedIndex = 3;
    pageSize.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.pageSize).toBe(100);
    expect(fixture.componentInstance.page).toBe(1);
    expect(countRows()).toBe(25);
    fixture.destroy();
  });

  describe('PaginationComponent', () => {
    it('keeps large page counts compact and emits page and page-size changes', () => {
      const component = new PaginationComponent();
      component.totalItems = 1000;
      component.page = 50;
      const pageChanges: number[] = [];
      const sizeChanges: number[] = [];
      component.pageChange.subscribe(page => pageChanges.push(page));
      component.pageSizeChange.subscribe(size => sizeChanges.push(size));

      expect(component.pages).toEqual([49, 50, 51]);
      component.goTo(51);
      component.page = 51;
      expect(component.pages).toEqual([50, 51, 52]);
      component.changePageSize(50);

      expect(pageChanges).toEqual([51, 1]);
      expect(sizeChanges).toEqual([50]);
    });
  });
});
