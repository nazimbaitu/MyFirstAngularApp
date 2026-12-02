import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { PaymentService } from './payment.service';

describe('PaymentService', () => {
  let service: PaymentService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('shopkhata_api_token', 'test-token');
    TestBed.configureTestingModule({
      providers: [PaymentService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PaymentService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('loads API payment DTOs and maps date, method, and completed status', async () => {
    const result = firstValueFrom(service.getPayments());
    await new Promise(resolve => setTimeout(resolve, 0));

    const request = http.expectOne('http://localhost:5116/api/payments');
    expect(request.request.method).toBe('GET');
    expect(request.request.headers.get('Authorization')).toBe('Bearer test-token');
    request.flush([{
      id: 'payment-1',
      reference: 'PM-0001',
      customerId: 'NK000001',
      amount: 25,
      dateTimeUtc: '2026-11-28T10:00:00Z',
      method: 1,
      referenceNumber: 'ref-1',
      notes: null,
      createdBy: 'employee-1',
    }]);

    await expect(result).resolves.toEqual([{
      id: 'payment-1',
      reference: 'PM-0001',
      customerId: 'NK000001',
      amount: 25,
      dateTime: '2026-11-28T10:00:00Z',
      method: 'Bank Transfer',
      refNumber: 'ref-1',
      notes: null,
      createdBy: 'employee-1',
      status: 'Completed',
    }]);
  });
});
