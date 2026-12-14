using System.Security.Claims;
using KitchenQueue.Application;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace KitchenQueue.Security;

public sealed class ActiveStaffFilter(IQueueAccounts accounts) : IAuthorizationFilter
{
    public void OnAuthorization(AuthorizationFilterContext context)
    {
        var principal = context.HttpContext.User;
        var subject = principal.FindFirstValue("sub");
        var account = subject is null ? null : accounts.Find(subject);
        if (principal.Identity?.IsAuthenticated != true || account?.IsActive != true)
            context.Result = new UnauthorizedResult();
        else if (!principal.IsInRole(account.Role))
            context.Result = new ForbidResult();
    }
}
