using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using ShopKhata.Application.Abstractions;
using ShopKhata.Application.Features;
using ShopKhata.Application.Features.CustomerLedger;
using ShopKhata.Domain.Entities;
using ShopKhata.Domain.Enums;
using ShopKhata.Infrastructure.Persistence;

namespace ShopKhata.Tests;

public sealed class CustomerLedgerCycleTests
{
    [Theory]
    [InlineData(LedgerBalanceDisposition.KeepPreviousBalance, 0, 1100)]
    [InlineData(LedgerBalanceDisposition.CarryForwardBalance, 1100, 1100)]
    public async Task Closing_cycle_preserves_history_and_accounts_for_balance_once(
        LedgerBalanceDisposition disposition, decimal newOpeningBalance, decimal totalOutstanding)
    {
        await using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        var options = new DbContextOptionsBuilder<ShopKhataDbContext>()
            .UseSqlite(connection)
            .Options;
        await using var db = new ShopKhataDbContext(options);
        await db.Database.EnsureCreatedAsync();

        var shop = new Shop("Test shop");
        var customer = new Customer("NK000001", shop.Id, "Customer one", "5550001", 1000,
            RecordStatus.Active);
        var firstCycle = new CustomerLedgerCycle(shop.Id, customer.Id, 1, DateTime.UtcNow, 1000);
        var purchase = new KhataTransaction(shop.Id, customer.Id, firstCycle.Id, "KH-TEST",
            DateTime.UtcNow, Guid.NewGuid());
        purchase.AddItem("Rice", 2, 150);
        var payment = new Payment(shop.Id, customer.Id, firstCycle.Id, "PM-TEST", 200,
            DateTime.UtcNow, PaymentMethod.Cash, Guid.NewGuid());
        db.Shops.Add(shop);
        db.Customers.Add(customer);
        db.LedgerCycles.Add(firstCycle);
        db.Transactions.Add(purchase);
        db.Payments.Add(payment);
        await db.SaveChangesAsync();

        var handler = new CustomerLedgerHandlers(db, new TestCurrentUser(shop.Id));
        var closed = await handler.Handle(
            new CloseCustomerLedgerCycleCommand(customer.Id, disposition),
            CancellationToken.None);
        var report = await handler.Handle(
            new GetCustomerLedgerQuery(customer.Id, CompleteHistory: true),
            CancellationToken.None);

        Assert.Equal(1100, closed.ClosedCycle.ClosingBalance);
        Assert.Equal(newOpeningBalance, closed.NewActiveCycle.OpeningBalance);
        Assert.Equal(totalOutstanding, report.TotalOutstanding);
        Assert.Equal(2, report.AvailableCycles.Count);
        Assert.Equal(firstCycle.Id, purchase.LedgerCycleId);
        Assert.Equal(firstCycle.Id, payment.LedgerCycleId);
        Assert.Equal(1, await db.Transactions.CountAsync());
        Assert.Equal(1, await db.Payments.CountAsync());
        Assert.Equal(1100, report.Cycles[0].ClosingBalance);
        Assert.Equal(newOpeningBalance, report.Cycles[1].OpeningBalance);
        Assert.Equal(disposition.ToString(), report.Cycles[0].BalanceDisposition);
        var customerDto = Assert.Single(await new CustomerHandlers(db, new TestCurrentUser(shop.Id))
            .Handle(new GetCustomersQuery(), CancellationToken.None));
        Assert.Equal(disposition == LedgerBalanceDisposition.KeepPreviousBalance ? 1100 : 0,
            customerDto.RetainedPreviousBalance);
        var outstanding = Assert.Single(await new ReportHandlers(db, new TestCurrentUser(shop.Id))
            .Handle(new GetOutstandingQuery(), CancellationToken.None));
        Assert.Equal(totalOutstanding, outstanding.Balance);
    }

    private sealed class TestCurrentUser(Guid shopId) : ICurrentUser
    {
        public Guid? ShopId { get; } = shopId;
        public Guid? UserId { get; } = Guid.NewGuid();
    }
}
