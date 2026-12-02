import { Injectable, inject } from '@angular/core';
import { Observable, from } from 'rxjs';
import { ApiService } from './api.service';
import { PaymentLedger } from '../models/payment.model';
import { Payment } from '../models/payment.model';

interface PaymentDto {
  id: string;
  reference: string;
  customerId: string;
  amount: number;
  dateTimeUtc: string;
  method: number | string;
  referenceNumber?: string;
  notes?: string;
  createdBy: string;
}

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly api = inject(ApiService);

  getPayments(customerId?: string): Observable<Payment[]> {
    const query = customerId ? `?customerId=${encodeURIComponent(customerId)}` : '';
    return from(this.api.get<PaymentDto[]>(`/payments${query}`).then(payments =>
      payments.map(payment => ({
        id: payment.id,
        reference: payment.reference,
        customerId: payment.customerId,
        amount: payment.amount,
        dateTime: payment.dateTimeUtc,
        method: this.paymentMethodName(payment.method),
        refNumber: payment.referenceNumber,
        notes: payment.notes,
        createdBy: payment.createdBy,
        status: 'Completed' as const,
      }))));
  }

  getPaymentLedger(customerId: string, dateFrom?: string, dateTo?: string): Observable<PaymentLedger> {
    const params = new URLSearchParams();
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    const query = params.toString();
    const path = `/payments/ledger/${encodeURIComponent(customerId)}${query ? `?${query}` : ''}`;
    return from(this.api.get<PaymentLedger>(path));
  }

  private paymentMethodName(method: number | string): string {
    const methods = ['Cash', 'Bank Transfer', 'EasyPaisa', 'JazzCash', 'Other', 'Card', 'Upi'];
    if (typeof method === 'number') return methods[method] || String(method);
    return method === 'BankTransfer' ? 'Bank Transfer' : method;
  }
}
