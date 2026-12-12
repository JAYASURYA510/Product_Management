using System.ComponentModel.DataAnnotations;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Contracts;

public sealed record UserListItemDto(
    int Id,
    string Username,
    string? Email,
    string Role,
    DateTime CreatedAtUtc,
    Guid TenantId,
    bool IsActive = true
);

public sealed record UserResponseDto(
    int Id,
    string Username,
    string FullName,
    string? PhoneNo,
    string? EmailId,
    int Role,
    string? RoleName,
    Guid TenantId,
    bool IsActive,
    int? CreatedBy,
    DateTime CreatedDate,
    int? UpdatedBy,
    DateTime? UpdatedDate
);

public sealed record CreateUserRequest(
    [Required(ErrorMessage = "Username is required.")]
    [MinLength(3, ErrorMessage = "Username must be at least 3 characters.")]
    [MaxLength(64)]
    string Username,
    [Required(ErrorMessage = "Password is required.")]
    [MinLength(6, ErrorMessage = "Password must be at least 6 characters.")]
    [MaxLength(100)]
    string Password,
    [Required(ErrorMessage = "Full name is required.")]
    [MaxLength(150)]
    string FullName,
    [MaxLength(20)]
    string? PhoneNo = null,
    [EmailAddress(ErrorMessage = "E-mail address is invalid.")]
    [MaxLength(256)]
    string? EmailId = null,
    [Range(1, int.MaxValue, ErrorMessage = "A valid Role id is required.")]
    int Role = RoleIds.User,
    Guid? TenantId = null,
    bool IsActive = true,
    int? CreatedBy = null
);

public sealed record UpdateUserRequest(
    [Required(ErrorMessage = "Username is required.")]
    [MinLength(3, ErrorMessage = "Username must be at least 3 characters.")]
    [MaxLength(64)]
    string Username,
    [Required(ErrorMessage = "Full name is required.")]
    [MaxLength(150)]
    string FullName,
    [MinLength(6, ErrorMessage = "Password must be at least 6 characters.")]
    [MaxLength(100)]
    string? Password = null,
    [MaxLength(20)]
    string? PhoneNo = null,
    [EmailAddress(ErrorMessage = "E-mail address is invalid.")]
    [MaxLength(256)]
    string? EmailId = null,
    [Range(1, int.MaxValue, ErrorMessage = "A valid Role id is required.")]
    int Role = RoleIds.User,
    Guid? TenantId = null,
    bool IsActive = true,
    int? UpdatedBy = null
);
