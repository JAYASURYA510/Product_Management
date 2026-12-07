using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Contracts;
using ProductMangement.Api.Data;

namespace ProductMangement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public sealed class UsersController(AppDbContext dbContext) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<UserListItemDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<IReadOnlyList<UserListItemDto>>> GetUsers(CancellationToken cancellationToken)
    {
        var users = await dbContext.UserMsts
            .AsNoTracking()
            .Include(u => u.RoleNavigation)
            .OrderBy(u => u.Username)
            .Select(u => new UserListItemDto(
                u.Id,
                u.Username,
                u.EmailId,
                u.RoleNavigation != null ? u.RoleNavigation.RoleName : u.Role.ToString(),
                u.CreatedDate))
            .ToListAsync(cancellationToken);

        return Ok(users);
    }
}
