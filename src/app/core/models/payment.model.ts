export interface Payment {
  id: string;
  reference: string;
  customerId: string;
  ledgerCycleId?: string;
  amount: number;
  dateTime: string;
  method: string;
  refNumber?: string;
  notes?: string;
  createdBy: string;
  status: 'Completed';
}

export interface PaymentLedgerEntry {
  date: string;
  reference: string;
  method: string;
  referenceNumber?: string;
  notes?: string;
  amount: number;
  cumulativeTotal: number;
}

export interface PaymentLedger {
  customerId: string;
  customerName: string;
  customerMobile: string;
  ledgerCycleId: string;
  cycleNumber: number;
  startedAtUtc: string;
  openingBalance: number;
  currentOutstanding: number;
  totalPaid: number;
  paymentCount: number;
  averagePayment: number;
  lastPaymentDate?: string;
  dateFrom?: string;
  dateTo?: string;
  entries: PaymentLedgerEntry[];
}
