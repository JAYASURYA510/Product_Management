using System.ComponentModel.DataAnnotations;

namespace ProductMangement.Api.Data.DTOs
{
    public class CategoryDto
    {
        public int Id { get; set; }
        public Guid TenantId { get; set; }
        public string CategoryName { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; }
        public int? CreatedBy { get; set; }
        public DateTime CreatedDate { get; set; }
        public int? UpdatedBy { get; set; }
        public DateTime? UpdatedDate { get; set; }
    }

    public class CreateCategoryDto
    {
        [Required(ErrorMessage = "Category name is required.")]
        [MaxLength(100)]
        public string CategoryName { get; set; } = string.Empty;

        [MaxLength(255)]
        public string? Description { get; set; }

        public int DisplayOrder { get; set; } = 0;

        public bool IsActive { get; set; } = true;

        public int? CreatedBy { get; set; }
    }

    public class UpdateCategoryDto
    {
        [Required(ErrorMessage = "Category name is required.")]
        [MaxLength(100)]
        public string CategoryName { get; set; } = string.Empty;

        [MaxLength(255)]
        public string? Description { get; set; }

        public int DisplayOrder { get; set; } = 0;

        public bool IsActive { get; set; } = true;

        public int? UpdatedBy { get; set; }
    }

    public class SubCategoryDto
    {
        public int Id { get; set; }
        public Guid TenantId { get; set; }
        public int CategoryId { get; set; }
        public string? CategoryName { get; set; }
        public string? SubCategoryCode { get; set; }
        public string SubCategoryName { get; set; } = string.Empty;
        public string? Description { get; set; }
        public int DisplayOrder { get; set; }
        public bool IsActive { get; set; }
        public int? CreatedBy { get; set; }
        public DateTime CreatedDate { get; set; }
        public int? UpdatedBy { get; set; }
        public DateTime? UpdatedDate { get; set; }
    }

    public class CreateSubCategoryDto
    {
        [Range(1, int.MaxValue, ErrorMessage = "A valid Category id is required.")]
        public int CategoryId { get; set; }

        [MaxLength(30)]
        public string? SubCategoryCode { get; set; }

        [Required(ErrorMessage = "Sub-category name is required.")]
        [MaxLength(100)]
        public string SubCategoryName { get; set; } = string.Empty;

        [MaxLength(255)]
        public string? Description { get; set; }

        public int DisplayOrder { get; set; } = 0;

        public bool IsActive { get; set; } = true;

        public int? CreatedBy { get; set; }
    }

    public class UpdateSubCategoryDto
    {
        [Range(1, int.MaxValue, ErrorMessage = "A valid Category id is required.")]
        public int CategoryId { get; set; }

        [MaxLength(30)]
        public string? SubCategoryCode { get; set; }

        [Required(ErrorMessage = "Sub-category name is required.")]
        [MaxLength(100)]
        public string SubCategoryName { get; set; } = string.Empty;

        [MaxLength(255)]
        public string? Description { get; set; }

        public int DisplayOrder { get; set; } = 0;

        public bool IsActive { get; set; } = true;

        public int? UpdatedBy { get; set; }
    }

    public class ProductDto
    {
        public int Id { get; set; }
        public Guid TenantId { get; set; }
        public string ProductName { get; set; } = string.Empty;
        public string? ProductCode { get; set; }
        public string? Description { get; set; }
        public int? CategoryId { get; set; }
        public string? CategoryName { get; set; }
        public int? SubCategoryId { get; set; }
        public string? SubCategoryName { get; set; }
        public string? BrandName { get; set; }
        public string? ProductType { get; set; }
        public bool IsActive { get; set; }
        public int? CreatedBy { get; set; }
        public DateTime? CreatedDate { get; set; }
        public int? UpdatedBy { get; set; }
        public DateTime? UpdatedDate { get; set; }
    }

    public class CreateProductDto
    {
        [Required(ErrorMessage = "Product name is required.")]
        [MaxLength(50)]
        public string ProductName { get; set; } = string.Empty;

        [MaxLength(50)]
        public string? ProductCode { get; set; }

        [MaxLength(200)]
        public string? Description { get; set; }

        public int? CategoryId { get; set; }

        public int? SubCategoryId { get; set; }

        [MaxLength(100)]
        public string? BrandName { get; set; }

        [MaxLength(20)]
        public string? ProductType { get; set; }

        public bool IsActive { get; set; } = true;

        public int? CreatedBy { get; set; }
    }

    public class UpdateProductDto
    {
        [Required(ErrorMessage = "Product name is required.")]
        [MaxLength(50)]
        public string ProductName { get; set; } = string.Empty;

        [MaxLength(50)]
        public string? ProductCode { get; set; }

        [MaxLength(200)]
        public string? Description { get; set; }

        public int? CategoryId { get; set; }

        public int? SubCategoryId { get; set; }

        [MaxLength(100)]
        public string? BrandName { get; set; }

        [MaxLength(20)]
        public string? ProductType { get; set; }

        public bool IsActive { get; set; } = true;

        public int? UpdatedBy { get; set; }
    }

    public class ProductStockDto
    {
        public int Id { get; set; }
        public Guid TenantId { get; set; }
        public int ProductId { get; set; }
        public string? ProductName { get; set; }
        public string? ProductCode { get; set; }
        public decimal Qty { get; set; }
        public string? Unit { get; set; }
        public decimal Price { get; set; }
        public decimal Total { get; set; }
        public string? Remarks { get; set; }
        public bool IsActive { get; set; }
        public int? CreatedBy { get; set; }
        public DateTime? CreatedDate { get; set; }
        public int? UpdatedBy { get; set; }
        public DateTime? UpdatedDate { get; set; }
    }

    public class CreateProductStockDto
    {
        [Range(1, int.MaxValue, ErrorMessage = "A valid Product id is required.")]
        public int ProductId { get; set; }

        [Range(0, double.MaxValue, ErrorMessage = "Quantity must be zero or greater.")]
        public decimal Qty { get; set; }

        [MaxLength(20)]
        public string? Unit { get; set; }

        [Range(0, double.MaxValue, ErrorMessage = "Price must be zero or greater.")]
        public decimal Price { get; set; }

        [Range(0, double.MaxValue, ErrorMessage = "Total must be zero or greater.")]
        public decimal? Total { get; set; }

        [MaxLength(250)]
        public string? Remarks { get; set; }

        public bool IsActive { get; set; } = true;

        public int? CreatedBy { get; set; }
    }

    public class UpdateProductStockDto
    {
        [Range(1, int.MaxValue, ErrorMessage = "A valid Product id is required.")]
        public int ProductId { get; set; }

        [Range(0, double.MaxValue, ErrorMessage = "Quantity must be zero or greater.")]
        public decimal Qty { get; set; }

        [MaxLength(20)]
        public string? Unit { get; set; }

        [Range(0, double.MaxValue, ErrorMessage = "Price must be zero or greater.")]
        public decimal Price { get; set; }

        [Range(0, double.MaxValue, ErrorMessage = "Total must be zero or greater.")]
        public decimal? Total { get; set; }

        [MaxLength(250)]
        public string? Remarks { get; set; }

        public bool IsActive { get; set; } = true;

        public int? UpdatedBy { get; set; }
    }
}
