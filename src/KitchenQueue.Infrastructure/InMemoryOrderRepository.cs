using System.Collections.Concurrent;
using KitchenQueue.Application;

namespace KitchenQueue.Infrastructure;

public sealed class InMemoryOrderRepository : IOrderRepository
{
    private int _nextId = 2;
    private readonly ConcurrentDictionary<int, Order> _orders = new(new Dictionary<int, Order>
    {
        [1] = new(1, "Table 4", "Garden sandwich and iced tea", "Queued"),
        [2] = new(2, "Table 7", "Tomato soup", "Preparing")
    });

    public IReadOnlyList<Order> List() => _orders.Values.OrderByDescending(order => order.Id).ToArray();
    public Order? Find(int id) => _orders.GetValueOrDefault(id);

    public Order Add(string table, string items)
    {
        var order = new Order(Interlocked.Increment(ref _nextId), table, items, "Queued");
        _orders[order.Id] = order;
        return order;
    }

    public bool TryUpdate(Order previous, Order updated) => _orders.TryUpdate(previous.Id, updated, previous);
}
