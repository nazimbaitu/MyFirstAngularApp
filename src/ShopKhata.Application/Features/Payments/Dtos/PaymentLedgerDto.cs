namespace ShopKhata.Application.Features.Payments.Dtos;

public sealed record PaymentLedgerEntryDto(
    DateTime Date,
    string Reference,
    string Method,
    string? ReferenceNumber,
    string? Notes,
    decimal Amount,
    decimal CumulativeTotal);

public sealed record PaymentLedgerDto(
    string CustomerId,
    string CustomerName,
    string CustomerMobile,
    Guid LedgerCycleId,
    int CycleNumber,
    DateTime StartedAtUtc,
    decimal OpeningBalance,
    decimal CurrentOutstanding,
    decimal TotalPaid,
    int PaymentCount,
    decimal AveragePayment,
    DateTime? LastPaymentDate,
    DateTime? DateFrom,
    DateTime? DateTo,
    IReadOnlyList<PaymentLedgerEntryDto> Entries);
