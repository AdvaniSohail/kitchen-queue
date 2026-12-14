using System.Security.Cryptography;
using KitchenQueue.Application;

namespace KitchenQueue.Infrastructure;

public sealed class DemoQueueAccounts : IQueueAccounts
{
    private sealed record Credential(QueueUser User, byte[] Salt, byte[] Hash);

    private readonly Dictionary<string, Credential> _accounts;

    public DemoQueueAccounts(string counterPassword, string kitchenPassword)
    {
        _accounts = new(StringComparer.OrdinalIgnoreCase)
        {
            ["counter"] = Create("counter", QueueRoles.Counter, counterPassword),
            ["kitchen"] = Create("kitchen", QueueRoles.Kitchen, kitchenPassword)
        };
    }

    public QueueUser? Authenticate(string? username, string? password)
    {
        if (string.IsNullOrWhiteSpace(username) || password is null || password.Length > 256 ||
            !_accounts.TryGetValue(username.Trim(), out var credential) || !credential.User.IsActive)
            return null;
        var hash = Hash(password, credential.Salt);
        return CryptographicOperations.FixedTimeEquals(hash, credential.Hash) ? credential.User : null;
    }

    public QueueUser? Find(string id) => _accounts.GetValueOrDefault(id)?.User;

    private static Credential Create(string id, string role, string password)
    {
        var salt = RandomNumberGenerator.GetBytes(16);
        return new(new QueueUser(id, role, true), salt, Hash(password, salt));
    }

    private static byte[] Hash(string password, byte[] salt) =>
        Rfc2898DeriveBytes.Pbkdf2(password, salt, 600_000, HashAlgorithmName.SHA256, 32);
}
