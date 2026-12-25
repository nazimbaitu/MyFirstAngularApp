import { TestBed } from '@angular/core/testing';
import { Customer } from '../models/customer.model';
import { Payment } from '../models/payment.model';
import { DataService } from './data.service';
import { ToastService } from './toast.service';
import { WhatsAppService } from './whatsapp.service';
import { fmtAmount } from '../utils/formatters';

describe('WhatsAppService', () => {
  let service: WhatsAppService;
  const customer: Customer = {
    id: 'NK000001',
    name: 'Ada Khan',
    mobile: '0300-123-4567',
    openingBalance: 0,
    currentLedgerCycleId: 'cycle-current',
    currentLedgerOpeningBalance: 0,
    createdDate: '2026-01-01',
    status: 'Active',
  };
  const payment: Payment = {
    id: 'payment-1',
    reference: 'PM-001',
    customerId: customer.id,
    ledgerCycleId: 'cycle-current',
    amount: 20000,
    dateTime: '2026-11-27T10:00:00Z',
    method: 'Cash',
    createdBy: 'owner-1',
    status: 'Completed',
  };
  const previousPayment: Payment = {
    ...payment,
    id: 'payment-previous',
    reference: 'PM-000',
    amount: 30000,
    dateTime: '2026-11-20T10:00:00Z',
  };
  const transactions = [
    { customerId: customer.id, ledgerCycleId: 'cycle-current', total: 100000, dateTime: '2026-11-20T08:00:00Z', status: 'Completed', reversed: false },
    { customerId: customer.id, ledgerCycleId: 'cycle-old', total: 50000, dateTime: '2026-11-20T08:00:00Z', status: 'Completed', reversed: false },
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        WhatsAppService,
        { provide: DataService, useValue: { getCustomers: () => [customer], getSettings: () => ({
          shopName: 'Ada Store',
          whatsAppPaymentTemplate: 'Paid {amount} for {customerName} via {paymentMethod}; total {totalBalance}; shop {shopName}',
        }), getTransactions: () => transactions, getPayments: () => [previousPayment, payment] } },
        { provide: ToastService, useValue: { show: vi.fn() } },
      ],
    });
    service = TestBed.inject(WhatsAppService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates a prefilled WhatsApp message using the saved template and local mobile format', () => {
    let openedUrl = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      openedUrl = this.href;
    });

    service.sendPaymentReceipt(payment);

    const url = new URL(openedUrl);
    expect(url.origin).toBe('https://wa.me');
    expect(url.pathname).toBe('/923001234567');
    expect(url.searchParams.get('text')).toContain(`Paid ${fmtAmount(payment.amount)} for Ada Khan via Cash`);
    expect(url.searchParams.get('text')).toContain(`Total Bill: ${fmtAmount(100000)}`);
    expect(url.searchParams.get('text')).toContain(`Previously Received: ${fmtAmount(30000)}`);
    expect(url.searchParams.get('text')).toContain(`Total Payments Received: ${fmtAmount(50000)}`);
    expect(url.searchParams.get('text')).toContain(`total ${fmtAmount(70000)}`);
    expect(url.searchParams.get('text')).toContain(`Remaining Balance: ${fmtAmount(50000)}`);
    expect(url.searchParams.get('text')).toContain('shop Ada Store');
  });

  it('includes an optional manual note and never formats a negative remaining balance', () => {
    let openedUrl = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      openedUrl = this.href;
    });

    service.sendPaymentReceipt({ ...payment, amount: 120000, notes: 'Manual & note' }, 100);

    const url = new URL(openedUrl);
    expect(url.searchParams.get('text')).toContain(`Remaining Balance: ${fmtAmount(0)}`);
    expect(url.searchParams.get('text')).toContain('Note: Manual & note');
    expect(openedUrl).toContain(encodeURIComponent('Manual & note'));
  });
});
