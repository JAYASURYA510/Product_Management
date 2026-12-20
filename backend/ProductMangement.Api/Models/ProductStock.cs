using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace ProductMangement.Api.Models;

[Table("product_stock")]
public sealed class ProductStock
{
    [Key]
    [Column("id")]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [Column("product_id")]
    public int ProductId { get; set; }

    [ForeignKey(nameof(ProductId))]
    public ProductMst? Product { get; set; }

    [Precision(18, 3)]
    [Column("qty")]
    public decimal Qty { get; set; } = 0m;

    [MaxLength(20)]
    [Column("unit")]
    public string? Unit { get; set; }

    // [Precision(18, 2)]
    // [Column("price")]
    // public decimal Price { get; set; } = 0m;

    // [Precision(18, 2)]
    // [Column("total")]
    // public decimal Total { get; set; } = 0m;

    [MaxLength(250)]
    [Column("remarks")]
    public string? Remarks { get; set; }

    [Column("is_active")]
    public bool IsActive { get; set; } = true;

    [Column("created_by")]
    public int? CreatedBy { get; set; }

    [Column("created_date")]
    public DateTime? CreatedDate { get; set; } = DateTime.UtcNow;

    [Column("updated_by")]
    public int? UpdatedBy { get; set; }

    [Column("updated_date")]
    public DateTime? UpdatedDate { get; set; }
    
    [Column("tenant_id")]
    public Guid TenantId { get; set; } = Guid.Empty;

    [Precision(18, 3)]
    [Column("total_qty")]
    public decimal TotalQty { get; set; } = 0m;

    [Column("unit_type")]
    public string UnitType { get; set; } = string.Empty;
}
