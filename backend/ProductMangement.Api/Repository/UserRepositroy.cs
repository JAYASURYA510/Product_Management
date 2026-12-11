using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Contracts;
using ProductMangement.Api.Data;
using ProductMangement.Api.IRepository;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Repository;

public sealed class UserRepositroy(AppDbContext dbContext) : IUserRepositroy
{
    public async Task<IReadOnlyList<UserResponseDto>> GetAllAsync(
        Guid? tenantId = null,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.UserMsts
            .AsNoTracking()
            .Include(u => u.RoleNavigation)
            .AsQueryable();

        if (tenantId.HasValue)
        {
            query = query.Where(u => u.TenantId == tenantId.Value);
        }

        return await query
            .OrderBy(u => u.Id)
            .Select(u => MapToResponseDto(u))
            .ToListAsync(cancellationToken);
    }

    public async Task<UserResponseDto?> GetByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        return await dbContext.UserMsts
            .AsNoTracking()
            .Include(u => u.RoleNavigation)
            .Where(u => u.Id == id)
            .Select(u => MapToResponseDto(u))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public Task<UserMst?> GetEntityByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        return dbContext.UserMsts
            .AsNoTracking()
            .Include(u => u.RoleNavigation)
            .FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
    }

    public Task<UserMst?> GetByUsernameAsync(string username, CancellationToken cancellationToken = default)
    {
        var normalized = NormalizeUsername(username);
        return dbContext.UserMsts
            .Include(u => u.RoleNavigation)
            .FirstOrDefaultAsync(u => u.Username.ToLower() == normalized, cancellationToken);
    }

    public async Task<UserMst?> ValidateCredentialsAsync(
        string username,
        string password,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrEmpty(password))
        {
            return null;
        }

        var user = await GetByUsernameAsync(username, cancellationToken);
        if (user is null)
        {
            return null;
        }

        var isValid = BCrypt.Net.BCrypt.Verify(password, user.Password);
        return isValid ? user : null;
    }

    public Task<bool> UsernameExistsAsync(
        string username,
        int? excludeUserId = null,
        CancellationToken cancellationToken = default)
    {
        var normalized = NormalizeUsername(username);
        return dbContext.UserMsts.AnyAsync(
            u => u.Username.ToLower() == normalized && (!excludeUserId.HasValue || u.Id != excludeUserId.Value),
            cancellationToken
        );
    }

    public Task<bool> RoleExistsAsync(int roleId, CancellationToken cancellationToken = default)
    {
        return dbContext.Roles.AnyAsync(r => r.Id == roleId, cancellationToken);
    }

    public async Task<int?> GetRoleIdByNameAsync(string roleName, CancellationToken cancellationToken = default)
    {
        var normalized = roleName.Trim().ToLowerInvariant();
        return await dbContext.Roles
            .Where(r => r.RoleName.ToLower() == normalized)
            .Select(r => (int?)r.Id)
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<bool> TenantExistsAsync(Guid tenantId, CancellationToken cancellationToken = default)
    {
        if (tenantId == Guid.Empty)
        {
            return false;
        }

        return await dbContext.UserMsts.AnyAsync(u => u.TenantId == tenantId, cancellationToken);
    }

    public async Task<UserResponseDto> CreateAsync(
        CreateUserRequest request,
        int? actorUserId = null,
        Guid? resolvedTenantId = null,
        CancellationToken cancellationToken = default)
    {
        var user = new UserMst
        {
            Username = request.Username.Trim(),
            Password = BCrypt.Net.BCrypt.HashPassword(request.Password),
            FullName = request.FullName.Trim(),
            PhoneNo = NormalizeOptional(request.PhoneNo),
            EmailId = NormalizeOptional(request.EmailId),
            Role = request.Role,
            TenantId = resolvedTenantId ?? Guid.Empty,
            CreatedBy = request.CreatedBy ?? actorUserId,
            CreatedDate = DateTime.UtcNow,
        };

        dbContext.UserMsts.Add(user);
        await dbContext.SaveChangesAsync(cancellationToken);

        return (await GetByIdAsync(user.Id, cancellationToken))!;
    }

    public async Task<UserResponseDto?> UpdateAsync(
        int id,
        UpdateUserRequest request,
        int? actorUserId = null,
        Guid? resolvedTenantId = null,
        CancellationToken cancellationToken = default)
    {
        var user = await dbContext.UserMsts
            .FirstOrDefaultAsync(u => u.Id == id, cancellationToken);

        if (user is null)
        {
            return null;
        }

        user.Username = request.Username.Trim();
        user.FullName = request.FullName.Trim();
        user.PhoneNo = NormalizeOptional(request.PhoneNo);
        user.EmailId = NormalizeOptional(request.EmailId);
        user.Role = request.Role;
        user.TenantId = resolvedTenantId ?? Guid.Empty;
        user.UpdatedBy = request.UpdatedBy ?? actorUserId;
        user.UpdatedDate = DateTime.UtcNow;

        if (!string.IsNullOrWhiteSpace(request.Password))
        {
            user.Password = BCrypt.Net.BCrypt.HashPassword(request.Password);
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        return await GetByIdAsync(user.Id, cancellationToken);
    }

    public async Task<bool> DeleteAsync(int id, CancellationToken cancellationToken = default)
    {
        var user = await dbContext.UserMsts
            .FirstOrDefaultAsync(u => u.Id == id, cancellationToken);

        if (user is null)
        {
            return false;
        }

        dbContext.UserMsts.Remove(user);
        await dbContext.SaveChangesAsync(cancellationToken);
        return true;
    }

    private static UserResponseDto MapToResponseDto(UserMst user) =>
        new(
            Id: user.Id,
            Username: user.Username,
            FullName: user.FullName,
            PhoneNo: user.PhoneNo,
            EmailId: user.EmailId,
            Role: user.Role,
            RoleName: user.RoleNavigation?.RoleName,
            TenantId: user.TenantId,
            CreatedBy: user.CreatedBy,
            CreatedDate: user.CreatedDate,
            UpdatedBy: user.UpdatedBy,
            UpdatedDate: user.UpdatedDate
        );

    private static string NormalizeUsername(string username) => username.Trim().ToLowerInvariant();

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
