using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ProductMangement.Api.Models;

[Table("product_mst")]
public sealed class ProductMst
{
    [Key]
    [Column("id")]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [MaxLength(50)]
    [Column("product_name")]
    public string ProductName { get; set; } = string.Empty;

    [MaxLength(50)]
    [Column("product_code")]
    public string? ProductCode { get; set; }

    [MaxLength(200)]
    [Column("description")]
    public string? Description { get; set; }

    [Column("category_id")]
    public int? CategoryId { get; set; }

    [ForeignKey(nameof(CategoryId))]
    public CategoryMst? Category { get; set; }

    [Column("sub_category_id")]
    public int? SubCategoryId { get; set; }

    [ForeignKey(nameof(SubCategoryId))]
    public SubCategoryMst? SubCategory { get; set; }

    [MaxLength(100)]
    [Column("brand_name")]
    public string? BrandName { get; set; }

    [MaxLength(20)]
    [Column("product_type")]
    public string? ProductType { get; set; }

    [Column("is_active")]
    public bool IsActive { get; set; } = true;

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

    public ICollection<ProductStock> ProductStocks { get; set; } = new List<ProductStock>();
}
