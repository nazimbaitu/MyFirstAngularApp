export interface ShopSettings {
  shopName: string;
  ownerName: string;
  logo: string;
  ownerPhotoUrl?: string;
  mobile: string;
  address: string;
  currency: string;
  receiptFooter: string;
  whatsAppPaymentTemplate?: string;
}
export interface ReceiptSettings {
  showMobile: boolean;
  showAddress: boolean;
  showFooter: boolean;
}
export interface UserProfile {
  name: string;
  username: string;
  email: string;
  role: string;
  mobile: string;
}
