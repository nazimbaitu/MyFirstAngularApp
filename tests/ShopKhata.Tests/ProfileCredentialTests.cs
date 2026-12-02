using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using ShopKhata.Application.Abstractions;
using ShopKhata.Application.Contracts;
using ShopKhata.Application.Features;
using ShopKhata.Domain.Entities;
using ShopKhata.Domain.Enums;
using ShopKhata.Infrastructure.Authentication;
using ShopKhata.Infrastructure.Persistence;

namespace ShopKhata.Tests;

public sealed class ProfileCredentialTests
{
    [Fact]
    public async Task Profile_update_changes_username_email_and_password_for_future_login()
    {
        await using var connection = new SqliteConnection("Data Source=:memory:");
        await connection.OpenAsync();
        var options = new DbContextOptionsBuilder<ShopKhataDbContext>()
            .UseSqlite(connection)
            .Options;
        await using var db = new ShopKhataDbContext(options);
        Assert.Contains("20261128214000_AddUserAccountEmail", db.Database.GetMigrations());
        await db.Database.EnsureCreatedAsync();

        var shop = new Shop("Test shop");
        var verifier = new Pbkdf2CredentialVerifier();
        var employee = new Employee(
            shop.Id, "Shop owner", "old-owner", EmployeeRole.Owner, RecordStatus.Active);
        var account = new UserAccount(
            shop.Id, "old-owner", verifier.Hash("OldPassword123!"),
            EmployeeRole.Owner, RecordStatus.Active, "old@example.com");
        db.Shops.Add(shop);
        db.Employees.Add(employee);
        db.UserAccounts.Add(account);
        await db.SaveChangesAsync();

        var current = new TestCurrentUser(shop.Id, account.Id);
        var tokens = new TestTokenService();
        var profiles = new ProfileHandlers(db, current, verifier, tokens);
        var updated = await profiles.Handle(new UpdateMyProfileCommand(
            "Shop owner",
            "new-owner",
            "new@example.com",
            null,
            "OldPassword123!",
            "NewPassword123!"), CancellationToken.None);

        Assert.Equal("new-owner", updated.Profile.UserName);
        Assert.Equal("new@example.com", updated.Profile.Email);
        Assert.Equal("new-owner", updated.Auth.UserName);
        Assert.Equal("new-token", updated.Auth.AccessToken);

        var logins = new LoginHandler(db, verifier, tokens);
        var byUsername = await logins.Handle(
            new LoginCommand("new-owner", "NewPassword123!"), CancellationToken.None);
        var byEmail = await logins.Handle(
            new LoginCommand("new@example.com", "NewPassword123!"), CancellationToken.None);
        Assert.Equal("new-owner", byUsername.UserName);
        Assert.Equal("new-owner", byEmail.UserName);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            logins.Handle(new LoginCommand("new-owner", "OldPassword123!"), CancellationToken.None));
    }

    private sealed class TestCurrentUser(Guid shopId, Guid userId) : ICurrentUser
    {
        public Guid? ShopId { get; } = shopId;
        public Guid? UserId { get; } = userId;
    }

    private sealed class TestTokenService : ITokenService
    {
        public string CreateToken(UserAccount user) => "new-token";
    }
}
