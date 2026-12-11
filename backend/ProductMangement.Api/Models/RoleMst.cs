using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ProductMangement.Api.Models;

public static class RoleIds
{
    public const int ItAdmin = 1;
    public const int Admin = 2;
    public const int User = 3;
}

[Table("role_mst")]
public sealed class RoleMst
{
    [Key]
    [Column("id")]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(50)]
    [Column("role_name")]
    public string RoleName { get; set; } = string.Empty;

    public ICollection<UserMst> Users { get; set; } = new List<UserMst>();
}
