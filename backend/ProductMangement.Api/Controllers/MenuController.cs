using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Data;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.IRepository;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class MenuController : ControllerBase
    {
        private readonly IMenuRepository menuRepository;
        private readonly AppDbContext context;

        public MenuController(IMenuRepository menuRepository, AppDbContext context)
        {
            this.menuRepository = menuRepository;
            this.context = context;
        }

        [HttpGet("GetAllRoles")]
        public async Task<IActionResult> GetAllRoles()
        {
            var roles = await menuRepository.getallrole();
            return Ok(roles);
        }

        [HttpGet("getAllMenu")]
        public async Task<IActionResult> getMenu()
        {
            var result = await menuRepository.getMenuTypes();

            return Ok(result);
        }

        [HttpGet("GetMenuByRoleId/{tenantId}/{roleId}")]
        public async Task<IActionResult> getMenu(Guid tenantId, int roleId)
        {
            var menus = await menuRepository.getNavMenu(tenantId, roleId);
            return Ok(menus);
        }

        [HttpPost("SaveMenu/{tenantId}")]
        public async Task<IActionResult> saveMenu(Guid tenantId, saveMenuDto menu)
        {
            var existingRecords = await context.RoleMenus.Where(x => x.RoleId == menu.RoleId && x.TenantId == tenantId).ToListAsync();

            context.RoleMenus.RemoveRange(existingRecords);

            var roleMenu = new RoleMenu
            {
                RoleId = menu.RoleId,
                MenuId = string.Join(",", menu.MenuIds),
                TenantId = tenantId,
            };

            context.RoleMenus.AddRange(roleMenu);
            await context.SaveChangesAsync();

            return Ok(new
            {
                Message = "Role menus saved successfully."
            });
        }
    }
}
