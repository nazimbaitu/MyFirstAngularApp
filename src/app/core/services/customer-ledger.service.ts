import { Injectable, inject } from '@angular/core';
import { ApiService } from './api.service';
import { CloseCustomerLedgerCycleResult, CustomerLedgerReport } from '../models/customer-ledger.model';

@Injectable({ providedIn: 'root' })
export class CustomerLedgerService {
  private readonly api = inject(ApiService);

  getLedger(customerId: string, cycleId?: string, completeHistory = false): Promise<CustomerLedgerReport> {
    const params = new URLSearchParams();
    if (cycleId) params.set('cycleId', cycleId);
    if (completeHistory) params.set('completeHistory', 'true');
    const query = params.toString();
    return this.api.get<CustomerLedgerReport>(
      `/customers/${encodeURIComponent(customerId)}/ledger${query ? `?${query}` : ''}`,
    );
  }

  closeLedger(customerId: string, carryForwardBalance: boolean): Promise<CloseCustomerLedgerCycleResult> {
    return this.api.post<CloseCustomerLedgerCycleResult>(
      `/customers/${encodeURIComponent(customerId)}/ledger/close`,
      { carryForwardBalance },
    );
  }
}
