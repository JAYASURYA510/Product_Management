using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Contracts;
using ProductMangement.Api.Data;
using ProductMangement.Api.Models;
using ProductMangement.Api.Services;

namespace ProductMangement.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class AuthController(
    AppDbContext dbContext,
    IPasswordHasher<AppUser> passwordHasher,
    IJwtTokenService jwtTokenService) : ControllerBase
{
    [HttpPost("login")]
    [AllowAnonymous]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken cancellationToken)
    {
        var normalizedUsername = request.Username.Trim().ToUpperInvariant();
        var user = await dbContext.Users
            .FirstOrDefaultAsync(u => u.UsernameNormalized == normalizedUsername, cancellationToken);

        if (user is null)
        {
            return Unauthorized(new { message = "Invalid username or password." });
        }

        var verifyResult = passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);
        if (verifyResult == PasswordVerificationResult.Failed)
        {
            return Unauthorized(new { message = "Invalid username or password." });
        }

        if (verifyResult == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = passwordHasher.HashPassword(user, request.Password);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        return Ok(BuildAuthResponse(user));
    }

    [HttpPost("register")]
    [AllowAnonymous]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken cancellationToken)
    {
        var trimmedUsername = request.Username.Trim();
        var normalizedUsername = trimmedUsername.ToUpperInvariant();

        var exists = await dbContext.Users
            .AnyAsync(u => u.UsernameNormalized == normalizedUsername, cancellationToken);

        if (exists)
        {
            return Conflict(new { message = "Username is already taken." });
        }

        var user = new AppUser
        {
            Username = trimmedUsername,
            UsernameNormalized = normalizedUsername,
            Email = string.IsNullOrWhiteSpace(request.Email) ? null : request.Email.Trim(),
            Role = "User",
        };
        user.PasswordHash = passwordHasher.HashPassword(user, request.Password);

        dbContext.Users.Add(user);
        await dbContext.SaveChangesAsync(cancellationToken);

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
        if (!Guid.TryParse(userIdClaim, out var userId))
        {
            return Unauthorized(new { message = "Invalid authentication token." });
        }

        var user = await dbContext.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);

        if (user is null)
        {
            return Unauthorized(new { message = "User account was not found." });
        }

        return Ok(new UserProfileDto(user.Id, user.Username, user.Email, user.Role));
    }

    private AuthResponse BuildAuthResponse(AppUser user)
    {
        var (token, expiresAtUtc) = jwtTokenService.GenerateAccessToken(user);
        return new AuthResponse(
            AccessToken: token,
            TokenType: "Bearer",
            ExpiresAtUtc: expiresAtUtc,
            User: new UserProfileDto(user.Id, user.Username, user.Email, user.Role)
        );
    }
}
