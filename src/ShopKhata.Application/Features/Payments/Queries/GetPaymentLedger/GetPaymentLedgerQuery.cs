using MediatR;
using ShopKhata.Application.Features.Payments.Dtos;

namespace ShopKhata.Application.Features.Payments.Queries.GetPaymentLedger;

public sealed record GetPaymentLedgerQuery(
    string CustomerId,
    DateTime? DateFrom,
    DateTime? DateTo) : IRequest<PaymentLedgerDto>;
