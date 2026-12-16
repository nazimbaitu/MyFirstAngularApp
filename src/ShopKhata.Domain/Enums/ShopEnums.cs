namespace ShopKhata.Domain.Enums;

public enum RecordStatus { Active, Inactive }
public enum TransactionStatus { Completed, Cancelled }
public enum PaymentMethod { Cash, BankTransfer, EasyPaisa, JazzCash, Other, Card, Upi }
public enum EmployeeRole { Owner, Cashier }
public enum LedgerBalanceDisposition { KeepPreviousBalance, CarryForwardBalance }
