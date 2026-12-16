using MediatR;
using Microsoft.EntityFrameworkCore;
using ShopKhata.Application.Abstractions;
using ShopKhata.Application.Features.Payments.Dtos;
using ShopKhata.Domain.Enums;

namespace ShopKhata.Application.Features.Payments.Queries.GetPaymentLedger;

public sealed class GetPaymentLedgerQueryHandler(IApplicationDbContext db, ICurrentUser current)
    : IRequestHandler<GetPaymentLedgerQuery, PaymentLedgerDto>
{
    public async Task<PaymentLedgerDto> Handle(GetPaymentLedgerQuery query, CancellationToken ct)
    {
        var customer = await db.Customers.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == query.CustomerId && x.ShopId == current.ShopId, ct)
            ?? throw new KeyNotFoundException($"Customer '{query.CustomerId}' was not found.");
        var cycle = await db.LedgerCycles.AsNoTracking()
            .FirstOrDefaultAsync(x => x.ShopId == current.ShopId &&
                x.CustomerId == customer.Id && x.ClosedAtUtc == null, ct)
            ?? throw new InvalidOperationException($"Customer '{customer.Id}' has no active ledger cycle.");

        var dateFrom = query.DateFrom.HasValue
            ? DateTime.SpecifyKind(query.DateFrom.Value.Date, DateTimeKind.Utc)
            : (DateTime?)null;
        var dateToExclusive = query.DateTo.HasValue
            ? DateTime.SpecifyKind(query.DateTo.Value.Date.AddDays(1), DateTimeKind.Utc)
            : (DateTime?)null;

        var paymentQuery = db.Payments.AsNoTracking()
            .Where(x => x.ShopId == current.ShopId && x.LedgerCycleId == cycle.Id);
        if (dateFrom.HasValue)
            paymentQuery = paymentQuery.Where(x => x.DateTimeUtc >= dateFrom.Value);
        if (dateToExclusive.HasValue)
            paymentQuery = paymentQuery.Where(x => x.DateTimeUtc < dateToExclusive.Value);

        var payments = await paymentQuery.OrderBy(x => x.DateTimeUtc).ToListAsync(ct);

        decimal cumulative = 0;
        var entries = new List<PaymentLedgerEntryDto>(payments.Count);
        foreach (var payment in payments)
        {
            cumulative += payment.Amount;
            entries.Add(new PaymentLedgerEntryDto(
                payment.DateTimeUtc,
                payment.Reference,
                payment.Method.ToString(),
                payment.ReferenceNumber,
                payment.Notes,
                payment.Amount,
                cumulative));
        }

        var totalPaid = payments.Sum(x => x.Amount);
        var paymentCount = payments.Count;
        var averagePayment = paymentCount == 0 ? 0 : totalPaid / paymentCount;
        var lastPaymentDate = paymentCount == 0 ? (DateTime?)null : payments.Max(x => x.DateTimeUtc);

        var transactions = await db.Transactions.AsNoTracking().Include(x => x.Items)
            .Where(x => x.ShopId == current.ShopId &&
                        x.LedgerCycleId == cycle.Id &&
                        x.Status == TransactionStatus.Completed &&
                        !x.Reversed)
            .ToListAsync(ct);
        var transactionTotal = transactions.Sum(transaction => transaction.Total);
        var allPayments = await db.Payments.AsNoTracking()
            .Where(x => x.ShopId == current.ShopId && x.LedgerCycleId == cycle.Id)
            .ToListAsync(ct);
        var allPaymentTotal = allPayments.Sum(payment => payment.Amount);
        var currentOutstanding = cycle.OpeningBalance + transactionTotal - allPaymentTotal;

        return new PaymentLedgerDto(
            customer.Id,
            customer.Name,
            customer.Mobile,
            cycle.Id,
            cycle.CycleNumber,
            cycle.StartedAtUtc,
            cycle.OpeningBalance,
            currentOutstanding,
            totalPaid,
            paymentCount,
            averagePayment,
            lastPaymentDate,
            query.DateFrom?.Date,
            query.DateTo?.Date,
            entries);
    }
}
