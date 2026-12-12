using System.ComponentModel.DataAnnotations;

namespace ProductMangement.Api.Contracts;

public sealed record LoginRequest(
    [Required(ErrorMessage = "Username is required.")]
    [MinLength(3, ErrorMessage = "Username must be at least 3 characters.")]
    string Username,
    [Required(ErrorMessage = "Password is required.")]
    [MinLength(6, ErrorMessage = "Password must be at least 6 characters.")]
    string Password
);

public sealed record RegisterRequest(
    [Required(ErrorMessage = "Username is required.")]
    [MinLength(3, ErrorMessage = "Username must be at least 3 characters.")]
    [MaxLength(64)]
    string Username,
    [Required(ErrorMessage = "Password is required.")]
    [MinLength(6, ErrorMessage = "Password must be at least 6 characters.")]
    string Password,
    [EmailAddress(ErrorMessage = "E-mail address is invalid.")]
    [MaxLength(256)]
    string? Email = null,
    [MaxLength(150)]
    string? FullName = null,
    [MaxLength(20)]
    string? PhoneNo = null,
    Guid? TenantId = null
);

public sealed record UserProfileDto(
    int Id,
    string Username,
    string? Email,
    string Role,
    int RoleId,
    Guid TenantId,
    bool IsActive = true,
    string? FullName = null,
    string? PhoneNo = null
);

public sealed record AuthResponse(
    string AccessToken,
    string TokenType,
    DateTime ExpiresAtUtc,
    UserProfileDto User
);
