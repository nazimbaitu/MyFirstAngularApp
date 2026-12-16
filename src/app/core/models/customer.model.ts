export interface Customer {
  id: string;
  name: string;
  mobile: string;
  secondaryMobile?: string;
  additionalMobile?: string;
  photoUrl?: string;
  address?: string;
  openingBalance: number;
  currentLedgerCycleId?: string;
  currentLedgerCycleNumber?: number;
  currentLedgerStartedAtUtc?: string;
  currentLedgerOpeningBalance?: number;
  retainedPreviousBalance?: number;
  notes?: string;
  createdDate: string;
  status: 'Active' | 'Inactive';
}
