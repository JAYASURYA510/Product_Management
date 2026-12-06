namespace ProductMangement.Api.Contracts;

public sealed record UserListItemDto(
    Guid Id,
    string Username,
    string? Email,
    string Role,
    DateTime CreatedAtUtc
);
