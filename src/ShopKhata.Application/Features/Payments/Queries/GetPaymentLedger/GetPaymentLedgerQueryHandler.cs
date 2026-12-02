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

        var dateFrom = query.DateFrom.HasValue
            ? DateTime.SpecifyKind(query.DateFrom.Value.Date, DateTimeKind.Utc)
            : (DateTime?)null;
        var dateToExclusive = query.DateTo.HasValue
            ? DateTime.SpecifyKind(query.DateTo.Value.Date.AddDays(1), DateTimeKind.Utc)
            : (DateTime?)null;

        var paymentQuery = db.Payments.AsNoTracking()
            .Where(x => x.ShopId == current.ShopId && x.CustomerId == query.CustomerId);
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

        var transactionTotal = await db.Transactions.AsNoTracking()
            .Where(x => x.ShopId == current.ShopId &&
                        x.CustomerId == query.CustomerId &&
                        x.Status == TransactionStatus.Completed &&
                        !x.Reversed)
            .SelectMany(x => x.Items)
            .SumAsync(x => (decimal?)x.Total, ct) ?? 0;
        var allPaymentTotal = await db.Payments.AsNoTracking()
            .Where(x => x.ShopId == current.ShopId && x.CustomerId == query.CustomerId)
            .SumAsync(x => (decimal?)x.Amount, ct) ?? 0;
        var currentOutstanding = customer.OpeningBalance + transactionTotal - allPaymentTotal;

        return new PaymentLedgerDto(
            customer.Id,
            customer.Name,
            customer.Mobile,
            customer.OpeningBalance,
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
