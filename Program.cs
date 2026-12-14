using System.Security.Claims;
using System.Security.Cryptography;
using System.Threading.RateLimiting;
using KitchenQueue.Application;
using KitchenQueue.Infrastructure;
using KitchenQueue.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);

if (builder.Configuration.GetValue<bool>("Demo:PreviewOnly"))
{
    var preview = builder.Build();
    preview.UseDefaultFiles();
    preview.UseStaticFiles();
    preview.MapPost("/api/auth/login", () => Results.Json(
        new { message = "Staff sign-in is unavailable in this preview. You can try the service board without signing in." },
        statusCode: StatusCodes.Status503ServiceUnavailable));
    preview.Run();
    return;
}

var developmentDemo = builder.Environment.IsDevelopment() && builder.Configuration.GetValue<bool>("Demo:UseInMemory");
var tokenSettings = new TokenSettings(
    developmentDemo && string.IsNullOrWhiteSpace(builder.Configuration["Jwt:SigningKey"])
        ? Convert.ToHexString(RandomNumberGenerator.GetBytes(32))
        : RequireSetting("Jwt:SigningKey", 32));
var counterPassword = developmentDemo ? "Counter!123" : RequireSetting("Demo:CounterPassword", 12);
var kitchenPassword = developmentDemo ? "Kitchen!123" : RequireSetting("Demo:KitchenPassword", 12);

builder.Services.AddSingleton(tokenSettings);
builder.Services.AddSingleton<IQueueAccounts>(new DemoQueueAccounts(counterPassword, kitchenPassword));
if (developmentDemo)
    builder.Services.AddSingleton<IOrderRepository, InMemoryOrderRepository>();
else
{
    var connection = builder.Configuration.GetConnectionString("KitchenQueue")
        ?? throw new InvalidOperationException("Set ConnectionStrings__KitchenQueue to your SQL Server connection string.");
    builder.Services.AddSingleton<IOrderRepository>(new SqlOrderRepository(connection));
}

builder.Services.AddScoped<OrderService>();
builder.Services.AddControllers();
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.MapInboundClaims = false;
    options.TokenValidationParameters = new()
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = tokenSettings.Key,
        ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
        ValidateIssuer = true,
        ValidIssuer = TokenSettings.Issuer,
        ValidateAudience = true,
        ValidAudience = TokenSettings.Audience,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.Zero,
        NameClaimType = "sub",
        RoleClaimType = ClaimTypes.Role
    };
});
builder.Services.AddAuthorization();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
});

var app = builder.Build();
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseRouting();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();

string RequireSetting(string name, int minimumLength)
{
    var value = builder.Configuration[name];
    if (string.IsNullOrWhiteSpace(value) || value.Length < minimumLength)
        throw new InvalidOperationException($"Provide {name} at runtime with at least {minimumLength} characters.");
    return value;
}
