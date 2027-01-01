import { Injectable, inject } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { StorageService } from './storage.service';
import { Customer } from '../models/customer.model';
import { Transaction } from '../models/transaction.model';
import { Payment } from '../models/payment.model';
import { Employee } from '../models/employee.model';
import { AppNotification } from '../models/notification.model';
import { ShopSettings, ReceiptSettings, UserProfile } from '../models/settings.model';

const V = 'v1';
const KEYS = {
  SETTINGS: `shopkhata_settings_${V}`, RECEIPT: `shopkhata_receipt_${V}`, CUSTOMERS: `shopkhata_customers_${V}`,
  TRANSACTIONS: `shopkhata_transactions_${V}`, PAYMENTS: `shopkhata_payments_${V}`, EMPLOYEES: `shopkhata_employees_${V}`,
  NOTIFICATIONS: `shopkhata_notifications_${V}`, PROFILE: `shopkhata_profile_${V}`,
};

@Injectable({ providedIn: 'root' })
export class DataService {
  private storage = inject(StorageService);
  readonly settings$ = new BehaviorSubject<ShopSettings>(this.getSettings());
  getSettings(): ShopSettings { return this.storage.get(KEYS.SETTINGS, { shopName:'', ownerName:'', logo:'', ownerPhotoUrl:'', mobile:'', address:'', currency:'', receiptFooter:'', whatsAppPaymentTemplate:'' }); }
  saveSettings(s: ShopSettings): void { this.storage.set(KEYS.SETTINGS, s); this.settings$.next(s); }
  getReceiptSettings(): ReceiptSettings { return this.storage.get(KEYS.RECEIPT, { showMobile:false, showAddress:false, showFooter:false }); }
  saveReceiptSettings(s: ReceiptSettings): void { this.storage.set(KEYS.RECEIPT, s); }
  getProfile(): UserProfile {
    const stored = this.storage.get<Partial<UserProfile>>(KEYS.PROFILE, {});
    return {
      name: stored.name || '',
      username: stored.username || '',
      email: stored.email || '',
      role: stored.role || '',
      mobile: stored.mobile || '',
    };
  }
  saveProfile(p: UserProfile): void { this.storage.set(KEYS.PROFILE, p); }
  getCustomers(): Customer[] { return this.storage.get(KEYS.CUSTOMERS, []); }
  saveCustomers(list: Customer[]): void { this.storage.set(KEYS.CUSTOMERS, list); }
  getTransactions(): Transaction[] { return this.storage.get(KEYS.TRANSACTIONS, []); }
  saveTransactions(list: Transaction[]): void { this.storage.set(KEYS.TRANSACTIONS, list); }
  getPayments(): Payment[] { return this.storage.get(KEYS.PAYMENTS, []); }
  savePayments(list: Payment[]): void { this.storage.set(KEYS.PAYMENTS, list); }
  getEmployees(): Employee[] { return this.storage.get(KEYS.EMPLOYEES, []); }
  saveEmployees(list: Employee[]): void { this.storage.set(KEYS.EMPLOYEES, list); }
  getNotifications(): AppNotification[] { return this.storage.get(KEYS.NOTIFICATIONS, []); }
  saveNotifications(list: AppNotification[]): void { this.storage.set(KEYS.NOTIFICATIONS, list); }
  clearSessionData(): void {
    [
      KEYS.SETTINGS, KEYS.CUSTOMERS, KEYS.TRANSACTIONS, KEYS.PAYMENTS,
      KEYS.EMPLOYEES, KEYS.NOTIFICATIONS, KEYS.PROFILE,
    ].forEach(key => this.storage.remove(key));
  }
}
