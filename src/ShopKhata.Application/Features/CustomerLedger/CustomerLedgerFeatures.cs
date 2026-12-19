using System.Data;
using MediatR;
using Microsoft.EntityFrameworkCore;
using ShopKhata.Application.Abstractions;
using ShopKhata.Application.Contracts;
using ShopKhata.Domain.Common;
using ShopKhata.Domain.Entities;
using ShopKhata.Domain.Enums;

namespace ShopKhata.Application.Features.CustomerLedger;

public sealed record GetCustomerLedgerQuery(string CustomerId, Guid? CycleId = null, bool CompleteHistory = false)
    : IRequest<CustomerLedgerReportDto>;

public sealed record CloseCustomerLedgerCycleCommand(string CustomerId, LedgerBalanceDisposition BalanceDisposition)
    : IRequest<CloseCustomerLedgerCycleResultDto>;

public sealed class CustomerLedgerHandlers(IApplicationDbContext db, ICurrentUser current) :
    IRequestHandler<GetCustomerLedgerQuery, CustomerLedgerReportDto>,
    IRequestHandler<CloseCustomerLedgerCycleCommand, CloseCustomerLedgerCycleResultDto>
{
    public async Task<CustomerLedgerReportDto> Handle(GetCustomerLedgerQuery request, CancellationToken ct)
    {
        var shopId = RequireShop();
        var customer = await db.Customers.AsNoTracking()
            .FirstOrDefaultAsync(x => x.ShopId == shopId && x.Id == request.CustomerId, ct)
            ?? throw new KeyNotFoundException("Customer not found.");
        var cycles = await db.LedgerCycles.AsNoTracking()
            .Where(x => x.ShopId == shopId && x.CustomerId == customer.Id)
            .OrderBy(x => x.CycleNumber)
            .ToListAsync(ct);
        var activeCycle = cycles.SingleOrDefault(x => x.ClosedAtUtc == null)
            ?? throw new InvalidOperationException($"Customer '{customer.Id}' has no active ledger cycle.");

        List<CustomerLedgerCycle> selectedCycles = request.CompleteHistory
            ? cycles
            : request.CycleId.HasValue
                ? cycles.Where(x => x.Id == request.CycleId.Value).ToList()
                : new List<CustomerLedgerCycle> { activeCycle };
        if (request.CycleId.HasValue && selectedCycles.Count == 0)
            throw new KeyNotFoundException("Ledger cycle not found for this customer.");

        var cycleIds = cycles.Select(x => x.Id).ToArray();
        var transactions = await db.Transactions.AsNoTracking().Include(x => x.Items)
            .Where(x => x.ShopId == shopId && cycleIds.Contains(x.LedgerCycleId))
            .ToListAsync(ct);
        var purchaseTotals = transactions
            .Where(x => x.Status == TransactionStatus.Completed && !x.Reversed)
            .GroupBy(x => x.LedgerCycleId)
            .ToDictionary(group => group.Key, group => group.Sum(transaction => transaction.Total));
        var payments = await db.Payments.AsNoTracking()
            .Where(x => x.ShopId == shopId && cycleIds.Contains(x.LedgerCycleId))
            .ToListAsync(ct);
        var paymentTotals = payments
            .GroupBy(payment => payment.LedgerCycleId)
            .ToDictionary(group => group.Key, group => group.Sum(payment => payment.Amount));

        var selectedIds = selectedCycles.Select(x => x.Id).ToArray();

        var summaries = cycles.Select(cycle => ToSummary(cycle,
            purchaseTotals.GetValueOrDefault(cycle.Id),
            paymentTotals.GetValueOrDefault(cycle.Id))).ToList();
        var reports = selectedCycles.Select(cycle => BuildCycleReport(
            cycle,
            transactions.Where(x => x.LedgerCycleId == cycle.Id),
            payments.Where(x => x.LedgerCycleId == cycle.Id && selectedIds.Contains(x.LedgerCycleId)))).ToList();
        var totalOutstanding = summaries
            .Where(summary => !summary.IsActive &&
                              summary.BalanceDisposition == nameof(LedgerBalanceDisposition.KeepPreviousBalance))
            .Sum(summary => summary.ClosingBalance ?? 0)
            + summaries.Single(summary => summary.IsActive).CurrentBalance;

        return new CustomerLedgerReportDto(
            customer.Id,
            customer.Name,
            customer.Mobile,
            activeCycle.Id,
            request.CompleteHistory,
            totalOutstanding,
            summaries,
            reports);
    }

    public async Task<CloseCustomerLedgerCycleResultDto> Handle(
        CloseCustomerLedgerCycleCommand request, CancellationToken ct)
    {
        var shopId = RequireShop();
        await using var transaction = await db.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        var customerExists = await db.Customers.AnyAsync(x =>
            x.ShopId == shopId && x.Id == request.CustomerId, ct);
        if (!customerExists)
            throw new KeyNotFoundException("Customer not found.");

        var cycle = await db.LedgerCycles.FirstOrDefaultAsync(x =>
            x.ShopId == shopId && x.CustomerId == request.CustomerId && x.ClosedAtUtc == null, ct)
            ?? throw new DomainException("Customer has no active ledger cycle.");
        var transactions = await db.Transactions.AsNoTracking().Include(x => x.Items)
            .Where(x => x.ShopId == shopId && x.LedgerCycleId == cycle.Id &&
                        x.Status == TransactionStatus.Completed && !x.Reversed)
            .ToListAsync(ct);
        var totalPurchases = transactions.Sum(transaction => transaction.Total);
        var payments = await db.Payments.AsNoTracking()
            .Where(x => x.ShopId == shopId && x.LedgerCycleId == cycle.Id)
            .ToListAsync(ct);
        var totalPayments = payments.Sum(payment => payment.Amount);
        var closingBalance = cycle.OpeningBalance + totalPurchases - totalPayments;
        var now = DateTime.UtcNow;
        cycle.Close(closingBalance, LedgerBalanceDisposition.CarryForwardBalance, now);
        var newOpeningBalance = closingBalance;
        var highestCycleNumber = await db.LedgerCycles
            .Where(x => x.ShopId == shopId && x.CustomerId == request.CustomerId)
            .MaxAsync(x => (int?)x.CycleNumber, ct);
        var nextCycleNumber = (highestCycleNumber ?? 0) + 1;
        var nextCycle = new CustomerLedgerCycle(
            shopId, request.CustomerId, nextCycleNumber, now, newOpeningBalance);
        db.LedgerCycles.Add(nextCycle);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        return new CloseCustomerLedgerCycleResultDto(
            ToSummary(cycle, totalPurchases, totalPayments),
            ToSummary(nextCycle, 0, 0));
    }

    private Guid RequireShop() =>
        current.ShopId ?? throw new UnauthorizedAccessException("An authenticated shop is required.");

    private static CustomerLedgerCycleSummaryDto ToSummary(
        CustomerLedgerCycle cycle, decimal totalPurchases, decimal totalPayments)
    {
        var currentBalance = cycle.ClosingBalance ?? cycle.OpeningBalance + totalPurchases - totalPayments;
        return new CustomerLedgerCycleSummaryDto(
            cycle.Id, cycle.CycleNumber, cycle.StartedAtUtc, cycle.ClosedAtUtc, cycle.OpeningBalance,
            cycle.ClosingBalance, cycle.BalanceDisposition?.ToString(), totalPurchases, totalPayments,
            currentBalance, cycle.ClosedAtUtc is null);
    }

    private static CustomerLedgerCycleDto BuildCycleReport(
        CustomerLedgerCycle cycle, IEnumerable<KhataTransaction> transactions, IEnumerable<Payment> payments)
    {
        var events = transactions.Select(transaction => new LedgerEvent(
                transaction.DateTimeUtc,
                transaction.Reference,
                transaction.Total,
                0,
                transaction.Status == TransactionStatus.Completed && !transaction.Reversed,
                "Purchase",
                transaction.Items.Select(item => new TransactionItemDto(
                    item.Description, item.Quantity, item.UnitPrice, item.Total)).ToList(),
                transaction.Status.ToString(),
                null,
                null,
                transaction.Notes))
            .Concat(payments.Select(payment => new LedgerEvent(
                payment.DateTimeUtc,
                payment.Reference,
                0,
                payment.Amount,
                true,
                "Payment",
                [],
                null,
                payment.Method.ToString(),
                payment.ReferenceNumber,
                payment.Notes)))
            .OrderBy(entry => entry.DateTimeUtc)
            .ThenBy(entry => entry.Reference, StringComparer.Ordinal)
            .ToList();

        var totalPurchases = events.Where(entry => entry.EntryType == "Purchase" && entry.AffectsBalance)
            .Sum(entry => entry.Debit);
        var totalPayments = events.Where(entry => entry.EntryType == "Payment").Sum(entry => entry.Credit);
        var runningBalance = cycle.OpeningBalance;
        var entries = new List<CustomerLedgerEntryDto>(events.Count + 1)
        {
            new(cycle.StartedAtUtc, "OPEN", "Opening", "Opening balance", cycle.OpeningBalance, 0,
                runningBalance, true, null, null, null, null, [])
        };
        foreach (var entry in events)
        {
            if (entry.AffectsBalance)
                runningBalance += entry.Debit - entry.Credit;
            entries.Add(new CustomerLedgerEntryDto(
                entry.DateTimeUtc, entry.Reference, entry.EntryType,
                entry.EntryType == "Purchase"
                    ? string.Join(", ", entry.Items.Select(item => item.Description))
                    : entry.PaymentMethod ?? "Payment",
                entry.Debit, entry.Credit, runningBalance, entry.AffectsBalance, entry.Status,
                entry.PaymentMethod, entry.ReferenceNumber, entry.Notes, entry.Items));
        }

        return new CustomerLedgerCycleDto(
            cycle.Id, cycle.CycleNumber, cycle.StartedAtUtc, cycle.ClosedAtUtc, cycle.OpeningBalance,
            totalPurchases, totalPayments, cycle.ClosingBalance ?? runningBalance,
            cycle.BalanceDisposition?.ToString(), entries);
    }

    private sealed record LedgerEvent(
        DateTime DateTimeUtc,
        string Reference,
        decimal Debit,
        decimal Credit,
        bool AffectsBalance,
        string EntryType,
        IReadOnlyList<TransactionItemDto> Items,
        string? Status,
        string? PaymentMethod,
        string? ReferenceNumber,
        string? Notes);
}
