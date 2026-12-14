using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using KitchenQueue.Application;
using Microsoft.IdentityModel.Tokens;

namespace KitchenQueue.Security;

public sealed class TokenSettings(string secret)
{
    public const string Issuer = "KitchenQueue";
    public const string Audience = "KitchenQueue.Staff";
    public SymmetricSecurityKey Key { get; } = new(Encoding.UTF8.GetBytes(secret));

    public string Issue(QueueUser user)
    {
        var now = DateTime.UtcNow;
        var token = new JwtSecurityToken(Issuer, Audience,
            [
                new(JwtRegisteredClaimNames.Sub, user.Id),
                new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N")),
                new(ClaimTypes.Role, user.Role)
            ],
            now, now.AddMinutes(20), new SigningCredentials(Key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
