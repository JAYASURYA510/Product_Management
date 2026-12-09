using ProductMangement.Api.Data.DTOs;

namespace ProductMangement.Api.IRepository
{
    public interface IProductRepository
    {
        // Category CRUD
        Task<IReadOnlyList<CategoryDto>> GetCategoriesAsync(bool? isActive = true, CancellationToken cancellationToken = default);
        Task<CategoryDto?> GetCategoryByIdAsync(int id, bool? isActive = null, CancellationToken cancellationToken = default);
        Task<bool> CategoryExistsAsync(int id, bool? isActive = null, CancellationToken cancellationToken = default);
        Task<bool> CategoryNameExistsAsync(string categoryName, int? excludeId = null, CancellationToken cancellationToken = default);
        Task<CategoryDto> CreateCategoryAsync(CreateCategoryDto request, CancellationToken cancellationToken = default);
        Task<CategoryDto?> UpdateCategoryAsync(int id, UpdateCategoryDto request, CancellationToken cancellationToken = default);
        Task<bool> SoftDeleteCategoryAsync(int id, int? updatedBy = null, CancellationToken cancellationToken = default);

        // SubCategory CRUD
        Task<IReadOnlyList<SubCategoryDto>> GetSubCategoriesAsync(bool? isActive = true, int? categoryId = null, CancellationToken cancellationToken = default);
        Task<SubCategoryDto?> GetSubCategoryByIdAsync(int id, bool? isActive = null, CancellationToken cancellationToken = default);
        Task<bool> SubCategoryNameExistsAsync(int categoryId, string subCategoryName, int? excludeId = null, CancellationToken cancellationToken = default);
        Task<bool> SubCategoryCodeExistsAsync(string subCategoryCode, int? excludeId = null, CancellationToken cancellationToken = default);
        Task<SubCategoryDto> CreateSubCategoryAsync(CreateSubCategoryDto request, CancellationToken cancellationToken = default);
        Task<SubCategoryDto?> UpdateSubCategoryAsync(int id, UpdateSubCategoryDto request, CancellationToken cancellationToken = default);
        Task<bool> SoftDeleteSubCategoryAsync(int id, int? updatedBy = null, CancellationToken cancellationToken = default);

        // Product CRUD
        Task<IReadOnlyList<ProductDto>> GetProductsAsync(bool? isActive = true, int? categoryId = null, int? subCategoryId = null, CancellationToken cancellationToken = default);
        Task<ProductDto?> GetProductByIdAsync(int id, bool? isActive = null, CancellationToken cancellationToken = default);
        Task<bool> ProductExistsAsync(int id, bool? isActive = null, CancellationToken cancellationToken = default);
        Task<bool> ProductCodeExistsAsync(string productCode, int? excludeId = null, CancellationToken cancellationToken = default);
        Task<ProductDto> CreateProductAsync(CreateProductDto request, CancellationToken cancellationToken = default);
        Task<ProductDto?> UpdateProductAsync(int id, UpdateProductDto request, CancellationToken cancellationToken = default);
        Task<bool> SoftDeleteProductAsync(int id, int? updatedBy = null, CancellationToken cancellationToken = default);

        // ProductStock CRUD
        Task<IReadOnlyList<ProductStockDto>> GetProductStocksAsync(bool? isActive = true, int? productId = null, CancellationToken cancellationToken = default);
        Task<ProductStockDto?> GetProductStockByIdAsync(int id, bool? isActive = null, CancellationToken cancellationToken = default);
        Task<ProductStockDto> CreateProductStockAsync(CreateProductStockDto request, CancellationToken cancellationToken = default);
        Task<ProductStockDto?> UpdateProductStockAsync(int id, UpdateProductStockDto request, CancellationToken cancellationToken = default);
        Task<bool> SoftDeleteProductStockAsync(int id, int? updatedBy = null, CancellationToken cancellationToken = default);
    }
}

