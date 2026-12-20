using AutoMapper;
using Microsoft.EntityFrameworkCore;
using ProductMangement.Api.Data;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.IRepository;
using ProductMangement.Api.Models;

namespace ProductMangement.Api.Repository
{
    public class ProductRepository : IProductRepository
    {
        private readonly AppDbContext context;
        private readonly IMapper mapper;

        public ProductRepository(AppDbContext context, IMapper mapper)
        {
            this.context = context;
            this.mapper = mapper;
        }

        // -------------------- Category CRUD --------------------

        public async Task<IReadOnlyList<CategoryDto>> GetCategoriesAsync(Guid tenantId, bool? isActive = true, CancellationToken cancellationToken = default)
        {
            var query = context.CategoryMst
                .AsNoTracking()
                .Where(c => c.TenantId == tenantId);

            if (isActive.HasValue)
            {
                query = query.Where(c => c.IsActive == isActive.Value);
            }

            var categories = await query
                .OrderBy(c => c.DisplayOrder)
                .ThenBy(c => c.CategoryName)
                .ToListAsync(cancellationToken);

            return mapper.Map<List<CategoryDto>>(categories);
        }

        public async Task<CategoryDto?> GetCategoryByIdAsync(Guid tenantId, int id, bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var query = context.CategoryMst
                .AsNoTracking()
                .Where(c => c.Id == id && c.TenantId == tenantId);

            if (isActive.HasValue)
            {
                query = query.Where(c => c.IsActive == isActive.Value);
            }

            var category = await query.FirstOrDefaultAsync(cancellationToken);
            return category is null ? null : mapper.Map<CategoryDto>(category);
        }

        public Task<bool> CategoryExistsAsync(Guid tenantId, int id, bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var query = context.CategoryMst.Where(c => c.Id == id && c.TenantId == tenantId);

            if (isActive.HasValue)
            {
                query = query.Where(c => c.IsActive == isActive.Value);
            }

            return query.AnyAsync(cancellationToken);
        }

        public Task<bool> CategoryNameExistsAsync(Guid tenantId, string categoryName, int? excludeId = null, CancellationToken cancellationToken = default)
        {
            var normalized = NormalizeKey(categoryName);
            return context.CategoryMst.AnyAsync(
                c => c.TenantId == tenantId
                    && c.CategoryName.ToLower() == normalized
                    && (!excludeId.HasValue || c.Id != excludeId.Value),
                cancellationToken);
        }

        public async Task<CategoryDto> CreateCategoryAsync(Guid tenantId, CreateCategoryDto request, CancellationToken cancellationToken = default)
        {
            var category = new CategoryMst
            {
                CategoryName = request.CategoryName.Trim(),
                Description = NormalizeOptional(request.Description),
                DisplayOrder = request.DisplayOrder,
                IsActive = request.IsActive,
                TenantId = tenantId,
                CreatedBy = request.CreatedBy,
                CreatedDate = DateTime.UtcNow
            };

            context.CategoryMst.Add(category);
            await context.SaveChangesAsync(cancellationToken);

            return mapper.Map<CategoryDto>(category);
        }

        public async Task<CategoryDto?> UpdateCategoryAsync(Guid tenantId, int id, UpdateCategoryDto request, CancellationToken cancellationToken = default)
        {
            var category = await context.CategoryMst
                .FirstOrDefaultAsync(c => c.Id == id && c.TenantId == tenantId, cancellationToken);

            if (category is null)
            {
                return null;
            }

            category.CategoryName = request.CategoryName.Trim();
            category.Description = NormalizeOptional(request.Description);
            category.DisplayOrder = request.DisplayOrder;
            category.IsActive = request.IsActive;
            category.UpdatedBy = request.UpdatedBy;
            category.UpdatedDate = DateTime.UtcNow;

            await context.SaveChangesAsync(cancellationToken);

            return mapper.Map<CategoryDto>(category);
        }

        public async Task<bool> SoftDeleteCategoryAsync(Guid tenantId, int id, int? updatedBy = null, CancellationToken cancellationToken = default)
        {
            var category = await context.CategoryMst
                .FirstOrDefaultAsync(c => c.Id == id && c.TenantId == tenantId, cancellationToken);

            if (category is null)
            {
                return false;
            }

            category.IsActive = false;
            category.UpdatedBy = updatedBy;
            category.UpdatedDate = DateTime.UtcNow;

            await context.SaveChangesAsync(cancellationToken);
            return true;
        }

        // -------------------- SubCategory CRUD --------------------

        public async Task<IReadOnlyList<SubCategoryDto>> GetSubCategoriesAsync(Guid tenantId, bool? isActive = true, int? categoryId = null, CancellationToken cancellationToken = default)
        {
            var query = context.SubCategoryMst
                .AsNoTracking()
                .Include(sc => sc.Category)
                .Where(sc => sc.TenantId == tenantId);

            if (isActive.HasValue)
            {
                query = query.Where(sc => sc.IsActive == isActive.Value);
            }

            if (categoryId.HasValue)
            {
                query = query.Where(sc => sc.CategoryId == categoryId.Value);
            }

            var subCategories = await query
                .OrderBy(sc => sc.DisplayOrder)
                .ThenBy(sc => sc.SubCategoryName)
                .ToListAsync(cancellationToken);

            return mapper.Map<List<SubCategoryDto>>(subCategories);
        }

        public async Task<SubCategoryDto?> GetSubCategoryByIdAsync(Guid tenantId, int id, bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var query = context.SubCategoryMst
                .AsNoTracking()
                .Include(sc => sc.Category)
                .Where(sc => sc.Id == id && sc.TenantId == tenantId);

            if (isActive.HasValue)
            {
                query = query.Where(sc => sc.IsActive == isActive.Value);
            }

            var subCategory = await query.FirstOrDefaultAsync(cancellationToken);
            return subCategory is null ? null : mapper.Map<SubCategoryDto>(subCategory);
        }

        public Task<bool> SubCategoryNameExistsAsync(Guid tenantId, int categoryId, string subCategoryName, int? excludeId = null, CancellationToken cancellationToken = default)
        {
            var normalized = NormalizeKey(subCategoryName);
            return context.SubCategoryMst.AnyAsync(
                sc => sc.TenantId == tenantId
                    && sc.CategoryId == categoryId
                    && sc.SubCategoryName.ToLower() == normalized
                    && (!excludeId.HasValue || sc.Id != excludeId.Value),
                cancellationToken);
        }

        public Task<bool> SubCategoryCodeExistsAsync(Guid tenantId, string subCategoryCode, int? excludeId = null, CancellationToken cancellationToken = default)
        {
            var normalized = NormalizeKey(subCategoryCode);
            return context.SubCategoryMst.AnyAsync(
                sc => sc.TenantId == tenantId
                    && sc.SubCategoryCode != null
                    && sc.SubCategoryCode.ToLower() == normalized
                    && (!excludeId.HasValue || sc.Id != excludeId.Value),
                cancellationToken);
        }

        public async Task<SubCategoryDto> CreateSubCategoryAsync(Guid tenantId, CreateSubCategoryDto request, CancellationToken cancellationToken = default)
        {
            var subCategory = new SubCategoryMst
            {
                CategoryId = request.CategoryId,
                SubCategoryCode = NormalizeOptional(request.SubCategoryCode),
                SubCategoryName = request.SubCategoryName.Trim(),
                Description = NormalizeOptional(request.Description),
                DisplayOrder = request.DisplayOrder,
                IsActive = request.IsActive,
                TenantId = tenantId,
                CreatedBy = request.CreatedBy,
                CreatedDate = DateTime.UtcNow
            };

            context.SubCategoryMst.Add(subCategory);
            await context.SaveChangesAsync(cancellationToken);

            return (await GetSubCategoryByIdAsync(tenantId, subCategory.Id, cancellationToken: cancellationToken))!;
        }

        public async Task<SubCategoryDto?> UpdateSubCategoryAsync(Guid tenantId, int id, UpdateSubCategoryDto request, CancellationToken cancellationToken = default)
        {
            var subCategory = await context.SubCategoryMst
                .FirstOrDefaultAsync(sc => sc.Id == id && sc.TenantId == tenantId, cancellationToken);

            if (subCategory is null)
            {
                return null;
            }

            subCategory.CategoryId = request.CategoryId;
            subCategory.SubCategoryCode = NormalizeOptional(request.SubCategoryCode);
            subCategory.SubCategoryName = request.SubCategoryName.Trim();
            subCategory.Description = NormalizeOptional(request.Description);
            subCategory.DisplayOrder = request.DisplayOrder;
            subCategory.IsActive = request.IsActive;
            subCategory.UpdatedBy = request.UpdatedBy;
            subCategory.UpdatedDate = DateTime.UtcNow;

            await context.SaveChangesAsync(cancellationToken);

            return await GetSubCategoryByIdAsync(tenantId, subCategory.Id, cancellationToken: cancellationToken);
        }

        public async Task<bool> SoftDeleteSubCategoryAsync(Guid tenantId, int id, int? updatedBy = null, CancellationToken cancellationToken = default)
        {
            var subCategory = await context.SubCategoryMst
                .FirstOrDefaultAsync(sc => sc.Id == id && sc.TenantId == tenantId, cancellationToken);

            if (subCategory is null)
            {
                return false;
            }

            subCategory.IsActive = false;
            subCategory.UpdatedBy = updatedBy;
            subCategory.UpdatedDate = DateTime.UtcNow;

            await context.SaveChangesAsync(cancellationToken);
            return true;
        }

        // -------------------- Product CRUD --------------------

        public async Task<IReadOnlyList<ProductDto>> GetProductsAsync(Guid tenantId, bool? isActive = true, int? categoryId = null, int? subCategoryId = null, CancellationToken cancellationToken = default)
        {
            var query = context.ProductMst
                .AsNoTracking()
                .Include(p => p.Category)
                .Include(p => p.SubCategory)
                .Where(p => p.TenantId == tenantId);

            if (isActive.HasValue)
            {
                query = query.Where(p => p.IsActive == isActive.Value);
            }

            if (categoryId.HasValue)
            {
                query = query.Where(p => p.CategoryId == categoryId.Value);
            }

            if (subCategoryId.HasValue)
            {
                query = query.Where(p => p.SubCategoryId == subCategoryId.Value);
            }

            var products = await query
                .OrderBy(p => p.ProductName)
                .ThenBy(p => p.Id)
                .ToListAsync(cancellationToken);

            return mapper.Map<List<ProductDto>>(products);
        }

        public async Task<ProductDto?> GetProductByIdAsync(Guid tenantId, int id, bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var query = context.ProductMst
                .AsNoTracking()
                .Include(p => p.Category)
                .Include(p => p.SubCategory)
                .Where(p => p.Id == id && p.TenantId == tenantId);

            if (isActive.HasValue)
            {
                query = query.Where(p => p.IsActive == isActive.Value);
            }

            var product = await query.FirstOrDefaultAsync(cancellationToken);
            return product is null ? null : mapper.Map<ProductDto>(product);
        }

        public Task<bool> ProductExistsAsync(Guid tenantId, int id, bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var query = context.ProductMst.Where(p => p.Id == id && p.TenantId == tenantId);

            if (isActive.HasValue)
            {
                query = query.Where(p => p.IsActive == isActive.Value);
            }

            return query.AnyAsync(cancellationToken);
        }

        public Task<bool> ProductCodeExistsAsync(Guid tenantId, string productCode, int? excludeId = null, CancellationToken cancellationToken = default)
        {
            var normalized = NormalizeKey(productCode);
            return context.ProductMst.AnyAsync(
                p => p.TenantId == tenantId
                    && p.ProductCode != null
                    && p.ProductCode.ToLower() == normalized
                    && (!excludeId.HasValue || p.Id != excludeId.Value),
                cancellationToken);
        }

        public async Task<ProductDto> CreateProductAsync(Guid tenantId, CreateProductDto request, CancellationToken cancellationToken = default)
        {
            var product = new ProductMst
            {
                ProductName = request.ProductName.Trim(),
                ProductCode = NormalizeOptional(request.ProductCode),
                Description = NormalizeOptional(request.Description),
                CategoryId = request.CategoryId,
                SubCategoryId = request.SubCategoryId,
                BrandName = NormalizeOptional(request.BrandName),
                ProductType = NormalizeOptional(request.ProductType),
                IsActive = request.IsActive,
                TenantId = tenantId,
                CreatedBy = request.CreatedBy,
                CreatedDate = DateTime.UtcNow
            };

            context.ProductMst.Add(product);
            await context.SaveChangesAsync(cancellationToken);

            return (await GetProductByIdAsync(tenantId, product.Id, cancellationToken: cancellationToken))!;
        }

        public async Task<ProductDto?> UpdateProductAsync(Guid tenantId, int id, UpdateProductDto request, CancellationToken cancellationToken = default)
        {
            var product = await context.ProductMst
                .FirstOrDefaultAsync(p => p.Id == id && p.TenantId == tenantId, cancellationToken);

            if (product is null)
            {
                return null;
            }

            product.ProductName = request.ProductName.Trim();
            product.ProductCode = NormalizeOptional(request.ProductCode);
            product.Description = NormalizeOptional(request.Description);
            product.CategoryId = request.CategoryId;
            product.SubCategoryId = request.SubCategoryId;
            product.BrandName = NormalizeOptional(request.BrandName);
            product.ProductType = NormalizeOptional(request.ProductType);
            product.IsActive = request.IsActive;
            product.UpdatedBy = request.UpdatedBy;
            product.UpdatedDate = DateTime.UtcNow;

            await context.SaveChangesAsync(cancellationToken);

            return await GetProductByIdAsync(tenantId, product.Id, cancellationToken: cancellationToken);
        }

        public async Task<bool> SoftDeleteProductAsync(Guid tenantId, int id, int? updatedBy = null, CancellationToken cancellationToken = default)
        {
            var product = await context.ProductMst
                .FirstOrDefaultAsync(p => p.Id == id && p.TenantId == tenantId, cancellationToken);

            if (product is null)
            {
                return false;
            }

            product.IsActive = false;
            product.UpdatedBy = updatedBy;
            product.UpdatedDate = DateTime.UtcNow;

            await context.SaveChangesAsync(cancellationToken);
            return true;
        }

        // -------------------- ProductStock CRUD --------------------

        public async Task<IReadOnlyList<ProductStockDto>> GetProductStocksAsync(Guid tenantId, bool? isActive = true, int? productId = null, CancellationToken cancellationToken = default)
        {
            var query = context.ProductStock
                .AsNoTracking()
                .Include(ps => ps.Product)
                .Where(ps => ps.TenantId == tenantId);

            if (isActive.HasValue)
            {
                query = query.Where(ps => ps.IsActive == isActive.Value);
            }

            if (productId.HasValue)
            {
                query = query.Where(ps => ps.ProductId == productId.Value);
            }

            var stocks = await query
                .OrderByDescending(ps => ps.CreatedDate)
                .ThenByDescending(ps => ps.Id)
                .ToListAsync(cancellationToken);

            return mapper.Map<List<ProductStockDto>>(stocks);
        }

        public async Task<ProductStockDto?> GetProductStockByIdAsync(Guid tenantId, int id, bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var query = context.ProductStock
                .AsNoTracking()
                .Include(ps => ps.Product)
                .Where(ps => ps.Id == id && ps.TenantId == tenantId);

            if (isActive.HasValue)
            {
                query = query.Where(ps => ps.IsActive == isActive.Value);
            }

            var stock = await query.FirstOrDefaultAsync(cancellationToken);
            return stock is null ? null : mapper.Map<ProductStockDto>(stock);
        }

        public async Task<ProductStockDto> CreateProductStockAsync(Guid tenantId, CreateProductStockDto request, CancellationToken cancellationToken = default)
        {
            var stock = new ProductStock
            {
                ProductId = request.ProductId,
                Qty = request.Qty,
                Unit = NormalizeOptional(request.Unit),
                //Price = request.Price,
                //Total = CalculateTotal(request.Qty, request.Price, request.Total),
                Remarks = NormalizeOptional(request.Remarks),
                IsActive = request.IsActive,
                TenantId = tenantId,
                CreatedBy = request.CreatedBy,
                CreatedDate = DateTime.UtcNow
            };

            context.ProductStock.Add(stock);
            await context.SaveChangesAsync(cancellationToken);

            return (await GetProductStockByIdAsync(tenantId, stock.Id, cancellationToken: cancellationToken))!;
        }

        public async Task<ProductStockDto?> UpdateProductStockAsync(Guid tenantId, int id, UpdateProductStockDto request, CancellationToken cancellationToken = default)
        {
            var stock = await context.ProductStock
                .FirstOrDefaultAsync(ps => ps.Id == id && ps.TenantId == tenantId, cancellationToken);

            if (stock is null)
            {
                return null;
            }

            stock.ProductId = request.ProductId;
            stock.Qty = request.Qty;
            stock.Unit = NormalizeOptional(request.Unit);
            //stock.Price = request.Price;
            //stock.Total = CalculateTotal(request.Qty, request.Price, request.Total);
            stock.Remarks = NormalizeOptional(request.Remarks);
            stock.IsActive = request.IsActive;
            stock.UpdatedBy = request.UpdatedBy;
            stock.UpdatedDate = DateTime.UtcNow;

            await context.SaveChangesAsync(cancellationToken);

            return await GetProductStockByIdAsync(tenantId, stock.Id, cancellationToken: cancellationToken);
        }

        public async Task<bool> SoftDeleteProductStockAsync(Guid tenantId, int id, int? updatedBy = null, CancellationToken cancellationToken = default)
        {
            var stock = await context.ProductStock
                .FirstOrDefaultAsync(ps => ps.Id == id && ps.TenantId == tenantId, cancellationToken);

            if (stock is null)
            {
                return false;
            }

            stock.IsActive = false;
            stock.UpdatedBy = updatedBy;
            stock.UpdatedDate = DateTime.UtcNow;

            await context.SaveChangesAsync(cancellationToken);
            return true;
        }

        private static decimal CalculateTotal(decimal qty, decimal price, decimal? requestedTotal) =>
            Math.Round(requestedTotal ?? (qty * price), 2, MidpointRounding.AwayFromZero);

        private static string NormalizeKey(string value) => value.Trim().ToLowerInvariant();

        private static string? NormalizeOptional(string? value) =>
            string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }
}

