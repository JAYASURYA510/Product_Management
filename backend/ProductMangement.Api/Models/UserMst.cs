using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ProductMangement.Api.Models;

[Table("user_mst")]
public sealed class UserMst
{
    [Key]
    [Column("id")]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(64)]
    [Column("username")]
    public string Username { get; set; } = string.Empty;

    [Required]
    [MaxLength(255)]
    [Column("password")]
    public string Password { get; set; } = string.Empty;

    [Required]
    [MaxLength(150)]
    [Column("fullname")]
    public string FullName { get; set; } = string.Empty;

    [MaxLength(20)]
    [Column("phone_no")]
    public string? PhoneNo { get; set; }

    [MaxLength(256)]
    [Column("emaild_id")]
    public string? EmailId { get; set; }

    [Required]
    [Column("role")]
    public int Role { get; set; }

    [ForeignKey(nameof(Role))]
    public RoleMst? RoleNavigation { get; set; }

    [Column("tenant_id")]
    public Guid TenantId { get; set; } = Guid.Empty;

    [Column("is_active")]
    public bool IsActive { get; set; } = true;

    [Column("created_by")]
    public int? CreatedBy { get; set; }

    [Column("created_date")]
    public DateTime CreatedDate { get; set; } = DateTime.UtcNow;

    [Column("updated_by")]
    public int? UpdatedBy { get; set; }

    [Column("updated_date")]
    public DateTime? UpdatedDate { get; set; }
}
