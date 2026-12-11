using ProductMangement.Api.Data.DTOs;

namespace ProductMangement.Api.IRepository
{
    public interface IMenuRepository
    {
        Task<List<RoleDto>> getallrole();
        Task<List<MenuDto>> getNavMenu(Guid tenantId, int roleId);
        Task<List<MenuTypesDto>> getMenuTypes();
    }
}
