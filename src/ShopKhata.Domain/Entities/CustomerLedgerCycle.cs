using ShopKhata.Domain.Common;
using ShopKhata.Domain.Enums;

namespace ShopKhata.Domain.Entities;

public sealed class CustomerLedgerCycle : Entity
{
    private CustomerLedgerCycle() { }

    public CustomerLedgerCycle(Guid shopId, string customerId, int cycleNumber, DateTime startedAtUtc,
        decimal openingBalance)
    {
        if (string.IsNullOrWhiteSpace(customerId))
            throw new DomainException("Customer ID is required.");
        if (cycleNumber < 1)
            throw new DomainException("Ledger cycle number must be positive.");

        ShopId = shopId;
        CustomerId = customerId;
        CycleNumber = cycleNumber;
        StartedAtUtc = startedAtUtc.Kind == DateTimeKind.Utc ? startedAtUtc : startedAtUtc.ToUniversalTime();
        OpeningBalance = decimal.Round(openingBalance, 2, MidpointRounding.AwayFromZero);
    }

    public Guid ShopId { get; private set; }
    public string CustomerId { get; private set; } = string.Empty;
    public Customer? Customer { get; private set; }
    public int CycleNumber { get; private set; }
    public DateTime StartedAtUtc { get; private set; }
    public DateTime? ClosedAtUtc { get; private set; }
    public decimal OpeningBalance { get; private set; }
    public decimal? ClosingBalance { get; private set; }
    public LedgerBalanceDisposition? BalanceDisposition { get; private set; }
    public ICollection<KhataTransaction> Transactions { get; private set; } = new List<KhataTransaction>();
    public ICollection<Payment> Payments { get; private set; } = new List<Payment>();

    public void Close(decimal closingBalance, LedgerBalanceDisposition disposition, DateTime closedAtUtc)
    {
        if (ClosedAtUtc.HasValue)
            throw new DomainException("Ledger cycle is already closed.");
        if (!Enum.IsDefined(disposition))
            throw new DomainException("Ledger balance disposition is invalid.");

        ClosingBalance = decimal.Round(closingBalance, 2, MidpointRounding.AwayFromZero);
        BalanceDisposition = disposition;
        ClosedAtUtc = closedAtUtc.Kind == DateTimeKind.Utc ? closedAtUtc : closedAtUtc.ToUniversalTime();
        Touch();
    }

    public void UpdateOpeningBalance(decimal openingBalance)
    {
        if (ClosedAtUtc.HasValue)
            throw new DomainException("A closed ledger cycle cannot be updated.");
        if (openingBalance < 0)
            throw new DomainException("Opening balance cannot be negative.");

        OpeningBalance = decimal.Round(openingBalance, 2, MidpointRounding.AwayFromZero);
        Touch();
    }
}
