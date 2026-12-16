using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using ShopKhata.Application.Abstractions;
using ShopKhata.Application.Features;
using ShopKhata.Domain.Entities;
using ShopKhata.Domain.Enums;
using ShopKhata.Infrastructure.Persistence;

namespace ShopKhata.Tests;

public sealed class PaymentIdempotencyTests
{
    [Fact]
    public async Task Repeated_operation_returns_the_original_payment_and_new_operation_creates_another()
    {
        await using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        var options = new DbContextOptionsBuilder<ShopKhataDbContext>()
            .UseSqlite(connection)
            .Options;
        await using var db = new ShopKhataDbContext(options);
        await db.Database.EnsureCreatedAsync();

        var shop = new Shop("Test shop");
        var customer = new Customer("NK000001", shop.Id, "Customer one", "5550001", 500, RecordStatus.Active);
        var cycle = new CustomerLedgerCycle(shop.Id, customer.Id, 1, DateTime.UtcNow, 500);
        db.Shops.Add(shop);
        db.Customers.Add(customer);
        db.LedgerCycles.Add(cycle);
        await db.SaveChangesAsync();

        var handler = new PaymentHandlers(db, new TestCurrentUser(shop.Id));
        var operationId = "payment-operation-1";
        var first = await handler.Handle(Create(operationId, customer.Id, 125), CancellationToken.None);
        var retry = await handler.Handle(Create(operationId, customer.Id, 125), CancellationToken.None);

        Assert.Equal(first.Id, retry.Id);
        Assert.Equal(first.Reference, retry.Reference);
        Assert.Equal(1, await db.Payments.CountAsync());

        var second = await handler.Handle(
            Create("payment-operation-2", customer.Id, 125),
            CancellationToken.None);

        Assert.NotEqual(first.Id, second.Id);
        Assert.Equal(2, await db.Payments.CountAsync());
        var savedAmounts = await db.Payments.Select(payment => payment.Amount).ToListAsync();
        Assert.Equal(250m, savedAmounts.Sum());
    }

    private static CreatePaymentCommand Create(string operationId, string customerId, decimal amount) =>
        new(customerId, amount, DateTime.UtcNow, PaymentMethod.Cash, operationId, null, null);

    private sealed class TestCurrentUser(Guid shopId) : ICurrentUser
    {
        public Guid? ShopId { get; } = shopId;
        public Guid? UserId { get; } = Guid.NewGuid();
    }
}
