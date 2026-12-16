export interface CustomerLedgerCycleSummary {
  id: string;
  cycleNumber: number;
  startedAtUtc: string;
  closedAtUtc?: string;
  openingBalance: number;
  closingBalance?: number;
  balanceDisposition?: string;
  totalPurchases: number;
  totalPayments: number;
  currentBalance: number;
  isActive: boolean;
}

export interface CustomerLedgerEntry {
  dateTimeUtc: string;
  reference: string;
  entryType: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
  affectsBalance: boolean;
  status?: string;
  paymentMethod?: string;
  referenceNumber?: string;
  notes?: string;
  items: Array<{ description: string; quantity: number; unitPrice: number; total: number }>;
}

export interface CustomerLedgerCycle {
  id: string;
  cycleNumber: number;
  startedAtUtc: string;
  closedAtUtc?: string;
  openingBalance: number;
  totalPurchases: number;
  totalPayments: number;
  closingBalance: number;
  balanceDisposition?: string;
  entries: CustomerLedgerEntry[];
}

export interface CustomerLedgerReport {
  customerId: string;
  customerName: string;
  customerMobile: string;
  currentCycleId: string;
  isCompleteHistory: boolean;
  totalOutstanding: number;
  availableCycles: CustomerLedgerCycleSummary[];
  cycles: CustomerLedgerCycle[];
}

export interface CloseCustomerLedgerCycleResult {
  closedCycle: CustomerLedgerCycleSummary;
  newActiveCycle: CustomerLedgerCycleSummary;
}
