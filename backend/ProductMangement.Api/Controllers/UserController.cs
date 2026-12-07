using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProductMangement.Api.Contracts;
using ProductMangement.Api.IRepository;

namespace ProductMangement.Api.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public sealed class UserController(IUserRepositroy userRepository) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<UserResponseDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<UserResponseDto>>> GetAll(CancellationToken cancellationToken)
    {
        var users = await userRepository.GetAllAsync(cancellationToken);
        return Ok(users);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<UserResponseDto>> GetById(int id, CancellationToken cancellationToken)
    {
        var user = await userRepository.GetByIdAsync(id, cancellationToken);
        if (user is null)
        {
            return NotFound(new { message = $"User with id {id} was not found." });
        }

        return Ok(user);
    }

    [HttpPost]
    public async Task<ActionResult<UserResponseDto>> Create(
        [FromBody] CreateUserRequest request,
        CancellationToken cancellationToken)
    {
        if (await userRepository.UsernameExistsAsync(request.Username, null, cancellationToken))
        {
            return Conflict(new { message = "Username is already taken." });
        }

        if (!await userRepository.RoleExistsAsync(request.Role, cancellationToken))
        {
            return BadRequest(new { message = $"Role with id {request.Role} does not exist." });
        }

        var actorUserId = GetCurrentUserId();
        var created = await userRepository.CreateAsync(request, actorUserId, cancellationToken);

        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<UserResponseDto>> Update(
        int id,
        [FromBody] UpdateUserRequest request,
        CancellationToken cancellationToken)
    {
        var existing = await userRepository.GetByIdAsync(id, cancellationToken);
        if (existing is null)
        {
            return NotFound(new { message = $"User with id {id} was not found." });
        }

        if (await userRepository.UsernameExistsAsync(request.Username, id, cancellationToken))
        {
            return Conflict(new { message = "Username is already taken." });
        }

        if (!await userRepository.RoleExistsAsync(request.Role, cancellationToken))
        {
            return BadRequest(new { message = $"Role with id {request.Role} does not exist." });
        }

        var actorUserId = GetCurrentUserId();
        var updated = await userRepository.UpdateAsync(id, request, actorUserId, cancellationToken);
        if (updated is null)
        {
            return NotFound(new { message = $"User with id {id} was not found." });
        }

        return Ok(updated);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var deleted = await userRepository.DeleteAsync(id, cancellationToken);
        if (!deleted)
        {
            return NotFound(new { message = $"User with id {id} was not found." });
        }

        return NoContent();
    }

    private int? GetCurrentUserId()
    {
        var claim = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);

        return int.TryParse(claim, out var userId) ? userId : null;
    }
}
