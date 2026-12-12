using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProductMangement.Api.Data.DTOs;
using ProductMangement.Api.IRepository;

namespace ProductMangement.Api.Controllers
{
    [Route("api/[controller]/{tenantId}")]
    [ApiController]
    [Authorize]
    public class ProductController : ControllerBase
    {
        private readonly IProductRepository productRepository;

        public ProductController(IProductRepository productRepository)
        {
            this.productRepository = productRepository;
        }

        // -------------------- Category Endpoints --------------------

        [HttpGet("GetCategories")]
        [ProducesResponseType<IReadOnlyList<CategoryDto>>(StatusCodes.Status200OK)]
        public async Task<ActionResult<IReadOnlyList<CategoryDto>>> GetCategories(Guid tenantId, [FromQuery] bool? isActive = true, [FromQuery] bool includeAll = false, CancellationToken cancellationToken = default)
        {
            var statusFilter = includeAll ? null : isActive;
            var categories = await productRepository.GetCategoriesAsync(tenantId, statusFilter, cancellationToken);
            return Ok(categories);
        }

        [HttpGet("GetCategoryById/{id:int}")]
        [ProducesResponseType<CategoryDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<CategoryDto>> GetCategoryById(Guid tenantId, int id, [FromQuery] bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var category = await productRepository.GetCategoryByIdAsync(tenantId, id, isActive, cancellationToken);
            if (category is null)
            {
                return NotFound(new { message = $"Category with id {id} was not found." });
            }

            return Ok(category);
        }

        [HttpPost("SaveCategory")]
        [ProducesResponseType<CategoryDto>(StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<ActionResult<CategoryDto>> CreateCategory(Guid tenantId, [FromBody] CreateCategoryDto request, CancellationToken cancellationToken = default)
        {
            if (await productRepository.CategoryNameExistsAsync(tenantId, request.CategoryName, null, cancellationToken))
            {
                return Conflict(new { message = "Category name already exists." });
            }

            var created = await productRepository.CreateCategoryAsync(tenantId, request, cancellationToken);

            return CreatedAtAction(nameof(GetCategoryById), new { tenantId, id = created.Id }, created);
        }

        [HttpPut("UpdateCategory/{id:int}")]
        [ProducesResponseType<CategoryDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<ActionResult<CategoryDto>> UpdateCategory(Guid tenantId, int id, [FromBody] UpdateCategoryDto request, CancellationToken cancellationToken = default)
        {
            if (!await productRepository.CategoryExistsAsync(tenantId, id, null, cancellationToken))
            {
                return NotFound(new { message = $"Category with id {id} was not found." });
            }

            if (await productRepository.CategoryNameExistsAsync(tenantId, request.CategoryName, id, cancellationToken))
            {
                return Conflict(new { message = "Category name already exists." });
            }

            var updated = await productRepository.UpdateCategoryAsync(tenantId, id, request, cancellationToken);
            if (updated is null)
            {
                return NotFound(new { message = $"Category with id {id} was not found." });
            }

            return Ok(updated);
        }

        [HttpDelete("DeleteCategory/{id:int}")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DeleteCategory(Guid tenantId, int id, [FromQuery] int? updatedBy = null, CancellationToken cancellationToken = default)
        {
            var deactivated = await productRepository.SoftDeleteCategoryAsync(tenantId, id, updatedBy, cancellationToken);
            if (!deactivated)
            {
                return NotFound(new { message = $"Category with id {id} was not found." });
            }

            return Ok(new { message = $"Category with id {id} deactivated successfully." });
        }

        // -------------------- SubCategory Endpoints --------------------

        [HttpGet("GetSubCategories")]
        [ProducesResponseType<IReadOnlyList<SubCategoryDto>>(StatusCodes.Status200OK)]
        public async Task<ActionResult<IReadOnlyList<SubCategoryDto>>> GetSubCategories(Guid tenantId, [FromQuery] bool? isActive = true, [FromQuery] int? categoryId = null, [FromQuery] bool includeAll = false, CancellationToken cancellationToken = default)
        {
            var statusFilter = includeAll ? null : isActive;
            var subCategories = await productRepository.GetSubCategoriesAsync(tenantId, statusFilter, categoryId, cancellationToken);
            return Ok(subCategories);
        }

        [HttpGet("GetSubCategoryById/{id:int}")]
        [ProducesResponseType<SubCategoryDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<SubCategoryDto>> GetSubCategoryById(Guid tenantId, int id, [FromQuery] bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var subCategory = await productRepository.GetSubCategoryByIdAsync(tenantId, id, isActive, cancellationToken);
            if (subCategory is null)
            {
                return NotFound(new { message = $"Sub-category with id {id} was not found." });
            }

            return Ok(subCategory);
        }

        [HttpPost("SaveSubCategory")]
        [ProducesResponseType<SubCategoryDto>(StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<ActionResult<SubCategoryDto>> CreateSubCategory(Guid tenantId, [FromBody] CreateSubCategoryDto request, CancellationToken cancellationToken = default)
        {
            var validationError = await ValidateSubCategoryAsync(tenantId, request.CategoryId, request.SubCategoryName, request.SubCategoryCode, excludeId: null, cancellationToken);

            if (validationError is not null)
            {
                return validationError;
            }

            var created = await productRepository.CreateSubCategoryAsync(tenantId, request, cancellationToken);

            return CreatedAtAction(nameof(GetSubCategoryById), new { tenantId, id = created.Id }, created);
        }

        [HttpPut("UpdateSubCategory/{id:int}")]
        [ProducesResponseType<SubCategoryDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<ActionResult<SubCategoryDto>> UpdateSubCategory(Guid tenantId, int id, [FromBody] UpdateSubCategoryDto request, CancellationToken cancellationToken = default)
        {
            var existing = await productRepository.GetSubCategoryByIdAsync(tenantId, id, null, cancellationToken);
            if (existing is null)
            {
                return NotFound(new { message = $"Sub-category with id {id} was not found." });
            }

            var validationError = await ValidateSubCategoryAsync(tenantId, request.CategoryId, request.SubCategoryName, request.SubCategoryCode, excludeId: id, cancellationToken);

            if (validationError is not null)
            {
                return validationError;
            }

            var updated = await productRepository.UpdateSubCategoryAsync(tenantId, id, request, cancellationToken);
            if (updated is null)
            {
                return NotFound(new { message = $"Sub-category with id {id} was not found." });
            }

            return Ok(updated);
        }

        [HttpDelete("DeleteSubCategory/{id:int}")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DeleteSubCategory(Guid tenantId, int id, [FromQuery] int? updatedBy = null, CancellationToken cancellationToken = default)
        {
            var deactivated = await productRepository.SoftDeleteSubCategoryAsync(tenantId, id, updatedBy, cancellationToken);
            if (!deactivated)
            {
                return NotFound(new { message = $"Sub-category with id {id} was not found." });
            }

            return Ok(new { message = $"Sub-category with id {id} deactivated successfully." });
        }

        // -------------------- Product Endpoints --------------------

        [HttpGet("GetProducts")]
        [ProducesResponseType<IReadOnlyList<ProductDto>>(StatusCodes.Status200OK)]
        public async Task<ActionResult<IReadOnlyList<ProductDto>>> GetProducts(Guid tenantId, [FromQuery] bool? isActive = true, [FromQuery] int? categoryId = null, [FromQuery] int? subCategoryId = null, [FromQuery] bool includeAll = false, CancellationToken cancellationToken = default)
        {
            var statusFilter = includeAll ? null : isActive;
            var products = await productRepository.GetProductsAsync(tenantId, statusFilter, categoryId, subCategoryId, cancellationToken);
            return Ok(products);
        }

        [HttpGet("GetProductById/{id:int}")]
        [ProducesResponseType<ProductDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<ProductDto>> GetProductById(Guid tenantId, int id, [FromQuery] bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var product = await productRepository.GetProductByIdAsync(tenantId, id, isActive, cancellationToken);
            if (product is null)
            {
                return NotFound(new { message = $"Product with id {id} was not found." });
            }

            return Ok(product);
        }

        [HttpPost("SaveProduct")]
        [ProducesResponseType<ProductDto>(StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<ActionResult<ProductDto>> CreateProduct(Guid tenantId, [FromBody] CreateProductDto request, CancellationToken cancellationToken = default)
        {
            var validationError = await ValidateProductAsync(tenantId, request.ProductCode, request.CategoryId, request.SubCategoryId, excludeId: null, cancellationToken);
            if (validationError is not null)
            {
                return validationError;
            }

            var created = await productRepository.CreateProductAsync(tenantId, request, cancellationToken);
            return CreatedAtAction(nameof(GetProductById), new { tenantId, id = created.Id }, created);
        }

        [HttpPut("UpdateProduct/{id:int}")]
        [ProducesResponseType<ProductDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        [ProducesResponseType(StatusCodes.Status409Conflict)]
        public async Task<ActionResult<ProductDto>> UpdateProduct(Guid tenantId, int id, [FromBody] UpdateProductDto request, CancellationToken cancellationToken = default)
        {
            if (!await productRepository.ProductExistsAsync(tenantId, id, null, cancellationToken))
            {
                return NotFound(new { message = $"Product with id {id} was not found." });
            }

            var validationError = await ValidateProductAsync(tenantId, request.ProductCode, request.CategoryId, request.SubCategoryId, excludeId: id, cancellationToken);
            if (validationError is not null)
            {
                return validationError;
            }

            var updated = await productRepository.UpdateProductAsync(tenantId, id, request, cancellationToken);
            if (updated is null)
            {
                return NotFound(new { message = $"Product with id {id} was not found." });
            }

            return Ok(updated);
        }

        [HttpDelete("DeleteProduct/{id:int}")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DeleteProduct(Guid tenantId, int id, [FromQuery] int? updatedBy = null, CancellationToken cancellationToken = default)
        {
            var deactivated = await productRepository.SoftDeleteProductAsync(tenantId, id, updatedBy, cancellationToken);
            if (!deactivated)
            {
                return NotFound(new { message = $"Product with id {id} was not found." });
            }

            return Ok(new { message = $"Product with id {id} deactivated successfully." });
        }

        // -------------------- ProductStock Endpoints --------------------

        [HttpGet("GetProductStocks")]
        [ProducesResponseType<IReadOnlyList<ProductStockDto>>(StatusCodes.Status200OK)]
        public async Task<ActionResult<IReadOnlyList<ProductStockDto>>> GetProductStocks(Guid tenantId, [FromQuery] bool? isActive = true, [FromQuery] int? productId = null, [FromQuery] bool includeAll = false, CancellationToken cancellationToken = default)
        {
            var statusFilter = includeAll ? null : isActive;
            var stocks = await productRepository.GetProductStocksAsync(tenantId, statusFilter, productId, cancellationToken);
            return Ok(stocks);
        }

        [HttpGet("GetProductStockById/{id:int}")]
        [ProducesResponseType<ProductStockDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<ProductStockDto>> GetProductStockById(Guid tenantId, int id, [FromQuery] bool? isActive = null, CancellationToken cancellationToken = default)
        {
            var stock = await productRepository.GetProductStockByIdAsync(tenantId, id, isActive, cancellationToken);
            if (stock is null)
            {
                return NotFound(new { message = $"Product stock with id {id} was not found." });
            }

            return Ok(stock);
        }

        [HttpPost("SaveProductStock")]
        [ProducesResponseType<ProductStockDto>(StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        public async Task<ActionResult<ProductStockDto>> CreateProductStock(Guid tenantId, [FromBody] CreateProductStockDto request, CancellationToken cancellationToken = default)
        {
            var validationError = await ValidateProductStockAsync(tenantId, request.ProductId, cancellationToken);
            if (validationError is not null)
            {
                return validationError;
            }

            var created = await productRepository.CreateProductStockAsync(tenantId, request, cancellationToken);
            return CreatedAtAction(nameof(GetProductStockById), new { tenantId, id = created.Id }, created);
        }

        [HttpPut("UpdateProductStock/{id:int}")]
        [ProducesResponseType<ProductStockDto>(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<ProductStockDto>> UpdateProductStock(Guid tenantId, int id, [FromBody] UpdateProductStockDto request, CancellationToken cancellationToken = default)
        {
            var existing = await productRepository.GetProductStockByIdAsync(tenantId, id, null, cancellationToken);
            if (existing is null)
            {
                return NotFound(new { message = $"Product stock with id {id} was not found." });
            }

            var validationError = await ValidateProductStockAsync(tenantId, request.ProductId, cancellationToken);
            if (validationError is not null)
            {
                return validationError;
            }

            var updated = await productRepository.UpdateProductStockAsync(tenantId, id, request, cancellationToken);
            if (updated is null)
            {
                return NotFound(new { message = $"Product stock with id {id} was not found." });
            }

            return Ok(updated);
        }

        [HttpDelete("DeleteProductStock/{id:int}")]
        [ProducesResponseType(StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DeleteProductStock(Guid tenantId, int id, [FromQuery] int? updatedBy = null, CancellationToken cancellationToken = default)
        {
            var deactivated = await productRepository.SoftDeleteProductStockAsync(tenantId, id, updatedBy, cancellationToken);
            if (!deactivated)
            {
                return NotFound(new { message = $"Product stock with id {id} was not found." });
            }

            return Ok(new { message = $"Product stock with id {id} deactivated successfully." });
        }

        private async Task<ActionResult?> ValidateSubCategoryAsync(Guid tenantId, int categoryId, string subCategoryName, string? subCategoryCode, int? excludeId, CancellationToken cancellationToken)
        {
            if (!await productRepository.CategoryExistsAsync(tenantId, categoryId, isActive: true, cancellationToken))
            {
                return BadRequest(new { message = $"Active category with id {categoryId} does not exist." });
            }

            if (await productRepository.SubCategoryNameExistsAsync(tenantId, categoryId, subCategoryName, excludeId, cancellationToken))
            {
                return Conflict(new { message = "Sub-category name already exists in this category." });
            }

            if (!string.IsNullOrWhiteSpace(subCategoryCode)
                && await productRepository.SubCategoryCodeExistsAsync(tenantId, subCategoryCode, excludeId, cancellationToken))
            {
                return Conflict(new { message = "Sub-category code already exists." });
            }

            return null;
        }

        private async Task<ActionResult?> ValidateProductAsync(Guid tenantId, string? productCode, int? categoryId, int? subCategoryId, int? excludeId, CancellationToken cancellationToken)
        {
            if (!string.IsNullOrWhiteSpace(productCode)
                && await productRepository.ProductCodeExistsAsync(tenantId, productCode, excludeId, cancellationToken))
            {
                return Conflict(new { message = "Product code already exists." });
            }

            if (categoryId.HasValue
                && !await productRepository.CategoryExistsAsync(tenantId, categoryId.Value, isActive: true, cancellationToken))
            {
                return BadRequest(new { message = $"Active category with id {categoryId.Value} does not exist." });
            }

            if (subCategoryId.HasValue)
            {
                var subCategory = await productRepository.GetSubCategoryByIdAsync(tenantId, subCategoryId.Value, isActive: true, cancellationToken);
                if (subCategory is null)
                {
                    return BadRequest(new { message = $"Active sub-category with id {subCategoryId.Value} does not exist." });
                }

                if (categoryId.HasValue && subCategory.CategoryId != categoryId.Value)
                {
                    return BadRequest(new { message = $"Sub-category with id {subCategoryId.Value} does not belong to category id {categoryId.Value}." });
                }
            }

            return null;
        }

        private async Task<ActionResult?> ValidateProductStockAsync(Guid tenantId, int productId, CancellationToken cancellationToken)
        {
            if (!await productRepository.ProductExistsAsync(tenantId, productId, isActive: true, cancellationToken))
            {
                return BadRequest(new { message = $"Active product with id {productId} does not exist." });
            }

            return null;
        }
    }
}
