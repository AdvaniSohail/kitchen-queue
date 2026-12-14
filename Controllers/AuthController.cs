using KitchenQueue.Application;
using KitchenQueue.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace KitchenQueue.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(IQueueAccounts accounts, TokenSettings tokens) : ControllerBase
{
    [AllowAnonymous]
    [EnableRateLimiting("login")]
    [HttpPost("login")]
    public IActionResult Login(LoginRequest request)
    {
        var user = accounts.Authenticate(request.Username, request.Password);
        if (user is null) return Unauthorized(new { message = "Invalid username or password." });
        return Ok(new { accessToken = tokens.Issue(user), username = user.Id, role = user.Role });
    }
}

public record LoginRequest(string? Username, string? Password);
