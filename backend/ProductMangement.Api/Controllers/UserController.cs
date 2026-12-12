using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProductMangement.Api.Contracts;
using ProductMangement.Api.IRepository;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public sealed class UserController(IUserRepositroy userRepository) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<UserResponseDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<UserResponseDto>>> GetAll(
        [FromQuery] bool? isActive = true,
        [FromQuery] bool includeAll = false,
        CancellationToken cancellationToken = default)
    {
        var actor = await GetCurrentActorAsync(cancellationToken);
        if (actor is null)
        {
            return Unauthorized(new { message = "Invalid authentication token." });
        }

        var statusFilter = includeAll ? null : isActive;

        if (actor.Role == RoleIds.ItAdmin)
        {
            return Ok(await userRepository.GetAllAsync(null, statusFilter, cancellationToken));
        }

        if (actor.TenantId == Guid.Empty)
        {
            return Ok(Array.Empty<UserResponseDto>());
        }

        return Ok(await userRepository.GetAllAsync(actor.TenantId, statusFilter, cancellationToken));
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<UserResponseDto>> GetById(
        int id,
        [FromQuery] bool? isActive = null,
        CancellationToken cancellationToken = default)
    {
        var actor = await GetCurrentActorAsync(cancellationToken);
        if (actor is null)
        {
            return Unauthorized(new { message = "Invalid authentication token." });
        }

        var user = await userRepository.GetByIdAsync(id, isActive, cancellationToken);
        if (user is null)
        {
            return NotFound(new { message = $"User with id {id} was not found." });
        }

        if (actor.Role != RoleIds.ItAdmin && (actor.TenantId == Guid.Empty || user.TenantId != actor.TenantId))
        {
            return Forbid();
        }

        return Ok(user);
    }

    [HttpPost]
    public async Task<ActionResult<UserResponseDto>> Create(
        [FromBody] CreateUserRequest request,
        CancellationToken cancellationToken)
    {
        var actor = await GetCurrentActorAsync(cancellationToken);
        if (actor is null)
        {
            return Unauthorized(new { message = "Invalid authentication token." });
        }

        if (actor.Role != RoleIds.ItAdmin && actor.Role != RoleIds.Admin)
        {
            return Forbid();
        }

        if (actor.Role == RoleIds.Admin && request.Role <= RoleIds.Admin)
        {
            return StatusCode(
                StatusCodes.Status403Forbidden,
                new { message = "Admin can only create user accounts (role greater than 2)." }
            );
        }

        if (await userRepository.UsernameExistsAsync(request.Username, null, cancellationToken))
        {
            return Conflict(new { message = "Username is already taken." });
        }

        if (!await userRepository.RoleExistsAsync(request.Role, cancellationToken))
        {
            return BadRequest(new { message = $"Role with id {request.Role} does not exist." });
        }

        var (resolvedTenantId, errorResult) = await ResolveTenantForCreateAsync(actor, request, cancellationToken);
        if (errorResult is not null)
        {
            return errorResult;
        }

        var created = await userRepository.CreateAsync(request, actor.Id, resolvedTenantId, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<UserResponseDto>> Update(
        int id,
        [FromBody] UpdateUserRequest request,
        CancellationToken cancellationToken)
    {
        var actor = await GetCurrentActorAsync(cancellationToken);
        if (actor is null)
        {
            return Unauthorized(new { message = "Invalid authentication token." });
        }

        var existing = await userRepository.GetByIdAsync(id, null, cancellationToken);
        if (existing is null)
        {
            return NotFound(new { message = $"User with id {id} was not found." });
        }

        if (actor.Role != RoleIds.ItAdmin)
        {
            if (actor.Role != RoleIds.Admin
                || actor.TenantId == Guid.Empty
                || existing.TenantId != actor.TenantId
                || existing.Role <= RoleIds.Admin)
            {
                return Forbid();
            }

            if (request.Role <= RoleIds.Admin)
            {
                return StatusCode(
                    StatusCodes.Status403Forbidden,
                    new { message = "Admin can only manage user accounts (role greater than 2)." }
                );
            }
        }

        if (await userRepository.UsernameExistsAsync(request.Username, id, cancellationToken))
        {
            return Conflict(new { message = "Username is already taken." });
        }

        if (!await userRepository.RoleExistsAsync(request.Role, cancellationToken))
        {
            return BadRequest(new { message = $"Role with id {request.Role} does not exist." });
        }

        var (resolvedTenantId, errorResult) = await ResolveTenantForUpdateAsync(actor, existing, request, cancellationToken);
        if (errorResult is not null)
        {
            return errorResult;
        }

        var updated = await userRepository.UpdateAsync(id, request, actor.Id, resolvedTenantId, cancellationToken);
        if (updated is null)
        {
            return NotFound(new { message = $"User with id {id} was not found." });
        }

        return Ok(updated);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var actor = await GetCurrentActorAsync(cancellationToken);
        if (actor is null)
        {
            return Unauthorized(new { message = "Invalid authentication token." });
        }

        var existing = await userRepository.GetByIdAsync(id, null, cancellationToken);
        if (existing is null)
        {
            return NotFound(new { message = $"User with id {id} was not found." });
        }

        if (actor.Role != RoleIds.ItAdmin)
        {
            if (actor.Role != RoleIds.Admin
                || actor.TenantId == Guid.Empty
                || existing.TenantId != actor.TenantId
                || existing.Role <= RoleIds.Admin)
            {
                return Forbid();
            }
        }

        var deactivated = await userRepository.DeleteAsync(id, actor.Id, cancellationToken);
        if (!deactivated)
        {
            return NotFound(new { message = $"User with id {id} was not found." });
        }

        return Ok(new { message = $"User with id {id} deactivated successfully." });
    }

    private async Task<(Guid TenantId, ActionResult? Error)> ResolveTenantForCreateAsync(
        UserMst actor,
        CreateUserRequest request,
        CancellationToken cancellationToken)
    {
        if (actor.Role == RoleIds.ItAdmin)
        {
            if (request.Role == RoleIds.ItAdmin)
            {
                return (Guid.Empty, null);
            }

            if (request.Role == RoleIds.Admin)
            {
                return (Guid.NewGuid(), null);
            }

            if (!request.TenantId.HasValue || request.TenantId.Value == Guid.Empty)
            {
                return (Guid.Empty, BadRequest(new { message = "TenantId is required when IT Admin creates a user account." }));
            }

            if (!await userRepository.TenantExistsAsync(request.TenantId.Value, cancellationToken))
            {
                return (Guid.Empty, BadRequest(new { message = $"Tenant with id {request.TenantId.Value} does not exist." }));
            }

            return (request.TenantId.Value, null);
        }

        if (actor.TenantId == Guid.Empty)
        {
            return (Guid.Empty, BadRequest(new { message = "Current admin account does not have a tenant_id assigned." }));
        }

        return (actor.TenantId, null);
    }

    private async Task<(Guid TenantId, ActionResult? Error)> ResolveTenantForUpdateAsync(
        UserMst actor,
        UserResponseDto existing,
        UpdateUserRequest request,
        CancellationToken cancellationToken)
    {
        if (actor.Role == RoleIds.ItAdmin)
        {
            if (request.Role == RoleIds.ItAdmin)
            {
                return (Guid.Empty, null);
            }

            if (request.Role == RoleIds.Admin)
            {
                var tenantId = existing.TenantId == Guid.Empty ? Guid.NewGuid() : existing.TenantId;
                return (tenantId, null);
            }

            var targetTenantId = request.TenantId.HasValue && request.TenantId.Value != Guid.Empty
                ? request.TenantId.Value
                : existing.TenantId;
            if (targetTenantId == Guid.Empty)
            {
                return (Guid.Empty, BadRequest(new { message = "TenantId is required for user accounts." }));
            }

            if (request.TenantId.HasValue
                && request.TenantId.Value != Guid.Empty
                && !await userRepository.TenantExistsAsync(request.TenantId.Value, cancellationToken))
            {
                return (Guid.Empty, BadRequest(new { message = $"Tenant with id {request.TenantId.Value} does not exist." }));
            }

            return (targetTenantId, null);
        }

        return (actor.TenantId, null);
    }

    private async Task<UserMst?> GetCurrentActorAsync(CancellationToken cancellationToken)
    {
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);

        if (!int.TryParse(claim, out var userId))
        {
            return null;
        }

        var actor = await userRepository.GetEntityByIdAsync(userId, cancellationToken);
        return actor is { IsActive: true } ? actor : null;
    }
}
