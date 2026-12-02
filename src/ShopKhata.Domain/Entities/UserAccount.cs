using ShopKhata.Domain.Common;
using ShopKhata.Domain.Enums;

namespace ShopKhata.Domain.Entities;

public sealed class UserAccount : Entity
{
    private UserAccount() { }
    public UserAccount(Guid shopId, string userName, string passwordHash, EmployeeRole role,
        RecordStatus status, string? email = null)
    {
        ShopId = shopId; UserName = userName.Trim().ToLowerInvariant();
        PasswordHash = passwordHash; Role = role; Status = status;
        Email = NormalizeEmail(email);
    }
    public Guid ShopId { get; private set; }
    public string UserName { get; private set; } = string.Empty;
    public string PasswordHash { get; private set; } = string.Empty;
    public string? Email { get; private set; }
    public EmployeeRole Role { get; private set; }
    public RecordStatus Status { get; private set; }
    public void SetPasswordHash(string hash) => PasswordHash = hash;
    public void UpdateCredentials(string userName, string email, string? passwordHash)
    {
        UserName = userName.Trim().ToLowerInvariant();
        Email = NormalizeEmail(email);
        if (passwordHash is not null) PasswordHash = passwordHash;
    }
    public void SetStatus(RecordStatus status) => Status = status;

    private static string? NormalizeEmail(string? email) =>
        string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();
}
