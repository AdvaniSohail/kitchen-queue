using System.Data;
using KitchenQueue.Application;
using Microsoft.Data.SqlClient;

namespace KitchenQueue.Infrastructure;

public sealed class SqlOrderRepository(string connectionString) : IOrderRepository
{
    public IReadOnlyList<Order> List()
    {
        using var connection = Open();
        using var command = new SqlCommand("SELECT Id, TableLabel, Items, Status FROM dbo.Orders ORDER BY Id DESC", connection);
        using var reader = command.ExecuteReader();
        var orders = new List<Order>();
        while (reader.Read()) orders.Add(Read(reader));
        return orders;
    }

    public Order? Find(int id)
    {
        using var connection = Open();
        using var command = new SqlCommand("SELECT Id, TableLabel, Items, Status FROM dbo.Orders WHERE Id = @Id", connection);
        command.Parameters.Add("@Id", SqlDbType.Int).Value = id;
        using var reader = command.ExecuteReader();
        return reader.Read() ? Read(reader) : null;
    }

    public Order Add(string table, string items)
    {
        using var connection = Open();
        using var command = new SqlCommand("""
            INSERT INTO dbo.Orders (TableLabel, Items, Status)
            OUTPUT INSERTED.Id
            VALUES (@TableLabel, @Items, 'Queued')
            """, connection);
        command.Parameters.Add("@TableLabel", SqlDbType.NVarChar, 30).Value = table;
        command.Parameters.Add("@Items", SqlDbType.NVarChar, 200).Value = items;
        return new((int)command.ExecuteScalar()!, table, items, "Queued");
    }

    public bool TryUpdate(Order previous, Order updated)
    {
        using var connection = Open();
        using var command = new SqlCommand("""
            UPDATE dbo.Orders SET Status = @Next
            WHERE Id = @Id AND Status = @Expected
            """, connection);
        command.Parameters.Add("@Next", SqlDbType.VarChar, 12).Value = updated.Status;
        command.Parameters.Add("@Id", SqlDbType.Int).Value = previous.Id;
        command.Parameters.Add("@Expected", SqlDbType.VarChar, 12).Value = previous.Status;
        return command.ExecuteNonQuery() == 1;
    }

    private SqlConnection Open()
    {
        var connection = new SqlConnection(connectionString);
        try { connection.Open(); return connection; }
        catch { connection.Dispose(); throw; }
    }

    private static Order Read(SqlDataReader reader) =>
        new(reader.GetInt32(0), reader.GetString(1), reader.GetString(2), reader.GetString(3));
}
