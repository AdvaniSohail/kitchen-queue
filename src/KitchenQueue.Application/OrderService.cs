namespace KitchenQueue.Application;

public record Order(int Id, string Table, string Items, string Status);
public enum AdvanceOutcome { Updated, Missing, Conflict }

public interface IOrderRepository
{
    IReadOnlyList<Order> List();
    Order? Find(int id);
    Order Add(string table, string items);
    bool TryUpdate(Order previous, Order updated);
}

public sealed class OrderService(IOrderRepository repository)
{
    public IReadOnlyList<Order> List() => repository.List();
    public Order? Find(int id) => repository.Find(id);

    public Order Create(string? table, string? items)
    {
        table = table?.Trim();
        items = items?.Trim();
        if (string.IsNullOrEmpty(table) || table.Length > 30 || string.IsNullOrEmpty(items) || items.Length > 200)
            throw new ArgumentException("Enter a table and up to 200 characters of order details.");

        return repository.Add(table, items);
    }

    public (AdvanceOutcome Outcome, Order? Order) Advance(int id, string? expectedStatus)
    {
        var order = repository.Find(id);
        if (order is null) return (AdvanceOutcome.Missing, null);
        var next = order.Status switch
        {
            "Queued" => "Preparing",
            "Preparing" => "Ready",
            "Ready" => "Completed",
            _ => null
        };
        if (next is null || order.Status != expectedStatus) return (AdvanceOutcome.Conflict, null);
        var updated = order with { Status = next };
        return repository.TryUpdate(order, updated)
            ? (AdvanceOutcome.Updated, updated)
            : (AdvanceOutcome.Conflict, null);
    }
}
