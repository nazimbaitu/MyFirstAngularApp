import { Injectable, inject } from '@angular/core';
import { Customer } from '../models/customer.model';
import { Payment } from '../models/payment.model';
import { DataService } from './data.service';
import { ToastService } from './toast.service';
import { fmtAmount, fmtDateTime, fromPaisa, toPaisa } from '../utils/formatters';

const DEFAULT_PAYMENT_TEMPLATE =
  'Hello {customerName},\nTotal Bill: {totalBill}\nPreviously Received: {previouslyReceived}\nCurrent Payment: {currentPayment}\nTotal Payments Received: {totalReceived}\nRemaining Balance: {remainingBalance}\nDate: {date}\nThank you, {shopName}.';

@Injectable({ providedIn: 'root' })
export class WhatsAppService {
  private readonly data = inject(DataService);
  private readonly toast = inject(ToastService);

  sendPaymentReceipt(payment: Payment, totalBalanceBefore?: number): void {
    const customer = this.data.getCustomers().find(item => item.id === payment.customerId);
    if (!customer) {
      this.toast.show('WhatsApp Unavailable', 'Customer details were not found.', 'error');
      return;
    }

    const mobile = this.normalizeMobile(customer.mobile);
    if (mobile.length < 7 || mobile.length > 15) {
      this.toast.show('WhatsApp Unavailable', 'Enter a valid customer mobile number with its country code.', 'error');
      return;
    }

    const settings = this.data.getSettings();
    const cycleId = customer.currentLedgerCycleId;
    let totalBillPaisa = toPaisa(cycleId
      ? (customer.retainedPreviousBalance || 0) + (customer.currentLedgerOpeningBalance || 0)
      : customer.openingBalance);
    const inCurrentCycle = (recordCycleId?: string): boolean => !cycleId || recordCycleId === cycleId;
    for (const transaction of this.data.getTransactions()) {
      if (transaction.customerId === customer.id && inCurrentCycle(transaction.ledgerCycleId) &&
          transaction.dateTime <= payment.dateTime && transaction.status === 'Completed' && !transaction.reversed) {
        totalBillPaisa += toPaisa(transaction.total);
      }
    }
    const previousReceivedPaisa = this.data.getPayments()
      .filter(existing => existing.id !== payment.id && existing.customerId === customer.id &&
        existing.dateTime < payment.dateTime && existing.status === 'Completed' &&
        inCurrentCycle(existing.ledgerCycleId))
      .reduce((total, existing) => total + toPaisa(existing.amount), 0);
    const currentPaymentPaisa = toPaisa(payment.amount);
    const totalReceivedPaisa = previousReceivedPaisa + currentPaymentPaisa;
    const totalBill = fromPaisa(totalBillPaisa);
    const previouslyReceived = fromPaisa(previousReceivedPaisa);
    const totalReceived = fromPaisa(totalReceivedPaisa);
    const remainingBalance = fromPaisa(Math.max(0, totalBillPaisa - totalReceivedPaisa));
    const totalBalance = Math.max(0, totalBalanceBefore ?? fromPaisa(Math.max(0, totalBillPaisa - previousReceivedPaisa)));
    const note = payment.notes?.trim() || '';
    const template = settings.whatsAppPaymentTemplate?.trim() || DEFAULT_PAYMENT_TEMPLATE;
    const values: Record<string, string> = {
      customerName: customer.name,
      customerId: customer.id,
      mobile: customer.mobile,
      amount: fmtAmount(payment.amount),
      receivedAmount: fmtAmount(payment.amount),
      currentPayment: fmtAmount(payment.amount),
      previouslyReceived: fmtAmount(previouslyReceived),
      previousReceived: fmtAmount(previouslyReceived),
      totalReceived: fmtAmount(totalReceived),
      totalPaymentsReceived: fmtAmount(totalReceived),
      totalBill: fmtAmount(totalBill),
      totalOutstanding: fmtAmount(totalBill),
      totalBalance: fmtAmount(totalBalance),
      remainingBalance: fmtAmount(remainingBalance),
      date: fmtDateTime(payment.dateTime),
      balance: fmtAmount(remainingBalance),
      paymentMethod: payment.method,
      shopName: settings.shopName,
      note,
    };
    const renderedTemplate = template.replace(/\{([^{}]+)\}/g, (token, key: string) => values[key] ?? token);
    const requiredFields: Array<{ label: string; valueKey: string; placeholders: string[] }> = [
      { label: 'Customer', valueKey: 'customerName', placeholders: ['customerName'] },
      { label: 'Total Bill', valueKey: 'totalBill', placeholders: ['totalBill', 'totalOutstanding'] },
      { label: 'Previously Received', valueKey: 'previouslyReceived', placeholders: ['previouslyReceived', 'previousReceived'] },
      { label: 'Current Payment', valueKey: 'currentPayment', placeholders: ['currentPayment', 'receivedAmount', 'amount'] },
      { label: 'Total Payments Received', valueKey: 'totalReceived', placeholders: ['totalReceived', 'totalPaymentsReceived'] },
      { label: 'Remaining Balance', valueKey: 'remainingBalance', placeholders: ['remainingBalance', 'balance'] },
    ];
    const missingFields = requiredFields
      .filter(field => !field.placeholders.some(key => template.includes(`{${key}}`)))
      .map(field => `${field.label}: ${values[field.valueKey]}`);
    const breakdown = missingFields.length ? `\n\n${missingFields.join('\n')}` : '';
    const noteSuffix = note && !template.includes('{note}') ? `\n\nNote: ${note}` : '';
    const message = `${renderedTemplate}${breakdown}${noteSuffix}`;
    const url = `https://wa.me/${mobile}?text=${encodeURIComponent(message)}`;
    if (typeof document === 'undefined') {
      this.toast.show('WhatsApp Unavailable', 'This action is only available in a browser.', 'error');
      return;
    }

    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.click();
  }

  private normalizeMobile(mobile: string): string {
    const digits = mobile.replace(/\D/g, '');
    if (mobile.trim().startsWith('+')) return digits;
    if (digits.startsWith('00')) return digits.slice(2);
    if (digits.length === 11 && digits.startsWith('0')) return `92${digits.slice(1)}`;
    return digits;
  }
}
