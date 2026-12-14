namespace KitchenQueue.Application;

public static class QueueRoles
{
    public const string Counter = "Counter";
    public const string Kitchen = "Kitchen";
}

public record QueueUser(string Id, string Role, bool IsActive);
public interface IQueueAccounts
{
    QueueUser? Authenticate(string? username, string? password);
    QueueUser? Find(string id);
}
