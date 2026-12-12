using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ProductMangement.Api.Models;

[Table("company_mst")]
public sealed class CompanyMst
{
    [Key]
    [Column("id")]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(150)]
    [Column("company_name")]
    public string CompanyName { get; set; } = string.Empty;

    [MaxLength(20)]
    [Column("phone_no")]
    public string? PhoneNo { get; set; }

    [MaxLength(256)]
    [Column("email")]
    public string? Email { get; set; }

    [MaxLength(255)]
    [Column("address_line1")]
    public string? AddressLine1 { get; set; }

    [MaxLength(255)]
    [Column("address_line2")]
    public string? AddressLine2 { get; set; }

    [MaxLength(100)]
    [Column("city")]
    public string? City { get; set; }

    [MaxLength(100)]
    [Column("state")]
    public string? State { get; set; }

    [Column("created_by")]
    public int? CreatedBy { get; set; }

    [Column("created_date")]
    public DateTime? CreatedDate { get; set; }

    [Column("updated_by")]
    public int? UpdatedBy { get; set; }

    [Column("updated_date")]
    public DateTime? UpdatedDate { get; set; }

    [Column("tenant_id")]
    public Guid TenantId { get; set; } = Guid.Empty;
}
