using ShopKhata.Domain.Common;
using ShopKhata.Domain.Enums;

namespace ShopKhata.Domain.Entities;

public sealed class Payment : Entity
{
    private Payment() { }
    public Payment(Guid shopId, string customerId, Guid ledgerCycleId, string reference, decimal amount, DateTime dateTimeUtc,
        PaymentMethod method, Guid createdBy, string? referenceNumber = null, string? notes = null,
        string? operationId = null)
    {
        if (amount <= 0) throw new DomainException("Payment amount must be greater than zero.");
        if (string.IsNullOrWhiteSpace(reference)) throw new DomainException("Payment reference is required.");
        if (ledgerCycleId == Guid.Empty) throw new DomainException("Ledger cycle is required.");
        ShopId = shopId; CustomerId = customerId; LedgerCycleId = ledgerCycleId;
        Reference = reference.Trim(); Amount = decimal.Round(amount, 2, MidpointRounding.AwayFromZero);
        DateTimeUtc = dateTimeUtc.Kind == DateTimeKind.Utc ? dateTimeUtc : dateTimeUtc.ToUniversalTime();
        Method = method; CreatedBy = createdBy; ReferenceNumber = referenceNumber?.Trim(); Notes = notes?.Trim();
        OperationId = operationId?.Trim();
    }
    public Guid ShopId { get; private set; }
    public string CustomerId { get; private set; } = string.Empty;
    public Customer? Customer { get; private set; }
    public Guid LedgerCycleId { get; private set; }
    public CustomerLedgerCycle? LedgerCycle { get; private set; }
    public string Reference { get; private set; } = string.Empty;
    public decimal Amount { get; private set; }
    public DateTime DateTimeUtc { get; private set; }
    public PaymentMethod Method { get; private set; }
    public string? ReferenceNumber { get; private set; }
    public string? Notes { get; private set; }
    public string? OperationId { get; private set; }
    public Guid CreatedBy { get; private set; }
}
