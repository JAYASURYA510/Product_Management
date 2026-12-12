using ProductMangement.Api.Contracts;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.IRepository;

public interface IUserRepositroy
{
    Task<IReadOnlyList<UserResponseDto>> GetAllAsync(Guid? tenantId = null, bool? isActive = true, CancellationToken cancellationToken = default);
    Task<UserResponseDto?> GetByIdAsync(int id, bool? isActive = null, CancellationToken cancellationToken = default);
    Task<UserMst?> GetEntityByIdAsync(int id, CancellationToken cancellationToken = default);
    Task<UserMst?> GetByUsernameAsync(string username, CancellationToken cancellationToken = default);
    Task<UserMst?> ValidateCredentialsAsync(string username, string password, CancellationToken cancellationToken = default);
    Task<bool> UsernameExistsAsync(string username, int? excludeUserId = null, CancellationToken cancellationToken = default);
    Task<bool> RoleExistsAsync(int roleId, CancellationToken cancellationToken = default);
    Task<int?> GetRoleIdByNameAsync(string roleName, CancellationToken cancellationToken = default);
    Task<bool> TenantExistsAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<UserResponseDto> CreateAsync(CreateUserRequest request, int? actorUserId = null, Guid? resolvedTenantId = null, CancellationToken cancellationToken = default);
    Task<UserResponseDto?> UpdateAsync(int id, UpdateUserRequest request, int? actorUserId = null, Guid? resolvedTenantId = null, CancellationToken cancellationToken = default);
    Task<bool> DeleteAsync(int id, int? updatedBy = null, CancellationToken cancellationToken = default);
}
