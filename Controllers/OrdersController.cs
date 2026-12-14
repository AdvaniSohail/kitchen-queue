using KitchenQueue.Application;
using KitchenQueue.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace KitchenQueue.Controllers;

[ApiController]
[Authorize]
[TypeFilter<ActiveStaffFilter>]
[Route("api/orders")]
public sealed class OrdersController(OrderService orders) : ControllerBase
{
    [HttpGet]
    public IActionResult List() => Ok(orders.List());

    [HttpGet("{id:int}")]
    public IActionResult Get(int id) => orders.Find(id) is { } order ? Ok(order) : NotFound();

    [HttpPost]
    [Authorize(Roles = QueueRoles.Counter)]
    public IActionResult Create(CreateOrder request)
    {
        try
        {
            var order = orders.Create(request.Table, request.Items);
            return CreatedAtAction(nameof(Get), new { id = order.Id }, order);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPost("{id:int}/advance")]
    [Authorize(Roles = QueueRoles.Kitchen)]
    public IActionResult Advance(int id, AdvanceOrder request)
    {
        var (outcome, order) = orders.Advance(id, request.ExpectedStatus);
        return outcome switch
        {
            AdvanceOutcome.Updated => Ok(order),
            AdvanceOutcome.Missing => NotFound(),
            _ => Conflict(new { message = "This order has changed. Refresh and try again." })
        };
    }
}

public record CreateOrder(string? Table, string? Items);
public record AdvanceOrder(string? ExpectedStatus);
