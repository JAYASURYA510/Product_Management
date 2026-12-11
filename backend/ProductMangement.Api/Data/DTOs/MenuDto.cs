using System.Text.Json.Serialization;

namespace ProductMangement.Api.Data.DTOs
{
    public class MenuDto
    {
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public int? Id { get; set; }

        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? MenuName { get; set; }

        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? Icon { get; set; }

        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? Route { get; set; }

        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public int? ParentId { get; set; }

        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? ParentName { get; set; }

        public int DisplayOrder { get; set; }
        public Guid? Tenant { get; set; }

        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public List<MenuDto>? Children { get; set; }
    }

    public class MenuTypesDto
    {
        public int Id { get; set; }
        public string MenuName { get; set; } = string.Empty;

        public string? Icon { get; set; }

        public string? Route { get; set; }
        public int? ParentId { get; set; }
        public string? ParentName { get; set; }

        public int DisplayOrder { get; set; }

        public bool IsActive { get; set; }
    }

    public class RoleDto
    {
        public int Id { get; set; }
        public string RoleName { get; set; } = string.Empty;
    }

    public class saveMenuDto
    {
        public int RoleId { get; set; }
        public List<int> MenuIds { get; set; } = new();
        public Guid? TenantId { get; set; }
    }
}
