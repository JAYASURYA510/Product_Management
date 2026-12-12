using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace ProductMangement.Api.Models;

[Table("sub_category_mst")]
public sealed class SubCategoryMst
{
    [Key]
    [Column("id")]
    [DatabaseGenerated(DatabaseGeneratedOption.Identity)]
    public int Id { get; set; }

    [Required]
    [Column("category_id")]
    public int CategoryId { get; set; }

    [ForeignKey(nameof(CategoryId))]
    public CategoryMst? Category { get; set; }

    [MaxLength(30)]
    [Column("sub_category_code")]
    public string? SubCategoryCode { get; set; }

    [Required]
    [MaxLength(100)]
    [Column("sub_category_name")]
    public string SubCategoryName { get; set; } = string.Empty;

    [MaxLength(255)]
    [Column("description")]
    public string? Description { get; set; }

    [Column("display_order")]
    public int DisplayOrder { get; set; } = 0;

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

    [Column("tenant_id")]
    public Guid TenantId { get; set; } = Guid.Empty;

    public ICollection<ProductMst> Products { get; set; } = new List<ProductMst>();
}
