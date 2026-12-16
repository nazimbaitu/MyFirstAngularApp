import { Injectable, inject } from '@angular/core';
import { ApiService } from './api.service';
import { DataService } from './data.service';
import { Payment } from '../models/payment.model';
import { setCurrency } from '../utils/formatters';

interface ApiPayment {
  id: string;
  reference: string;
  customerId: string;
  ledgerCycleId: string;
  amount: number;
  dateTimeUtc: string;
  method: number | string;
  referenceNumber?: string;
  notes?: string;
  createdBy: string;
}

@Injectable({ providedIn: 'root' })
export class DataSyncService {
  private readonly api = inject(ApiService);
  private readonly data = inject(DataService);
  private loadedToken = '';
  private loading?: Promise<void>;

  async ensureLoaded(): Promise<void> {
    const token = typeof localStorage === 'undefined'
      ? ''
      : localStorage.getItem('shopkhata_api_token') || '';
    if (!token) throw new Error('Sign in to continue.');
    if (token === this.loadedToken) return;
    if (!this.loading) {
      this.loading = this.loadFromApi()
        .then(() => { this.loadedToken = token; })
        .finally(() => { this.loading = undefined; });
    }
    await this.loading;
  }

  private async loadFromApi(): Promise<void> {
    const [customers, transactions, payments, employees, notifications, settings, profile] =
      await Promise.all([
        this.api.get<any[]>('/customers'),
        this.api.get<any[]>('/transactions'),
        this.api.get<ApiPayment[]>('/payments'),
        this.api.get<any[]>('/employees'),
        this.api.get<any[]>('/notifications'),
        this.api.get<any>('/settings'),
        this.api.get<any>('/profile'),
      ]);

    this.data.saveCustomers(customers.map(x => ({
      id: x.id,
      name: x.name,
      mobile: x.mobile,
      secondaryMobile: x.secondaryMobile,
      additionalMobile: x.additionalMobile,
      photoUrl: x.photoUrl,
      address: x.address,
      openingBalance: x.openingBalance,
      currentLedgerCycleId: x.currentLedgerCycleId,
      currentLedgerCycleNumber: x.currentLedgerCycleNumber,
      currentLedgerStartedAtUtc: x.currentLedgerStartedAtUtc,
      currentLedgerOpeningBalance: x.currentLedgerOpeningBalance,
      retainedPreviousBalance: x.retainedPreviousBalance,
      notes: x.notes,
      createdDate: x.createdAtUtc,
      status: x.status === 1 || x.status === 'Inactive' ? 'Inactive' : 'Active',
    })));
    this.data.saveTransactions(transactions.map(x => ({
      id: x.id,
      reference: x.reference,
      customerId: x.customerId,
      ledgerCycleId: x.ledgerCycleId,
      dateTime: x.dateTimeUtc,
      items: x.items.map((item: any) => ({
        desc: item.description,
        qty: item.quantity,
        price: item.unitPrice,
        total: item.total,
      })),
      total: x.total,
      notes: x.notes,
      createdBy: x.createdBy,
      status: x.status === 1 || x.status === 'Cancelled' ? 'Cancelled' : 'Completed',
      reversed: x.reversed,
    })));
    this.data.savePayments(payments.map(payment => this.mapPayment(payment)));
    this.data.saveEmployees(employees.map(x => ({
      id: x.id,
      name: x.name,
      username: x.userName,
      mobile: x.mobile,
      role: x.role === 0 || x.role === 'Owner' ? 'Owner / Admin' : 'Employee / Cashier',
      status: x.status === 1 || x.status === 'Inactive' ? 'Inactive' : 'Active',
      createdDate: x.createdAtUtc,
    })));
    this.data.saveNotifications(notifications.map(x => ({
      id: x.id,
      type: 'info',
      title: x.title,
      message: x.message,
      time: x.createdAtUtc,
      read: x.isRead,
    })));
    this.data.saveSettings({
      shopName: settings.shopName,
      ownerName: profile.name,
      logo: '',
      mobile: settings.phone || '',
      address: settings.address || '',
      currency: settings.currency,
      receiptFooter: settings.receiptFooter || '',
      whatsAppPaymentTemplate: settings.whatsAppPaymentTemplate || '',
    });
    setCurrency(settings.currency || '');
    this.data.saveProfile({
      name: profile.name,
      username: profile.userName,
      email: profile.email || '',
      role: profile.role === 0 || profile.role === 'Owner'
        ? 'Owner / Admin'
        : 'Employee / Cashier',
      mobile: profile.mobile || '',
    });
  }

  private mapPayment(payment: ApiPayment): Payment {
    const methodNames = ['Cash', 'Bank Transfer', 'EasyPaisa', 'JazzCash', 'Other', 'Card', 'Upi'];
    const method = typeof payment.method === 'number'
      ? methodNames[payment.method] || String(payment.method)
      : payment.method === 'BankTransfer'
        ? 'Bank Transfer'
        : payment.method;
    return {
      id: payment.id,
      reference: payment.reference,
      customerId: payment.customerId,
      ledgerCycleId: payment.ledgerCycleId,
      amount: payment.amount,
      dateTime: payment.dateTimeUtc,
      method,
      refNumber: payment.referenceNumber,
      notes: payment.notes,
      createdBy: payment.createdBy,
      status: 'Completed',
    };
  }
}
