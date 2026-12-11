using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Contracts;
using ProductMangement.Api.Data;
using ProductMangement.Api.Models;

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
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (!int.TryParse(userIdClaim, out var userId))
        {
            return Unauthorized(new { message = "Invalid authentication token." });
        }

        var actor = await dbContext.UserMsts
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        if (actor is null)
        {
            return Unauthorized(new { message = "User account was not found." });
        }

        var query = dbContext.UserMsts
            .AsNoTracking()
            .Include(u => u.RoleNavigation)
            .AsQueryable();

        if (actor.Role != RoleIds.ItAdmin)
        {
            if (actor.TenantId == Guid.Empty)
            {
                return Ok(Array.Empty<UserListItemDto>());
            }

            query = query.Where(u => u.TenantId == actor.TenantId);
        }

        var users = await query
            .OrderBy(u => u.Username)
            .Select(u => new UserListItemDto(
                u.Id,
                u.Username,
                u.EmailId,
                u.RoleNavigation != null ? u.RoleNavigation.RoleName : u.Role.ToString(),
                u.CreatedDate,
                u.TenantId))
            .ToListAsync(cancellationToken);

        return Ok(users);
    }
}
