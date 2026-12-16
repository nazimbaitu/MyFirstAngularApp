using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using ShopKhata.Application.Abstractions;
using ShopKhata.Application.Features;
using ShopKhata.Domain.Entities;
using ShopKhata.Domain.Enums;
using ShopKhata.Infrastructure.Persistence;

namespace ShopKhata.Tests;

public sealed class CustomerIdAllocationTests
{
    [Fact]
    public async Task Customer_creation_starts_at_one_when_there_are_no_customers()
    {
        await using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        var options = new DbContextOptionsBuilder<ShopKhataDbContext>()
            .UseSqlite(connection)
            .Options;
        await using var db = new ShopKhataDbContext(options);
        await db.Database.EnsureCreatedAsync();
        var shop = new Shop("Test shop");
        db.Shops.Add(shop);
        await db.SaveChangesAsync();

        var handler = new CustomerHandlers(db, new TestCurrentUser(shop.Id));
        var customer = await handler.Handle(
            new CreateCustomerCommand("First customer", "5550001", null, null, null, 0, RecordStatus.Active, null),
            CancellationToken.None);

        Assert.Equal("NK000001", customer.Id);
    }

    [Fact]
    public async Task Customer_creation_reuses_lowest_gaps_and_keeps_linked_customers()
    {
        await using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        var options = new DbContextOptionsBuilder<ShopKhataDbContext>()
            .UseSqlite(connection)
            .Options;
        await using var db = new ShopKhataDbContext(options);
        await db.Database.EnsureCreatedAsync();

        var shop = new Shop("Test shop");
        var linkedCustomer = new Customer("NK000001", shop.Id, "Customer one", "5550001", 0, RecordStatus.Active);
        db.Shops.Add(shop);
        db.Customers.AddRange(
            linkedCustomer,
            new Customer("NK000002", shop.Id, "Customer two", "5550002", 0, RecordStatus.Active),
            new Customer("NK000005", shop.Id, "Customer five", "5550005", 0, RecordStatus.Active),
            new Customer("NK000006", shop.Id, "Customer six", "5550006", 0, RecordStatus.Active));
        var linkedCycle = new CustomerLedgerCycle(shop.Id, linkedCustomer.Id, 1, DateTime.UtcNow, 0);
        db.LedgerCycles.Add(linkedCycle);
        var transaction = new KhataTransaction(
            shop.Id, linkedCustomer.Id, linkedCycle.Id, "KH-LINKED", DateTime.UtcNow, Guid.NewGuid());
        transaction.AddItem("Item", 1, 1);
        db.Transactions.Add(transaction);
        db.Payments.Add(new Payment(
            shop.Id, linkedCustomer.Id, linkedCycle.Id, "PM-LINKED", 1, DateTime.UtcNow,
            PaymentMethod.Cash, Guid.NewGuid()));
        await db.SaveChangesAsync();

        var handler = new CustomerHandlers(db, new TestCurrentUser(shop.Id));
        var third = await handler.Handle(
            new CreateCustomerCommand("Customer three", "5550003", null, null, null, 0, RecordStatus.Active, null),
            CancellationToken.None);
        var fourth = await handler.Handle(
            new CreateCustomerCommand("Customer four", "5550004", null, null, null, 0, RecordStatus.Inactive, null),
            CancellationToken.None);

        Assert.Equal("NK000003", third.Id);
        Assert.Equal("NK000004", fourth.Id);

        var deleteHandler = new DeleteCustomerCommand(linkedCustomer.Id);
        Assert.Equal(DeleteCustomerResult.HasHistory,
            await handler.Handle(deleteHandler, CancellationToken.None));
        Assert.Equal(DeleteCustomerResult.Deleted,
            await handler.Handle(new DeleteCustomerCommand(third.Id), CancellationToken.None));
        var replacement = await handler.Handle(
            new CreateCustomerCommand("Replacement customer", "5550007", null, null, null, 0, RecordStatus.Active, null),
            CancellationToken.None);
        Assert.Equal("NK000003", replacement.Id);

        db.Customers.Remove(linkedCustomer);
        await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
        Assert.True(await db.Customers.AnyAsync(customer => customer.Id == linkedCustomer.Id));
    }

    private sealed class TestCurrentUser(Guid shopId) : ICurrentUser
    {
        public Guid? ShopId { get; } = shopId;
        public Guid? UserId { get; } = Guid.NewGuid();
    }
}
