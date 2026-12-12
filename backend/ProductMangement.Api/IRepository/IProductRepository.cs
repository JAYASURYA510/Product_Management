using ProductMangement.Api.Data.DTOs;

namespace ProductMangement.Api.IRepository
{
    public interface IProductRepository
    {
        // Category CRUD
        Task<IReadOnlyList<CategoryDto>> GetCategoriesAsync(Guid tenantId, bool? isActive = true, CancellationToken cancellationToken = default);
        Task<CategoryDto?> GetCategoryByIdAsync(Guid tenantId, int id, bool? isActive = null, CancellationToken cancellationToken = default);
        Task<bool> CategoryExistsAsync(Guid tenantId, int id, bool? isActive = null, CancellationToken cancellationToken = default);
        Task<bool> CategoryNameExistsAsync(Guid tenantId, string categoryName, int? excludeId = null, CancellationToken cancellationToken = default);
        Task<CategoryDto> CreateCategoryAsync(Guid tenantId, CreateCategoryDto request, CancellationToken cancellationToken = default);
        Task<CategoryDto?> UpdateCategoryAsync(Guid tenantId, int id, UpdateCategoryDto request, CancellationToken cancellationToken = default);
        Task<bool> SoftDeleteCategoryAsync(Guid tenantId, int id, int? updatedBy = null, CancellationToken cancellationToken = default);

        // SubCategory CRUD
        Task<IReadOnlyList<SubCategoryDto>> GetSubCategoriesAsync(Guid tenantId, bool? isActive = true, int? categoryId = null, CancellationToken cancellationToken = default);
        Task<SubCategoryDto?> GetSubCategoryByIdAsync(Guid tenantId, int id, bool? isActive = null, CancellationToken cancellationToken = default);
        Task<bool> SubCategoryNameExistsAsync(Guid tenantId, int categoryId, string subCategoryName, int? excludeId = null, CancellationToken cancellationToken = default);
        Task<bool> SubCategoryCodeExistsAsync(Guid tenantId, string subCategoryCode, int? excludeId = null, CancellationToken cancellationToken = default);
        Task<SubCategoryDto> CreateSubCategoryAsync(Guid tenantId, CreateSubCategoryDto request, CancellationToken cancellationToken = default);
        Task<SubCategoryDto?> UpdateSubCategoryAsync(Guid tenantId, int id, UpdateSubCategoryDto request, CancellationToken cancellationToken = default);
        Task<bool> SoftDeleteSubCategoryAsync(Guid tenantId, int id, int? updatedBy = null, CancellationToken cancellationToken = default);

        // Product CRUD
        Task<IReadOnlyList<ProductDto>> GetProductsAsync(Guid tenantId, bool? isActive = true, int? categoryId = null, int? subCategoryId = null, CancellationToken cancellationToken = default);
        Task<ProductDto?> GetProductByIdAsync(Guid tenantId, int id, bool? isActive = null, CancellationToken cancellationToken = default);
        Task<bool> ProductExistsAsync(Guid tenantId, int id, bool? isActive = null, CancellationToken cancellationToken = default);
        Task<bool> ProductCodeExistsAsync(Guid tenantId, string productCode, int? excludeId = null, CancellationToken cancellationToken = default);
        Task<ProductDto> CreateProductAsync(Guid tenantId, CreateProductDto request, CancellationToken cancellationToken = default);
        Task<ProductDto?> UpdateProductAsync(Guid tenantId, int id, UpdateProductDto request, CancellationToken cancellationToken = default);
        Task<bool> SoftDeleteProductAsync(Guid tenantId, int id, int? updatedBy = null, CancellationToken cancellationToken = default);

        // ProductStock CRUD
        Task<IReadOnlyList<ProductStockDto>> GetProductStocksAsync(Guid tenantId, bool? isActive = true, int? productId = null, CancellationToken cancellationToken = default);
        Task<ProductStockDto?> GetProductStockByIdAsync(Guid tenantId, int id, bool? isActive = null, CancellationToken cancellationToken = default);
        Task<ProductStockDto> CreateProductStockAsync(Guid tenantId, CreateProductStockDto request, CancellationToken cancellationToken = default);
        Task<ProductStockDto?> UpdateProductStockAsync(Guid tenantId, int id, UpdateProductStockDto request, CancellationToken cancellationToken = default);
        Task<bool> SoftDeleteProductStockAsync(Guid tenantId, int id, int? updatedBy = null, CancellationToken cancellationToken = default);
    }
}

