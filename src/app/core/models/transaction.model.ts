export interface KhataItem {
  desc: string;
  qty: number;
  price: number;
  total: number;
}
export interface Transaction {
  id: string;
  reference: string;
  customerId: string;
  ledgerCycleId?: string;
  dateTime: string;
  items: KhataItem[];
  total: number;
  notes?: string;
  createdBy: string;
  createdByName?: string;
  status: 'Completed' | 'Cancelled';
  reversed: boolean;
}
