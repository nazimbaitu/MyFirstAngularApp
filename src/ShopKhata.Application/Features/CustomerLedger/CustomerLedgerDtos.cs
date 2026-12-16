using ShopKhata.Application.Contracts;

namespace ShopKhata.Application.Features.CustomerLedger;

public sealed record CustomerLedgerCycleSummaryDto(
    Guid Id,
    int CycleNumber,
    DateTime StartedAtUtc,
    DateTime? ClosedAtUtc,
    decimal OpeningBalance,
    decimal? ClosingBalance,
    string? BalanceDisposition,
    decimal TotalPurchases,
    decimal TotalPayments,
    decimal CurrentBalance,
    bool IsActive);

public sealed record CustomerLedgerEntryDto(
    DateTime DateTimeUtc,
    string Reference,
    string EntryType,
    string Description,
    decimal Debit,
    decimal Credit,
    decimal RunningBalance,
    bool AffectsBalance,
    string? Status,
    string? PaymentMethod,
    string? ReferenceNumber,
    string? Notes,
    IReadOnlyList<TransactionItemDto> Items);

public sealed record CustomerLedgerCycleDto(
    Guid Id,
    int CycleNumber,
    DateTime StartedAtUtc,
    DateTime? ClosedAtUtc,
    decimal OpeningBalance,
    decimal TotalPurchases,
    decimal TotalPayments,
    decimal ClosingBalance,
    string? BalanceDisposition,
    IReadOnlyList<CustomerLedgerEntryDto> Entries);

public sealed record CustomerLedgerReportDto(
    string CustomerId,
    string CustomerName,
    string CustomerMobile,
    Guid CurrentCycleId,
    bool IsCompleteHistory,
    decimal TotalOutstanding,
    IReadOnlyList<CustomerLedgerCycleSummaryDto> AvailableCycles,
    IReadOnlyList<CustomerLedgerCycleDto> Cycles);

public sealed record CloseCustomerLedgerCycleResultDto(
    CustomerLedgerCycleSummaryDto ClosedCycle,
    CustomerLedgerCycleSummaryDto NewActiveCycle);
