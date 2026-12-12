using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProductMangement.Api.Contracts;
using ProductMangement.Api.IRepository;
using ProductMangement.Api.Models;
using ProductMangement.Api.Services;

namespace ProductMangement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class AuthController(
    IUserRepositroy userRepository,
    IJwtTokenService jwtTokenService) : ControllerBase
{
    [HttpPost("login")]
    [AllowAnonymous]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken cancellationToken)
    {
        var user = await userRepository.GetByUsernameAsync(request.Username, cancellationToken);
        if (user is null || string.IsNullOrEmpty(request.Password) || !BCrypt.Net.BCrypt.Verify(request.Password, user.Password))
        {
            return Unauthorized(new { message = "Invalid username or password." });
        }

        if (!user.IsActive)
        {
            return Unauthorized(new { message = "User account is inactive. Please contact administrator." });
        }

        return Ok(BuildAuthResponse(user));
    }

    [HttpPost("register")]
    [AllowAnonymous]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken cancellationToken)
    {
        if (await userRepository.UsernameExistsAsync(request.Username, null, cancellationToken))
        {
            return Conflict(new { message = "Username is already taken." });
        }

        var defaultRoleId = await userRepository.GetRoleIdByNameAsync("User", cancellationToken) ?? RoleIds.User;
        var createRequest = new CreateUserRequest(
            Username: request.Username.Trim(),
            Password: request.Password,
            FullName: string.IsNullOrWhiteSpace(request.FullName)
                ? request.Username.Trim()
                : request.FullName.Trim(),
            PhoneNo: request.PhoneNo,
            EmailId: request.Email,
            Role: defaultRoleId,
            TenantId: request.TenantId
        );

        var created = await userRepository.CreateAsync(createRequest, null, request.TenantId, cancellationToken);
        var user = await userRepository.GetEntityByIdAsync(created.Id, cancellationToken);
        if (user is null)
        {
            return StatusCode(StatusCodes.Status500InternalServerError, new { message = "Unable to load created user." });
        }

        var response = BuildAuthResponse(user);
        return CreatedAtAction(nameof(GetCurrentUser), response);
    }

    [HttpGet("me")]
    [Authorize]
    [ProducesResponseType<UserProfileDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetCurrentUser(CancellationToken cancellationToken)
    {
        var userIdClaim =
            User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (!int.TryParse(userIdClaim, out var userId))
        {
            return Unauthorized(new { message = "Invalid authentication token." });
        }

        var user = await userRepository.GetByIdAsync(userId, null, cancellationToken);
        if (user is null || !user.IsActive)
        {
            return Unauthorized(new { message = "User account was not found or is inactive." });
        }

        return Ok(new UserProfileDto(
            Id: user.Id,
            Username: user.Username,
            Email: user.EmailId,
            Role: user.RoleName ?? user.Role.ToString(),
            RoleId: user.Role,
            TenantId: user.TenantId,
            IsActive: user.IsActive,
            FullName: user.FullName,
            PhoneNo: user.PhoneNo
        ));
    }

    private AuthResponse BuildAuthResponse(UserMst user)
    {
        var (token, expiresAtUtc) = jwtTokenService.GenerateAccessToken(user);
        var roleName = user.RoleNavigation?.RoleName ?? user.Role.ToString();

        return new AuthResponse(
            AccessToken: token,
            TokenType: "Bearer",
            ExpiresAtUtc: expiresAtUtc,
            User: new UserProfileDto(
                Id: user.Id,
                Username: user.Username,
                Email: user.EmailId,
                Role: roleName,
                RoleId: user.Role,
                TenantId: user.TenantId,
                IsActive: user.IsActive,
                FullName: user.FullName,
                PhoneNo: user.PhoneNo
            )
        );
    }
}
