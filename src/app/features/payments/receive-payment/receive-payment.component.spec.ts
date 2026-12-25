import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Customer } from '../../../core/models/customer.model';
import { DataService } from '../../../core/services/data.service';
import { LayoutService } from '../../../core/services/layout.service';
import { CalcService } from '../../../core/services/calc.service';
import { ModalService } from '../../../core/services/modal.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ToastService } from '../../../core/services/toast.service';
import { PrintService } from '../../../core/services/print.service';
import { ApiService } from '../../../core/services/api.service';
import { WhatsAppService } from '../../../core/services/whatsapp.service';
import { ReceivePaymentComponent } from './receive-payment.component';

describe('ReceivePaymentComponent', () => {
  it('posts one idempotent payment, clears the form, and ignores a repeated confirmation', async () => {
    let payments: any[] = [];
    let confirmPayment: (() => void) | undefined;
    const customer: Customer = {
      id: 'NK000001',
      name: 'Customer one',
      mobile: '5550001',
      openingBalance: 500,
      createdDate: '2026-01-01T00:00:00Z',
      status: 'Active',
    };
    const data = {
      getCustomers: () => [customer],
      getPayments: () => payments,
      savePayments: (value: any[]) => { payments = value; },
    };
    const modal = {
      confirm: (_title: string, _message: string, callback: () => void) => { confirmPayment = callback; },
      open: vi.fn((_config: any) => undefined),
    };
    const router = { navigate: vi.fn().mockResolvedValue(true) };
    const sendPaymentReceipt = vi.fn();
    const api = {
      post: vi.fn().mockImplementation(async (_path: string, body: any) => ({
        id: 'payment-1',
        reference: 'PM-1',
        customerId: customer.id,
        amount: 125,
        dateTimeUtc: '2026-01-02T10:00:00Z',
        method: 0,
        notes: body.notes,
        referenceNumber: body.referenceNumber,
        createdBy: 'employee-1',
      })),
    };

    await TestBed.configureTestingModule({
      imports: [ReceivePaymentComponent],
      providers: [
        { provide: DataService, useValue: data },
        { provide: LayoutService, useValue: { setTitle: vi.fn() } },
        { provide: CalcService, useValue: { customerBalance: () => 500, customerBalances: () => new Map([[customer.id, 500]]) } },
        { provide: ModalService, useValue: modal },
        { provide: NotificationService, useValue: { add: vi.fn() } },
        { provide: ToastService, useValue: { show: vi.fn() } },
        { provide: PrintService, useValue: { printPaymentReceipt: vi.fn() } },
        { provide: Router, useValue: router },
        { provide: ApiService, useValue: api },
        { provide: WhatsAppService, useValue: { sendPaymentReceipt } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ReceivePaymentComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.customerId = customer.id;
    component.amount = 125;
    component.date = '2026-01-02';
    component.method = 'Cash';
    component.refNumber = 'ref-1';
    component.notes = 'note';

    component.save();
    expect(confirmPayment).toBeDefined();
    confirmPayment!();
    await fixture.whenStable();

    expect(api.post).toHaveBeenCalledTimes(1);
    const operationId = api.post.mock.calls[0][1].operationId;
    expect(operationId).toEqual(expect.any(String));
    expect(payments).toHaveLength(1);
    expect(component.customerId).toBe('');
    expect(component.amount).toBeNull();
    expect(component.date).toBe('');
    expect(component.method).toBe('');
    expect(component.refNumber).toBe('');
    expect(component.notes).toBe('');
    expect(router.navigate).toHaveBeenCalledWith(
      ['/payments/ledger'],
      { queryParams: { customer: customer.id } },
    );

    confirmPayment!();
    await fixture.whenStable();
    expect(api.post).toHaveBeenCalledTimes(1);
    const followup = modal.open.mock.calls[0][0];
    followup.buttons.find((button: any) => button.label === 'WhatsApp').onClick();
    expect(sendPaymentReceipt).toHaveBeenCalledWith(
      expect.objectContaining({ notes: 'note' }),
      500,
    );
    followup.buttons.find((button: any) => button.label === 'View Ledger').onClick();
    expect(router.navigate).toHaveBeenCalledWith(
      ['/payments/ledger'],
      { queryParams: { customer: customer.id } },
    );
    fixture.destroy();
  });
});
