import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiService } from './api.service';

describe('ApiService', () => {
  let api: ApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [ApiService, provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('clears a stale token and rejects an unauthorized request', async () => {
    localStorage.setItem('shopkhata_api_token', 'expired-token');
    const body = { customerId: 'customer-1', amount: 100 };
    const result = api.post('/payments', body);

    await new Promise(resolve => setTimeout(resolve, 0));
    const request = http.expectOne('http://localhost:5116/api/payments');
    expect(request.request.headers.get('Authorization')).toBe('Bearer expired-token');
    request.flush({ title: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    await expect(result).rejects.toThrow('Unauthorized');
    expect(localStorage.getItem('shopkhata_api_token')).toBeNull();
    http.expectNone('http://localhost:5116/api/auth/login');
  });
});