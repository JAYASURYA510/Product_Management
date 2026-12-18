using AutoMapper;
using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Data;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.IRepository;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Repository
{
    public class MenuRepository : IMenuRepository
    {
        private readonly AppDbContext context;
        private readonly IMapper mapper;

        public MenuRepository(AppDbContext context, IMapper mapper)
        {
            this.context = context;
            this.mapper = mapper;
        }

        public async Task<List<RoleDto>> getallrole()
        {
            var roleData = await context.RoleMsts.AsNoTracking().ToListAsync();

            return roleData.Select(data => new RoleDto
            {
                Id = data.Id,
                RoleName = data.RoleName
            }).ToList();
        }

        public async Task<List<MenuTypesDto>> getMenuTypes()
        {
            try
            {
                var menuData = await context.MenuMsts.AsNoTracking().ToListAsync();
                return mapper.Map<List<MenuTypesDto>>(menuData);
            }
            catch (Exception ex)
            {
                throw;
            }
        }

        public async Task<List<MenuDto>> getNavMenu(Guid tenantId, int roleId)
        {
            List<MenuMst> menus;

            if (roleId == 1 || roleId == 2) // Admin or Super Admin
            {
                menus = await context.MenuMsts
                    .AsNoTracking()
                    .Where(m => m.IsActive)
                    .OrderBy(m => m.DisplayOrder)
                    .ThenBy(m => m.Id)
                    .ToListAsync();
            }
            else
            {
                var roleMenuStrings = await context.RoleMenus
                    .AsNoTracking()
                    .Where(rm => rm.RoleId == roleId && rm.TenantId == tenantId)
                    .Select(rm => rm.MenuId)
                    .ToListAsync();

                var assignedMenuIds = ParseMenuIds(roleMenuStrings);
                if (assignedMenuIds.Count == 0)
                {
                    return new List<MenuDto>();
                }

                menus = await context.MenuMsts
                    .AsNoTracking()
                    .Where(m => m.IsActive && assignedMenuIds.Contains(m.Id))
                    .OrderBy(m => m.DisplayOrder)
                    .ThenBy(m => m.Id)
                    .ToListAsync();
            }

            if (menus.Count == 0)
            {
                return new List<MenuDto>();
            }

            return BuildNavMenuTree(menus);
        }

        private static List<int> ParseMenuIds(IEnumerable<string> roleMenuStrings)
        {
            return roleMenuStrings
                .Where(raw => !string.IsNullOrWhiteSpace(raw))
                .SelectMany(raw => raw.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
                .Select(token => int.TryParse(token, out var id) ? (int?)id : null)
                .Where(id => id.HasValue)
                .Select(id => id!.Value)
                .Distinct()
                .ToList();
        }

        private static List<MenuDto> BuildNavMenuTree(List<MenuMst> menus)
        {
            static bool HasParent(MenuMst menu) => menu.ParentId.HasValue && menu.ParentId.Value > 0;

            var childMenus = menus.Where(HasParent).ToList();
            var topLevelMenus = menus.Where(m => !HasParent(m)).ToList();
            var topLevelById = topLevelMenus.ToDictionary(m => m.Id);

            var matchedParentRowIds = new HashSet<int>();
            var result = new List<MenuDto>();

            foreach (var group in childMenus.GroupBy(m => m.ParentId!.Value))
            {
                var parentId = group.Key;
                var children = group
                    .OrderBy(c => c.DisplayOrder)
                    .ThenBy(c => c.Id)
                    .Select(MapMenuDetails)
                    .ToList();

                var groupParentName = group
                    .Select(c => c.ParentName)
                    .FirstOrDefault(name => !string.IsNullOrWhiteSpace(name))
                    ?.Trim();

                MenuMst? parentRow = null;
                if (topLevelById.TryGetValue(parentId, out var candidateParent)
                    && IsMatchingParentContainer(candidateParent, groupParentName))
                {
                    parentRow = candidateParent;
                    matchedParentRowIds.Add(candidateParent.Id);
                }

                result.Add(new MenuDto
                {
                    Id = parentRow?.Id,
                    Icon = parentRow?.Icon,
                    Route = parentRow?.Route,
                    ParentId = parentId,
                    ParentName = groupParentName ?? parentRow?.MenuName,
                    DisplayOrder = parentRow?.DisplayOrder ?? children.Min(c => c.DisplayOrder),
                    Children = children
                });
            }

            foreach (var menu in topLevelMenus.Where(m => !matchedParentRowIds.Contains(m.Id)))
            {
                result.Add(MapMenuDetails(menu));
            }

            return result
                .OrderBy(m => m.DisplayOrder)
                .ThenBy(m => m.Id ?? m.ParentId ?? int.MaxValue)
                .ToList();
        }

        private static bool IsMatchingParentContainer(MenuMst candidate, string? groupParentName)
        {
            // A standalone navigable page can share an id with another group's parent_id;
            // only treat a top-level row as a group header when it has no route and matches the group name.
            if (!string.IsNullOrWhiteSpace(candidate.Route))
            {
                return false;
            }

            return string.IsNullOrEmpty(groupParentName)
                || string.Equals(candidate.MenuName.Trim(), groupParentName, StringComparison.OrdinalIgnoreCase);
        }

        private static MenuDto MapMenuDetails(MenuMst menu)
        {
            return new MenuDto
            {
                Id = menu.Id,
                MenuName = menu.MenuName,
                Icon = menu.Icon,
                Route = menu.Route,
                ParentId = menu.ParentId is > 0 ? menu.ParentId : null,
                ParentName = string.IsNullOrWhiteSpace(menu.ParentName) ? null : menu.ParentName,
                DisplayOrder = menu.DisplayOrder
            };
        }
    }
}
